/*
 * mil-translate.js — military→civilian translation + sensitive-info detection.
 * window.MomentumMil = { normalize, detect, suggest, translate, redact, finalCheck, loadData }
 *
 * Runs entirely on the device: no network, no logging. Data (mil-dict.json,
 * mil-sensitive.json) is injected via loadData() or auto-required in Node.
 * All translations are COMMON USAGE in the Israeli job market, never an
 * official equivalence. The engine never invents a number, rank, course or
 * achievement, and never writes a number into a line the soldier didn't give.
 *
 * NOTE (scope): this file is the detection/translation/redaction CORE (ch. 2–3
 * of the build plan). Exact normalized→original index mapping is implemented;
 * the UI layer (mil-ui.js), the six screen integrations and the AI redaction
 * wiring are later steps and are NOT in this file.
 */
(function (root) {
  'use strict';

  var DICT = null, SENS = null;

  // ---- data loading (browser: window globals or loadData; Node: require) ----
  function loadData(dict, sensitive) { DICT = dict; SENS = sensitive; compile(); return API; }

  // ================================================================
  // 1. NORMALIZE  (§24.1)
  //    Returns { nq, fold, pos }:
  //    - nq:   quotes/geresh unified to " and ', niqqud removed, hyphens→space,
  //            spaces collapsed, Latin lower-cased, Arabic/Persian digits→ASCII.
  //    - fold: nq with final letters folded (ך→כ ם→מ ן→נ ף→פ ץ→צ). Same length.
  //    - pos:  pos[k] = index in the ORIGINAL string of nq[k]/fold[k].
  // ================================================================
  var FINAL = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  function normalize(text) {
    var s = String(text == null ? '' : text);
    try { s = s.normalize('NFC'); } catch (e) {}
    var nq = '', pos = [], lastSpace = false;
    for (var i = 0; i < s.length; i++) {
      var ch = s[i], code = s.charCodeAt(i);
      if (code >= 0x0591 && code <= 0x05C7) continue;                 // niqqud / cantillation
      if (ch === '״' || ch === '“' || ch === '”' || ch === '„' || ch === '"') ch = '"';
      else if (ch === '׳' || ch === '’' || ch === '‘' || ch === '`' || ch === "'") ch = "'";
      else if (ch === '-' || ch === '–' || ch === '—' || ch === '־') ch = ' ';
      else if (code >= 0x0660 && code <= 0x0669) ch = String(code - 0x0660);
      else if (code >= 0x06F0 && code <= 0x06F9) ch = String(code - 0x06F0);
      else if (ch >= 'A' && ch <= 'Z') ch = ch.toLowerCase();
      if (/\s/.test(ch)) { if (lastSpace) continue; ch = ' '; lastSpace = true; }
      else lastSpace = false;
      // two apostrophes → gershayim (")
      if (ch === "'" && nq.charAt(nq.length - 1) === "'") { nq = nq.slice(0, -1) + '"'; continue; }
      nq += ch; pos.push(i);
    }
    var fold = nq.replace(/[ךםןףץ]/g, function (c) { return FINAL[c]; });
    return { nq: nq, fold: fold, pos: pos };
  }

  // ---- helpers ----
  var HE = '\\u05D0-\\u05EA';
  var LB = '(?<![' + HE + 'A-Za-z0-9])';           // left word boundary
  var RB = '(?![' + HE + 'A-Za-z0-9])';            // right word boundary
  var PRE = '(?:ו|ש|כש)?[הבכלמ]?';                 // optional Hebrew prefixes (§24.2)
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function isHeadHe(s) { return /^[א-ת]/.test(s); }
  function foldStr(s) { return s.replace(/[ךםןףץ]/g, function (c) { return FINAL[c]; }); }

  // Expand one lexical item into all surface needles (fold-space), longest first.
  function needlesFor(forms, opts) {
    opts = opts || {};
    var set = {};
    (forms || []).forEach(function (f) {
      if (!f) return;
      var n = normalize(f).fold.trim();
      if (!n) return;
      set[n] = 1;
      if (n.indexOf('"') >= 0) {
        set[n.replace(/"/g, "'")] = 1;                                 // geresh variant: מ"מ → מ'מ
        var bare = n.replace(/"/g, '');                                // no-quote: מ"מ → ממ
        var letters = bare.replace(/[^א-ת]/g, '');
        if (opts.matchWithoutQuotes && letters.length >= 2) set[bare] = 1;
      }
      // light inflection for plain Hebrew words (§24.3): +ת +ים +ות
      if (opts.inflect && /^[א-ת]{3,}$/.test(n)) {
        set[n + 'ת'] = 1; set[n + 'ים'] = 1; set[n + 'ות'] = 1; set[n + 'י'] = 1;
      }
    });
    return Object.keys(set).sort(function (a, b) { return b.length - a.length; });
  }

  // Build one compiled matcher {re, cat, ruleId, kind} from needles.
  function matcher(needles, meta) {
    if (!needles.length) return null;
    var anyHe = needles.some(isHeadHe);
    var alt = needles.map(esc).join('|');
    var src = LB + (anyHe ? PRE : '') + '(?:' + alt + ')' + RB;
    var flags = 'g';
    return { re: new RegExp(src, flags), cat: meta.cat, ruleId: meta.ruleId, kind: meta.kind, sev: meta.sev };
  }

  // ================================================================
  // COMPILE: turn the JSON data into matchers once at load.
  // ================================================================
  var COMPILED = { terms: [], patterns: [], roles: [], jargon: [], allowed: [], courses: [] };
  function sevOf(cat) { var c = SENS.categories[cat]; return c ? c.severity : 'review'; }
  function compile() {
    COMPILED = { terms: [], patterns: [], roles: [], jargon: [], allowed: [], courses: [] };
    if (!SENS || !DICT) return;
    // allowed terms + places (protection)
    var allowNeedles = [];
    (SENS.allowedTerms || []).forEach(function (a) { allowNeedles = allowNeedles.concat(needlesFor((a.forms || []).concat(a.translit || []))); });
    var ap = SENS.allowedPlaces || {};
    allowNeedles = allowNeedles.concat(needlesFor((ap.israeliCities || []).concat(ap.latin || [])));
    COMPILED.allowed = allowNeedles.length ? [matcher(allowNeedles, { cat: '_allowed', ruleId: 'allowed', kind: 'allowed' })] : [];
    // sensitive terms
    (SENS.terms || []).forEach(function (t) {
      var m = matcher(needlesFor((t.forms || []).concat(t.translit || [])), { cat: t.cat, ruleId: t.id, kind: 'term', sev: sevOf(t.cat) });
      if (m) COMPILED.terms.push(m);
    });
    // sensitive regex patterns
    (SENS.patterns || []).forEach(function (p) {
      // patterns are written with normal (final-letter) spelling but run on the FOLDED haystack,
      // so fold their literal Hebrew too (final letters only; \uXXXX escapes are untouched).
      try { COMPILED.patterns.push({ re: new RegExp(foldStr(p.re), p.flags || 'g'), cat: p.cat, ruleId: p.id, kind: 'pattern', sev: sevOf(p.cat) }); } catch (e) {}
    });
    // role recognisers (for translate) + role abbreviations as jargon flags (for detect)
    (DICT.entries || []).forEach(function (en) {
      var forms = [en.key].concat(en.abbr || [], en.synonyms || [], en.translit || [], en.misspellings || []);
      if (en.gender) { if (en.gender.m) forms.push(en.gender.m); if (en.gender.f) forms.push(en.gender.f); }
      var needles = needlesFor(forms, { matchWithoutQuotes: !!en.matchWithoutQuotes, inflect: en.kind === 'role' && !en.abbr });
      var m = matcher(needles, { cat: 'role', ruleId: en.id, kind: 'role' });
      if (m) { m.entry = en; COMPILED.roles.push(m); }
    });
    // jargon (free-text terms + "soft" flags)
    (DICT.jargon || []).forEach(function (j) {
      var m = matcher(needlesFor([j.k]), { cat: 'jargon', ruleId: 'jargon.' + j.k, kind: 'jargon', sev: 'jargon' });
      if (m) { m.j = j; COMPILED.jargon.push(m); }
    });
    // ranks that should be flagged jargon when standalone
    (DICT.ranks || []).forEach(function (r) {
      var m = matcher(needlesFor([r.key].concat(r.abbr || [], r.gender ? [r.gender.f] : [])), { cat: 'jargon', ruleId: r.id, kind: 'rank', sev: 'jargon' });
      if (m) { m.rank = r; COMPILED.jargon.push(m); }
    });
    (DICT.courses || []).forEach(function (c) {
      var m = matcher(needlesFor(c.forms || []), { cat: 'course', ruleId: c.id, kind: 'course', sev: 'jargon' });
      if (m) { m.course = c; COMPILED.courses.push(m); }
    });
  }

  // ================================================================
  // 2. DETECT  (§7, §24)
  // ================================================================
  var SEV_RANK = { block: 0, private: 1, warn: 2, notice: 3, jargon: 4, course: 4, review: 5 };
  function rangesFrom(matchers, fold, pos, out, guards) {
    matchers.forEach(function (m) {
      m.re.lastIndex = 0;
      var mm;
      while ((mm = m.re.exec(fold)) !== null) {
        var whole = mm[0];
        // strip leading prefix letters that the boundary group may have captured
        var termText = whole;
        var start = mm.index, end = mm.index + whole.length;
        // responsibility guard for ops_numbers false positives (§6.4)
        if (m.cat === 'ops_numbers' && guards) {
          var before = fold.slice(Math.max(0, start - 18), start);
          if (guards.some(function (g) { return before.indexOf(foldStr(normalize(g).fold)) >= 0; })) continue;
        }
        out.push({ start: start, end: end, text: termText, cat: m.cat, ruleId: m.ruleId, kind: m.kind, sev: m.sev || sevOf(m.cat), m: m });
        if (mm.index === m.re.lastIndex) m.re.lastIndex++;
      }
    });
  }
  function protectedRanges(fold, pos) {
    var prot = [];
    rangesFrom(COMPILED.allowed, fold, pos, prot);
    return prot.map(function (r) { return [r.start, r.end]; });
  }
  function overlapsAny(s, e, ranges) { return ranges.some(function (r) { return s < r[1] && e > r[0]; }); }

  function detect(text, opts) {
    opts = opts || {};
    var N = normalize(text), fold = N.fold, pos = N.pos;
    var prot = protectedRanges(fold, pos);
    var raw = [];
    rangesFrom(COMPILED.terms, fold, pos, raw);
    rangesFrom(COMPILED.patterns, fold, pos, raw, (SENS.responsibilityGuards || []));
    // context rule: rank/role + following name (people_names)
    detectPeopleNames(fold, raw);
    // fallback: unknown Hebrew acronyms (§24.9)
    if (opts.fallback !== false) detectFallback(fold, raw);
    // jargon + courses (soft, for the summary/cards) unless caller only wants sensitive
    if (opts.jargon !== false) { rangesFrom(COMPILED.jargon, fold, pos, raw); rangesFrom(COMPILED.courses, fold, pos, raw); }

    // drop anything inside a protected (allowed) span
    raw = raw.filter(function (f) { return !overlapsAny(f.start, f.end, prot); });

    // "יש לי סיווג סודי ביותר" is a clearance a soldier MAY mention (warn), not classified (block):
    // when a clearance finding overlaps a classified one, keep the clearance.
    var clr = raw.filter(function (f) { return f.cat === 'clearance'; });
    if (clr.length) raw = raw.filter(function (f) { return !(f.cat === 'classified' && clr.some(function (c) { return c.start <= f.end && f.start - c.end <= 6; })); });

    // resolve overlaps: most severe first, then longest; one finding per span
    raw.sort(function (a, b) {
      var ra = SEV_RANK[a.sev] != null ? SEV_RANK[a.sev] : 9, rb = SEV_RANK[b.sev] != null ? SEV_RANK[b.sev] : 9;
      if (ra !== rb) return ra - rb;
      return (b.end - b.start) - (a.end - a.start);
    });
    var kept = [];
    raw.forEach(function (f) { if (!overlapsAny(f.start, f.end, kept.map(function (k) { return [k.start, k.end]; }))) kept.push(f); });

    // attach explain/suggest + map to original offsets
    kept.forEach(function (f) {
      var cat = SENS.categories[f.cat];
      f.severity = f.sev;
      f.origStart = pos[f.start] != null ? pos[f.start] : -1;
      f.origEnd = pos[f.end - 1] != null ? pos[f.end - 1] + 1 : -1;
      if (cat) {
        f.explain = (cat.explain && cat.explain.he) || '';
        f.explainEn = (cat.explain && cat.explain.en) || '';
        f.suggestions = (cat.suggest && cat.suggest.he) || [''];
        f.suggestionsEn = (cat.suggest && cat.suggest.en) || null; // an English CV gets English wording (mil-ui picks by the text)
        f.color = cat.color; f.blocksPdf = !!cat.blocksPdf; f.autoRemove = !!cat.autoRemove;
        f.inAcceptAll = !!cat.inAcceptAll; f.redactForAI = cat.redactForAI !== false;
      }
    });
    kept.sort(function (a, b) { return a.start - b.start; });
    return kept;
  }

  function detectPeopleNames(fold, out) {
    var ctx = (SENS.contextRules || []).filter(function (c) { return c.cat === 'people_names'; });
    ctx.forEach(function (c) {
      (c.lead || []).forEach(function (lead) {
        var ln = foldStr(normalize(lead).fold);
        var optAlt = (c.optional || []).map(function (o) { return esc(foldStr(normalize(o).fold)); }).join('|');
        var re = new RegExp(LB + PRE + esc(ln) + '\\s+(?:(?:' + optAlt + ')\\s+)?([\\u05D0-\\u05EA]{2,})', 'g');
        var mm; re.lastIndex = 0;
        while ((mm = re.exec(fold)) !== null) {
          var name = mm[1] || '';
          if (/^(שלי|היה|הוא|אמר|אמרה|היתה|נתנ|ביקש|שלח)$/.test(name)) continue;  // stopwords (folded)
          if (isSensitiveWord(name)) continue;                                      // "מ\"פ בגולני" — Golani is a unit, not a person's name
          out.push({ start: mm.index, end: mm.index + mm[0].length, text: mm[0], cat: 'people_names', ruleId: c.id, kind: 'context', sev: 'warn' });
          if (mm.index === re.lastIndex) re.lastIndex++;
        }
      });
    });
  }

  function detectFallback(fold, out) {
    var allow = {};
    (SENS.civilAbbrAllow || []).forEach(function (a) { allow[foldStr(normalize(a).fold)] = 1; allow[foldStr(normalize(a).fold).replace(/"/g, '')] = 1; });
    // Hebrew acronym: letters with a gershayim in the middle
    var re = new RegExp(LB + PRE + '([\\u05D0-\\u05EA]{1,4}"[\\u05D0-\\u05EA]{1,2})' + RB, 'g');
    var mm; re.lastIndex = 0;
    while ((mm = re.exec(fold)) !== null) {
      var tok = mm[1];
      if (allow[tok]) continue;
      // skip if a known dict/term already covers this exact token
      if (knownToken(tok)) continue;
      out.push({ start: mm.index + (mm[0].length - tok.length), end: mm.index + mm[0].length, text: tok, cat: 'review', ruleId: 'fallback.acronym', kind: 'fallback', sev: 'review' });
      if (mm.index === re.lastIndex) re.lastIndex++;
    }
  }
  function isSensitiveWord(w) {
    var f = normalize(w).fold, hit = false;
    COMPILED.terms.forEach(function (m) { if (hit) return; m.re.lastIndex = 0; if (m.re.test(f)) hit = true; });
    return hit;
  }
  function knownToken(tok) {
    var all = COMPILED.terms.concat(COMPILED.roles, COMPILED.jargon);
    return all.some(function (m) { m.re.lastIndex = 0; var r = new RegExp('^(?:' + m.re.source.replace(LB, '').replace(RB, '').replace(PRE, '') + ')$'); try { return r.test(tok); } catch (e) { return false; } });
  }

  // ================================================================
  // 3. SUGGEST  (§6, §7)
  // ================================================================
  function suggest(finding) {
    var cat = SENS.categories[finding.cat] || {};
    var he = (cat.suggest && cat.suggest.he) || [''];
    return {
      category: finding.cat, severity: finding.severity || finding.sev,
      replacement: he[0], options: he,
      explain: (cat.explain && cat.explain.he) || '',
      isRemoval: he[0] === '',
      noticeKeep: finding.cat === 'unit_known'            // notice: [הסר]/[השאר], no auto change
    };
  }

  // ================================================================
  // REDACT  (§25) — remove block/private (and redactForAI warn) before any AI send.
  // notice / allowed / Israeli cities / Swords of Iron are NOT removed.
  // ================================================================
  function redact(text, opts) {
    opts = opts || {};
    var N = normalize(text);
    var findings = detect(text, { jargon: false, fallback: false });
    var removed = [];
    // work on the original string using original offsets, right-to-left
    var out = String(text == null ? '' : text);
    findings.filter(function (f) {
      var cat = SENS.categories[f.cat] || {};
      if (f.cat === 'unit_known') return false;                         // Lavi: never auto-remove
      return cat.redactForAI !== false && (f.severity === 'block' || f.severity === 'private' || (opts.warn && f.severity === 'warn'));
    }).sort(function (a, b) { return b.origStart - a.origStart; }).forEach(function (f) {
      if (f.origStart < 0) return;
      removed.push({ text: out.slice(f.origStart, f.origEnd), cat: f.cat });
      out = out.slice(0, f.origStart) + '[הוסר]' + out.slice(f.origEnd);
    });
    return { text: out.replace(/\s*\[הוסר\]\s*/g, ' ').replace(/\s+/g, ' ').trim(), removed: removed };
  }

  // ================================================================
  // FINAL CHECK before PDF/copy (§26.6) — block & private block the download.
  // ================================================================
  function finalCheck(text) {
    var findings = detect(text, { jargon: false, fallback: false });
    var blocking = findings.filter(function (f) { return f.severity === 'block' || f.severity === 'private'; });
    var soft = findings.filter(function (f) { return f.severity === 'notice' || f.severity === 'warn'; });
    return { ok: blocking.length === 0, blocking: blocking, soft: soft, canDownload: blocking.length === 0 };
  }

  // ================================================================
  // 5. TRANSLATE  (§8, §16, §17, §18)
  // ================================================================
  function approxNumber(text) {
    var N = normalize(text).nq; // keep final letters so "אנשים"/"לוחמים" match
    // responsibility number: near אנשים/לוחמים/חיילים, or after אחראי/פיקדתי/ניהלתי
    var m = N.match(/(?:בערך\s*|כ-?\s*)?(\d{1,4})\s*(?:אנשים|לוחמים|חיילים|איש|עובדים)/);
    var approx = /בערך|כ-?\s*\d/.test(N);
    if (!m) { m = N.match(/(?:אחראי(?:\s+על)?|פיקדתי(?:\s+על)?|ניהלתי|הובלתי)\s+(?:על\s+)?(?:בערך\s*|כ-?\s*)?(\d{1,4})/); }
    if (!m) return null;
    return { n: m[1], approx: approx, out: (approx ? 'כ-' : '') + m[1] };
  }

  function fillTemplate(tpl, lang, vars) {
    if (!tpl) return '';
    var hasAll = (tpl.requires || []).every(function (k) { return vars[k] != null && vars[k] !== ''; });
    var base = hasAll ? (tpl[lang] || tpl.he) : (tpl[lang + '_noNumber'] || tpl.he_noNumber || tpl[lang] || tpl.he);
    // optional {k?:...text with {k}...}
    base = base.replace(/\{(\w+)\?:((?:[^{}]|\{\w+\})*)\}/g, function (_, k, inner) {
      if (vars[k] != null && vars[k] !== '') return inner.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
      return '';
    });
    // plain {k}
    base = base.replace(/\{(\w+)\}/g, function (_, k) { return vars[k] != null ? vars[k] : ''; });
    return base.replace(/\s+/g, ' ').replace(/\s+([.,])/g, '$1').trim();
  }

  function findRole(text) {
    var N = normalize(text), fold = N.fold, hits = [];
    COMPILED.roles.forEach(function (m) {
      m.re.lastIndex = 0; var mm;
      while ((mm = m.re.exec(fold)) !== null) { hits.push(m.entry); if (mm.index === m.re.lastIndex) m.re.lastIndex++; }
    });
    if (!hits.length) return null;
    var order = DICT.levels;
    hits.sort(function (a, b) { return order.indexOf(b.level) - order.indexOf(a.level); });
    return hits[0];
  }

  function translate(input, opts) {
    opts = opts || {};
    var lang = opts.lang === 'en' ? 'en' : 'he';
    var gender = opts.gender || '';
    var industry = opts.industry || '';
    var text = typeof input === 'string' ? input : (input && input.text) || '';
    var role = findRole(text);
    var out = { lang: lang, roleId: role ? role.id : null, level: role ? role.level : null, lines: [], questions: [], removed: [], note: role ? role.note : null };

    // sensitive content removed from any free text we reuse
    var red = redact(text);
    out.removed = red.removed;

    if (!role) {
      // no role recognised → translate free text jargon only, no invented level
      out.lines.push(jargonReplace(red.text, lang));
      return out;
    }
    if (role.ambiguous) {
      out.ambiguous = true;
      out.questions = (role.ask || []).map(function (a) { return { field: a.field, q: a[lang] || a.he }; });
      return out;
    }

    // title (industry/gender aware)
    var title = roleTitle(role, lang, industry, gender);
    if (title) out.lines.push(title);

    // numbers
    var num = approxNumber(text);
    var vars = {};
    if (num) vars.people = num.out;
    if (opts.people) vars.people = opts.people;
    if (opts.leads) vars.leads = opts.leads;
    if (opts.duration) vars.duration = opts.duration;

    // templates for the level
    (role.templates || []).forEach(function (tid) {
      var tpl = DICT.templates[tid]; if (!tpl) return;
      if ((tid.indexOf('.cv.') >= 0)) {
        var line = fillTemplate(tpl, lang, vars);
        if (line && out.lines.indexOf(line) < 0) out.lines.push(line);
        // ask for a missing required number
        if ((tpl.requires || []).some(function (k) { return vars[k] == null || vars[k] === ''; })) {
          (role.ask || []).forEach(function (a) { if (!out.questions.some(function (q) { return q.field === a.field; })) out.questions.push({ field: a.field, q: a[lang] || a.he }); });
        }
      }
    });
    out.lines = out.lines.filter(Boolean);
    return out;
  }

  function roleTitle(role, lang, industry, gender) {
    var o = (role.out && role.out[lang]) || {};
    if (industry && o.industry && o.industry[industry]) return o.industry[industry];
    var titles = o.title || [];
    var t = titles[0] || '';
    if (lang === 'he' && gender && role.gender) {
      // prefer a gendered phrasing for summary/interview; CV lines stay name-action (neutral)
      if (gender === 'f') t = t.replace('מנהל/ת', 'מנהלת').replace('מפקד/ת', 'מפקדת');
      if (gender === 'm') t = t.replace('מנהל/ת', 'מנהל').replace('מפקד/ת', 'מפקד');
    }
    return t;
  }

  function jargonReplace(text, lang) {
    var out = String(text == null ? '' : text);
    (DICT.jargon || []).forEach(function (j) {
      var to = (lang === 'en' ? j.en : j.he); if (to == null) return;
      var needles = needlesFor([j.k]);
      needles.forEach(function (n) {
        var re = new RegExp(LB + '(' + PRE + ')(' + esc(n) + ')' + RB, 'g');
        out = foldReplace(out, re, to);
      });
    });
    return out.replace(/\s+/g, ' ').trim();
  }
  // replace on fold but write back into original casing/text approximately
  function foldReplace(orig, re, to) {
    var N = normalize(orig); var fold = N.fold, pos = N.pos, res = orig, edits = [];
    var mm; re.lastIndex = 0;
    while ((mm = re.exec(fold)) !== null) {
      var pfx = mm[1] || '';
      var s = mm.index + pfx.length, e = mm.index + mm[0].length;
      var os = pos[s] != null ? pos[s] : -1, oe = pos[e - 1] != null ? pos[e - 1] + 1 : -1;
      if (os >= 0) edits.push([os, oe, (pos[mm.index] != null && pfx ? orig.slice(pos[mm.index], os) : '') + to]);
      if (mm.index === re.lastIndex) re.lastIndex++;
    }
    edits.sort(function (a, b) { return b[0] - a[0]; }).forEach(function (ed) { res = res.slice(0, ed[0]) + ed[2] + res.slice(ed[1]); });
    return res;
  }

  // ================================================================
  var API = { normalize: normalize, detect: detect, suggest: suggest, translate: translate, redact: redact, finalCheck: finalCheck, loadData: loadData, _compiled: function () { return COMPILED; } };

  // auto-wire data
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
    try { loadData(require('./mil-dict.json'), require('./mil-sensitive.json')); } catch (e) {}
  }
  if (root) {
    root.MomentumMil = API;
    if (root.MOMENTUM_MIL_DICT && root.MOMENTUM_MIL_SENSITIVE) loadData(root.MOMENTUM_MIL_DICT, root.MOMENTUM_MIL_SENSITIVE);
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
