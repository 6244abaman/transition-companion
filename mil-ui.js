/*
 * mil-ui.js — UI for the military→civilian translator (§26).
 * window.MomentumMilUI = { panel, guardPdf, available }
 *
 * Self-contained and defensive: if MomentumMil is missing or throws, every
 * entry point no-ops so the CV builder, chat and PDF keep working as before.
 * Tone (§26.9): no "אסור"/"שגיאה"/"אזהרה!" — only "עדיף", "כדאי", "רק לוודא".
 */
(function (w, d) {
  'use strict';
  function Mil() { return w.MomentumMil; }
  function available() { try { return !!(Mil() && Mil()._compiled && Mil()._compiled().terms.length); } catch (e) { return false; } }

  function h(tag, attrs, kids) {
    var el = d.createElement(tag); attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      if (k === 'class') el.className = attrs[k];
      else if (k === 'text') el.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on' && typeof attrs[k] === 'function') el.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null) el.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c != null && c !== false) el.appendChild(typeof c === 'string' ? d.createTextNode(c) : c); });
    return el;
  }
  function he(lang) { return lang !== 'en'; }
  function T(lang, hes, ens) { return he(lang) ? hes : ens; }

  var SESSION_IGNORE = {}; // {field|ruleId|hash: true} for the current session

  // fields: [{key, label, get:()=>string, set:(v)=>void}]
  // Scans every field, returns findings tagged with their field.
  function scan(fields) {
    var all = [];
    fields.forEach(function (f) {
      var text = String(f.get() || '');
      if (!text.trim()) return;
      var found;
      try { found = Mil().detect(text); } catch (e) { found = []; }
      found.forEach(function (x) {
        if (x.severity === 'jargon' || x.cat === 'course') return; // jargon handled by the translate button, not as a card
        var ignKey = f.key + '|' + x.ruleId + '|' + (x.text || '');
        if (SESSION_IGNORE[ignKey] && x.severity !== 'block' && x.severity !== 'private') return;
        x._field = f; x._ignKey = ignKey; x._orig = x.origStart >= 0 ? text.slice(x.origStart, x.origEnd) : '';
        // English text gets the English wordings (they would otherwise drop Hebrew into an English CV)
        if (!/[\u05D0-\u05EA]/.test(text) && x.suggestionsEn && x.suggestionsEn.length) x.suggestions = x.suggestionsEn;
        all.push(x);
      });
    });
    return all;
  }

  // The Hebrew letters a match carries in front of the term itself (ב, ו, מ, ל, ה, כ, ש, וב…): kept when a word
  // replaces the detail, so "שירתתי ביחידה 8200" becomes "שירתתי ביחידה טכנולוגית" and not "שירתתי יחידה טכנולוגית".
  function lead(x, orig) {
    var m = /^(?:ו|ש|כש)?[הבכלמ]?/.exec(orig || ''), n = m ? m[0].length : 0;
    for (; n > 0; n--) {
      var rest = orig.slice(n);
      try { if (Mil().detect(rest, { jargon: false, fallback: false }).some(function (y) { return y.ruleId === x.ruleId && y.origStart === 0; })) return orig.slice(0, n); } catch (e) { return ''; }
    }
    return '';
  }
  // what is left after a detail is taken out reads cleanly: no double spaces, no space before a comma, line breaks kept
  var JOINS = /^ו?(?:בגלל|עקב|בעקבות|בשל|של|עם|כולל|גם|על|את|עבור|לאחר|אחרי|בזמן|במהלך|כי|מפני|אבל|או|כמו|ש)?$/;
  function hollow(sentence) { var w = sentence.replace(/[.!?;,:"'()\-–]/g, ' ').trim().split(/\s+/).filter(Boolean); return w.length > 0 && w.every(function (x) { return JOINS.test(x); }); }
  function tidy(t) {
    return String(t || '').split('\n').map(function (l) {
      l = l.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+([,.;:!?])/g, '$1').replace(/([,;:])(?=[,.;:])/g, '').replace(/^[ \t,.;:]+/, '').replace(/[ \t,;:]+$/, '');
      var parts = l.match(/[^.!?;]+[.!?;]*\s*/g) || [];
      return parts.filter(function (x) { return !hollow(x); }).join('').trim();
    }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  // taking a detail out also takes the letters glued in front of it (בבסיס → nothing left of "ב")
  function withGlue(text, s) {
    var k = s; while (k > 0 && /[\u05D0-\u05EA]/.test(text.charAt(k - 1))) k--;
    var glue = text.slice(k, s); return glue && /^(?:ו|ש|כש)?[הבכלמ]?$/.test(glue) ? k : s;
  }
  // Returns true when the field changed. The words are looked up again if the text moved since the scan.
  function applyReplace(f, finding, replacement, keepRaw) {
    var text = String(f.get() || ''), s = finding.origStart, e = finding.origEnd, orig = finding._orig;
    if (s == null || s < 0 || e <= s) return false;
    if (orig && text.slice(s, e) !== orig) { var at = text.indexOf(orig); if (at < 0) return false; s = at; e = at + orig.length; }
    if (!replacement) s = withGlue(text, s);
    var now = text.slice(s, e), p = replacement ? lead(finding, now) : '';
    var put = replacement ? p + (/ה$/.test(p) && /^ה/.test(replacement) ? replacement.slice(1) : replacement) : '';
    var out = text.slice(0, s) + put + text.slice(e);
    f.set(keepRaw ? out : tidy(out));
    return true;
  }
  // Takes out every detail that keeps the CV from downloading (block / private), in every field, right to left so
  // the places stay right. Removal only: nothing is invented in their place. Returns the words that were taken out.
  function fixBlocking(fields) {
    var removed = [];
    if (!available()) return removed;
    (fields || []).forEach(function (f) {
      var text = String(f.get() || ''); if (!text.trim()) return;
      var found; try { found = Mil().detect(text, { jargon: false, fallback: false }); } catch (e) { return; }
      var hits = found.filter(function (x) { return (x.severity === 'block' || x.severity === 'private') && x.origStart >= 0 && x.origEnd > x.origStart; })
        .sort(function (a, b) { return b.origStart - a.origStart; });
      if (!hits.length) return;
      var out = text, edge = Infinity;
      var mine = [];
      hits.forEach(function (x) { if (x.origEnd > edge) return; var st = withGlue(out, x.origStart); mine.unshift(out.slice(x.origStart, x.origEnd).trim()); out = out.slice(0, st) + out.slice(x.origEnd); edge = st; });
      removed.push.apply(removed, mine); // in reading order
      f.set(tidy(out));
    });
    return removed;
  }

  // Build the panel element. Re-rendered after every action (offsets shift).
  function panel(fields, lang, onChange) {
    var wrap = h('div', { class: 'mil-panel', role: 'region', 'aria-live': 'polite' });
    function rerender() { var next = render(); wrap.replaceChildren.apply(wrap, next); }
    function render() {
      if (!available()) return [];
      var findings;
      try { findings = scan(fields); } catch (e) { return []; }
      if (!findings.length) return [];
      var nBlock = findings.filter(function (x) { return x.severity === 'block' || x.severity === 'private'; }).length;
      var barCls = 'mil-bar' + (nBlock ? ' mil-bar-block' : '');
      var title = nBlock
        ? T(lang, 'יש כאן פרטים שעדיף לא לכתוב בקו"ח (' + nBlock + ')', 'Some details here are better left out of a CV (' + nBlock + ')')
        : T(lang, 'מצאנו ' + findings.length + ' דברים ששווה לבדוק', 'We found ' + findings.length + ' things worth checking');
      var softFindings = findings.filter(function (x) { return x.inAcceptAll; });
      var bar = h('div', { class: barCls }, [
        h('span', { class: 'mil-bar-t', text: title }),
        softFindings.length ? h('button', { type: 'button', class: 'mil-accept-all', onclick: function () {
          softFindings.slice().sort(function (a, b) { return b.origStart - a.origStart; })
            .forEach(function (x) { applyReplace(x._field, x, (x.suggestions && x.suggestions[0]) || '', true); });
          softFindings.forEach(function (x) { if (!x._field._tidied) { x._field._tidied = true; x._field.set(tidy(x._field.get())); } });
          softFindings.forEach(function (x) { delete x._field._tidied; });
          onChange && onChange(); rerender();
        }, text: T(lang, 'קבל הכול', 'Accept all') }) : null
      ]);
      var cards = findings.map(function (x) { return card(x); });
      return [bar].concat(cards);
    }
    function card(x) {
      var isNotice = x.cat === 'unit_known';
      var removal = (x.suggestions && x.suggestions[0] === '');
      var opts = (x.suggestions || ['']).filter(function (s, i) { return i === 0 || s; });
      var head = h('div', { class: 'mil-card-h' }, [
        h('span', { class: 'mil-dot mil-dot-' + (x.color || 'slate'), 'aria-hidden': 'true' }),
        h('span', { class: 'mil-term', text: '"' + (x.text || '').trim() + '"' }),
        isNotice ? h('span', { class: 'mil-tag', text: T(lang, 'המלצה', 'Recommendation') }) : null
      ]);
      var expl = h('p', { class: 'mil-expl', text: he(lang) ? (x.explain || '') : (x.explainEn || x.explain || '') });
      // Explicit "what to do" line (the solution), alongside the explanation (the problem).
      var altWord = (x.suggestions || []).filter(function (s) { return s; })[0] || '';
      var sugText = removal
        ? (altWord ? T(lang, 'להסיר, או "', 'Remove, or "') + altWord + '"' : T(lang, 'להסיר', 'Remove it'))
        : (altWord || T(lang, 'להסיר', 'Remove it'));
      var sugLine = h('p', { class: 'mil-sug' }, [h('b', { text: T(lang, 'הצעה: ', 'Suggestion: ') }), d.createTextNode(sugText)]);
      var actions = h('div', { class: 'mil-actions' }, buttons());
      function buttons() {
        if (isNotice) {
          return [
            h('button', { type: 'button', class: 'mil-btn mil-btn-primary', onclick: function () { applyReplace(x._field, x, opts.find(function (s) { return s; }) || ''); onChange && onChange(); rerender(); }, text: T(lang, 'להסיר', 'Remove') }),
            h('button', { type: 'button', class: 'mil-btn', onclick: function () { SESSION_IGNORE[x._ignKey] = true; rerender(); }, text: T(lang, 'השאר', 'Keep') })
          ];
        }
        var b = [];
        b.push(h('button', { type: 'button', class: 'mil-btn mil-btn-primary', onclick: function () { applyReplace(x._field, x, removal ? '' : (opts[0] || '')); onChange && onChange(); rerender(); }, text: removal ? T(lang, 'להסיר', 'Remove') : T(lang, 'קבל', 'Accept') }));
        // alternative wordings (if any beyond the first)
        opts.slice(1).forEach(function (s) { if (s) b.push(h('button', { type: 'button', class: 'mil-btn', onclick: function () { applyReplace(x._field, x, s); onChange && onChange(); rerender(); }, text: s })); });
        b.push(h('button', { type: 'button', class: 'mil-btn', onclick: function () { SESSION_IGNORE[x._ignKey] = true; rerender(); }, text: T(lang, 'התעלם', 'Ignore') }));
        return b;
      }
      return h('div', { class: 'mil-card', role: 'group' }, [head, expl, sugLine, actions]);
    }
    rerender();
    wrap.milRefresh = rerender;
    return wrap;
  }

  // Pre-PDF / pre-copy gate (§26.6). Returns true if safe to proceed; otherwise
  // shows a blocking modal and returns false. block/private block; notice/warn don't.
  // opts (optional): {fix: () => [removed words], after: () => download again, show: () => go to the cards}.
  // With fix, "Remove them now" really takes the details out (owner, 3 Dec 2026: "I pressed fix and nothing was fixed").
  function guardPdf(text, lang, opts) {
    if (!available()) return true;
    var res;
    try { res = Mil().finalCheck(text); } catch (e) { return true; }
    if (res.canDownload) return true;
    showGate(res, lang, opts || null);
    return false;
  }
  function showGate(res, lang, opts) {
    var old = d.getElementById('milGate'); if (old) old.remove();
    var close = function () { var g = d.getElementById('milGate'); if (g) g.remove(); };
    var canFix = !!(opts && typeof opts.fix === 'function');
    var box = h('div', { class: 'mil-gate-box', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'milGateT' });
    var focusFirst = function () { try { var b = box.querySelector('.mil-btn-primary'); if (b) b.focus(); } catch (e) {} };
    var why = function (f) {
      var t = he(lang) ? (f.explain || '') : (f.explainEn || f.explain || '');
      var kept = t.replace(/([.!?])\s+/g, '$1\u0001').split('\u0001').filter(function (x) { return !/כתבנו|we wrote|we kept/i.test(x); }).join(' ');
      return kept || t;
    };
    function ask() {
      var items = res.blocking.map(function (f) {
        return h('li', {}, [h('b', { text: '"' + (f.text || '').trim() + '"' }), d.createTextNode('  —  ' + why(f))]);
      });
      box.replaceChildren.apply(box, [
        h('h3', { class: 'mil-gate-title', id: 'milGateT', text: T(lang, 'אי אפשר להוריד עדיין', "You can't download yet") }),
        h('p', { class: 'mil-gate-body', text: T(lang, 'יש בקו"ח ' + res.blocking.length + ' פרטים שעדיף שלא יופיעו בו:', 'Your CV has ' + res.blocking.length + ' details that are better left out:') }),
        h('ul', { class: 'mil-gate-list' }, items),
        h('p', { class: 'mil-gate-how', text: canFix
          ? T(lang, 'אפשר להסיר את כולם בלחיצה אחת. שום דבר לא נכתב במקומם, ואפשר לנסח מחדש אחר כך.', 'You can remove them all in one tap. Nothing is written in their place, and you can reword afterwards.')
          : T(lang, 'איך מתקנים: לוחצים על כל פרט למעלה בטופס ובוחרים "להסיר" או "לערוך".', 'To fix: use the cards in the form above and choose "Remove" or "Edit".') }),
        res.soft.length ? h('p', { class: 'mil-gate-soft', text: T(lang, 'יש עוד ' + res.soft.length + ' המלצות שאפשר לבדוק.', res.soft.length + ' more suggestions you can review.') }) : null,
        canFix
          ? h('div', { class: 'mil-gate-btns' }, [
              h('button', { type: 'button', class: 'mil-btn mil-btn-primary mil-gate-fix', onclick: remove, text: T(lang, 'להסיר אותם עכשיו', 'Remove them now') }),
              typeof opts.show === 'function' ? h('button', { type: 'button', class: 'mil-btn mil-gate-self', onclick: function () { close(); opts.show(); }, text: T(lang, 'לתקן בעצמי', "I'll fix it myself") }) : null,
              h('button', { type: 'button', class: 'mil-btn mil-gate-cancel', onclick: close, text: T(lang, 'סגירה', 'Close') })
            ])
          : h('button', { type: 'button', class: 'mil-btn mil-btn-primary mil-gate-fix', onclick: close, text: T(lang, 'תקן עכשיו', 'Fix now') })
      ].filter(Boolean));
      focusFirst();
    }
    function remove() {
      var removed = [];
      try { removed = opts.fix() || []; } catch (e) { removed = []; }
      if (!removed.length) { close(); if (typeof opts.show === 'function') opts.show(); return; } // nothing could go automatically: to the cards
      // what was taken out, and the download one tap away
      box.replaceChildren(
        h('h3', { class: 'mil-gate-title mil-gate-done', id: 'milGateT', text: T(lang, removed.length === 1 ? 'פרט אחד הוסר' : 'הוסרו ' + removed.length + ' פרטים', removed.length === 1 ? '1 detail removed' : removed.length + ' details removed') }),
        h('p', { class: 'mil-gate-body', text: T(lang, 'אלה ירדו מקורות החיים:', 'These came out of your CV:') }),
        h('ul', { class: 'mil-gate-list mil-gate-gone' }, removed.map(function (w) { return h('li', {}, [h('s', { text: '"' + w + '"' })]); })),
        h('p', { class: 'mil-gate-how', text: T(lang, 'כדאי להציץ בתצוגה המקדימה שהמשפטים עדיין נקראים טוב.', 'Worth a glance at the preview to check the sentences still read well.') }),
        h('div', { class: 'mil-gate-btns' }, [
          h('button', { type: 'button', class: 'mil-btn mil-btn-primary mil-gate-go', onclick: function () { close(); if (typeof opts.after === 'function') opts.after(); }, text: T(lang, 'להוריד עכשיו', 'Download now') }),
          h('button', { type: 'button', class: 'mil-btn mil-gate-check', onclick: close, text: T(lang, 'לבדוק קודם', 'Check first') })
        ]));
      focusFirst();
    }
    ask();
    var overlay = h('div', { id: 'milGate', class: 'mil-gate', onclick: function (e) { if (e.target.id === 'milGate') { /* keep open; don't dismiss accidentally */ } } }, [box]);
    d.body.appendChild(overlay);
    focusFirst();
  }

  // Chat pre-send bar (§25.7). Returns true if it intercepted (showed the bar and did NOT send);
  // false if there's nothing to flag and the caller should send normally.
  // Medical/mental (private) never blocks in chat — it only shows the question once per session.
  var privateShown = false;
  function chatGuard(text, lang, proceed, proceedRedacted) {
    if (!available()) return false;
    var findings;
    try { findings = Mil().detect(text, { jargon: false, fallback: false }); } catch (e) { return false; }
    var blocks = findings.filter(function (f) { return f.severity === 'block'; });
    var privs = findings.filter(function (f) { return f.severity === 'private'; });
    var show = blocks.length > 0 || (privs.length > 0 && !privateShown);
    if (!show) return false;
    if (privs.length) privateShown = true;
    var n = blocks.length + privs.length;
    var composer = d.getElementById('composer'); if (!composer) return false;
    var old = d.getElementById('milChatBar'); if (old) old.remove();
    function done() { var b = d.getElementById('milChatBar'); if (b) b.remove(); }
    var bar = h('div', { id: 'milChatBar', class: 'mil-chatbar', role: 'status' }, [
      h('span', { class: 'mil-chatbar-t', text: T(lang, 'בהודעה יש פרטים שעדיף לא לשלוח (' + n + '). להסיר לפני שליחה?', 'This message has details you may not want to send (' + n + '). Remove them first?') }),
      h('div', { class: 'mil-chatbar-btns' }, [
        h('button', { type: 'button', class: 'mil-btn mil-btn-primary', onclick: function () { done(); var r = text; try { r = Mil().redact(text).text; } catch (e) {} proceedRedacted ? proceedRedacted(r) : proceed(r); }, text: T(lang, 'הסר ושלח', 'Remove & send') }),
        h('button', { type: 'button', class: 'mil-btn', onclick: function () { done(); proceed(text); }, text: T(lang, 'לשלוח כמו שזה', 'Send as is') }),
        h('button', { type: 'button', class: 'mil-btn', onclick: function () { done(); var inp = d.getElementById('input'); if (inp) { inp.value = text; try { inp.focus({ preventScroll: true }); } catch (e) {} } }, text: T(lang, 'לערוך', 'Edit') })
      ])
    ]);
    composer.parentNode.insertBefore(bar, composer);
    return true;
  }

  w.MomentumMilUI = { panel: panel, guardPdf: guardPdf, chatGuard: chatGuard, fixBlocking: fixBlocking, available: available };
})(window, document);
