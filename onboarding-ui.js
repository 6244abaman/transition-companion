/*
 * onboarding-ui.js — window.MomentumOnboarding(ctx): the sign-up questionnaire
 * screens (build-spec §5, §12). Same factory pattern as MomentumTools; returns
 * { pages: { onboarding }, heads }. Registered last in companion-plus's factory
 * list (E3) so it overrides the old wizard's PAGES.onboarding.
 *
 * Lavi's correction: NO summary screen. "סיימתי" on the last question sets the
 * profile to done and opens the normal Home screen (already adapted).
 *
 * Guarded: if the data modules are missing it returns no page, and the old
 * wizard stays. One screen per visible question; branches render inline and do
 * not change the "question N of M" counter.
 */
window.MomentumOnboarding = function (ctx) {
  'use strict';
  var h = ctx.h, btn = ctx.btn, icon = ctx.icon, tr = ctx.tr;
  var Copy = window.TCOnboardingCopy, Logic = window.TCOnboardingLogic, Prof = window.TCProfile;
  if (!Copy || !Logic || !Prof) return {}; // guard: fall back to the old wizard

  // keep the single source of truth in step with companion-plus's live P
  try { Prof.attachLegacy(ctx.P, ctx.store); } catch (e) {}

  function goHome() { try { if (window.MomentumPlus && window.MomentumPlus.goHome) return window.MomentumPlus.goHome(); } catch (e) {} var b = document.querySelector('[data-nav="home"]'); if (b) b.click(); }
  function refreshHome() { try { if (window.MomentumPlus && window.MomentumPlus.renderHome) window.MomentumPlus.renderHome(); } catch (e) {} }
  function reduceMotion() { try { return document.documentElement.getAttribute('data-motion') === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function gword(addr) { return addr; } // me.address drives m/f/n elsewhere; labels here are neutral (§5.0)

  // ---------- state ----------
  var container = null;   // the page body we own
  var curId = null;       // current question id, or '__intro__' / '__details__'
  var draft = {};         // working values for the current screen
  var errCode = '';

  function profile() { return Prof.get(); }

  // ---------- entry ----------
  function render() {
    container = h('div', { class: 'ob-root', dir: 'rtl', lang: 'he' });
    // while typing (keyboard up), the "next" bar stops floating over the screen — it never covers
    // the suggestions, the locality list or the goals text; it waits at the end of the question
    var isTypingField = function (t) { return t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && /^(text|search|email|tel|number)$/i.test(t.type || 'text'))); };
    container.addEventListener('focusin', function (e) { if (isTypingField(e.target)) container.classList.add('ob-typing'); });
    container.addEventListener('focusout', function (e) { if (isTypingField(e.target)) setTimeout(function () { if (!isTypingField(document.activeElement)) container.classList.remove('ob-typing'); }, 150); });
    var st = profile().onboarding.status;
    if (st === 'done') curId = '__details__';
    else if (st === 'not_started') curId = '__intro__';
    else curId = firstUnanswered();
    paint();
    return container;
  }

  function firstUnanswered() {
    var p = profile(), vis = Logic.visibleQuestions(p);
    for (var i = 0; i < vis.length; i++) { if (!answered(vis[i], p)) return vis[i]; }
    return vis[0];
  }
  function answered(id, p) {
    switch (id) {
      case 'q1': return !!p.me.address;
      case 'q2': return !!p.service.status;
      case 'q3': return !!p.service.type;
      case 'q4': return !!p.service.certificate;
      case 'q5': return !!p.reserve.status;
      case 'q6': return (p.now.status || []).length > 0 || !!p.now.updatedAt;
      case 'q7': return !!(p.education.bagrut || p.education.psychometric || p.education.prior);
      case 'q8': return !!(p.home.locality || p.home.region);
      case 'q9': return !!p.living.type;
      case 'q10': return anyGroup(p) || !!p.groups.none || !!p.groups.undisclosed;
      case 'q11': return (p.needs.selected || []).length > 0;
      case 'q12': return (p.goals.selected || []).length > 0 || !!p.goals.setAt;
    }
    return false;
  }
  function anyGroup(p) { return ['lone', 'oleh', 'tashmash', 'minority', 'ethiopian', 'haredi', 'wounded', 'orphan'].some(function (k) { return p.groups[k]; }); }

  // ---------- paint ----------
  function paint() {
    if (!container) return;
    errCode = '';
    container.replaceChildren();
    if (curId === '__intro__') return container.append(introScreen());
    if (curId === '__details__') return container.append(detailsScreen());
    container.append(questionScreen(curId));
    // focus the title for screen readers
    // focus the title for screen readers without letting the browser pick its own scroll target,
    // then start the new question cleanly at the top (the page or the scrolling sheet)
    try {
      var t = container.querySelector('.ob-title'); if (t) t.focus({ preventScroll: true });
      var pg = document.getElementById('plusPage'), sc = pg && pg.scrollHeight > pg.clientHeight ? pg : (document.scrollingElement || document.documentElement);
      sc.scrollTop = 0;
    } catch (e) {}
  }

  // The welcome mark: Momentum's horizon — a sunrise over two ridges, drawn the
  // way the splash does (stroke reveal, spline ease). This is the one bold
  // moment; everything after it stays quiet.
  function heroMark() {
    var wrap = h('div', { class: 'ob-hero-mark', 'aria-hidden': 'true' });
    wrap.innerHTML =
      '<svg viewBox="0 0 132 108" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
      '<linearGradient id="obSun" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#FFC36B"/><stop offset="1" stop-color="#FF7A4D"/></linearGradient>' +
      '<radialGradient id="obGlow"><stop offset="0" stop-color="#FFC36B" stop-opacity=".5"/>' +
      '<stop offset="1" stop-color="#FFC36B" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="obClip"><rect x="0" y="0" width="132" height="78"/></clipPath>' +
      '</defs>' +
      '<circle class="ob-sun-glow" cx="66" cy="66" r="40" fill="url(#obGlow)"/>' +
      '<g clip-path="url(#obClip)"><circle class="ob-sun" cx="66" cy="70" r="15" fill="url(#obSun)"/></g>' +
      '<path class="ob-peak ob-peak-back" d="M4 78 46 36l20 22 20-16 42 36z" fill="currentColor" opacity=".28"/>' +
      '<path class="ob-peak ob-peak-front" d="M18 78 54 44l16 17 15-12 29 29z" fill="currentColor" opacity=".9"/>' +
      '<path class="ob-horizon" d="M8 80c30-8 86-8 116 0" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>' +
      '</svg>';
    return wrap;
  }

  function introScreen() {
    var c = Copy.intro;
    return h('div', { class: 'ob-screen ob-intro' },
      heroMark(),
      h('h1', { class: 'ob-title', tabindex: '-1' }, c.title),
      h('p', { class: 'ob-lead' }, c.line),
      h('p', { class: 'ob-small' }, c.small),
      h('div', { class: 'ob-cta' },
        btn(c.start, function () { Prof.set('onboarding.status', 'in_progress'); curId = firstUnanswered(); paint(); }, 'plus-btn primary ob-primary'),
        btn(c.later, function () { Prof.patch({ 'onboarding.status': 'later' }); try { ctx.P.onboarded = true; ctx.store(); } catch (e) {} goHome(); }, 'plus-btn ob-secondary')),
      // switched phones? bring everything back instead of filling it in again
      window.TCVault ? h('p', { class: 'ob-small ob-restore' }, btn('כבר השתמשת באפליקציה בטלפון אחר? שחזור מגיבוי ‹', function () { try { if (ctx.showPage) ctx.showPage('restore'); } catch (e) {} }, 'plus-link')) : null);
  }

  // ---------- a question screen ----------
  function questionScreen(id) {
    var p = profile(), q = qById(id);
    draft = loadDraft(id, p);
    var ct = Logic.counterText(p, id);
    try { document.title = 'שאלה ' + ct.n + ' מתוך ' + ct.m + ': ' + q.short + ' · מומנטום'; } catch (e) {}

    var frac = ct.m ? Math.max(0.06, Math.min(1, ct.n / ct.m)) : 0;
    var bar = h('div', { class: 'ob-bar' },
      h('button', { type: 'button', class: 'ob-nav ob-back', 'aria-label': Copy.buttons.back, onclick: back }, icon('back')),
      h('span', { class: 'ob-count', 'aria-live': 'polite' }, 'שאלה ' + ct.n + ' מתוך ' + ct.m),
      h('button', { type: 'button', class: 'ob-nav ob-skip', onclick: skip }, Copy.buttons.skip),
      h('button', { type: 'button', class: 'ob-x', 'aria-label': Copy.buttons.stop, onclick: stop }, '✕'),
      h('div', { class: 'ob-progress', 'aria-hidden': 'true' }, obBar(frac)));

    var body = h('div', { class: 'ob-body' });
    buildQuestion(q, body);

    var isLast = !!q.last;
    var nextBtn = btn(isLast ? Copy.buttons.finish : Copy.buttons.next, function () { next(id); }, 'plus-btn primary ob-primary');
    var foot = h('div', { class: 'ob-foot' }, nextBtn);

    return h('div', { class: 'ob-screen' }, bar, body, foot);
  }

  function qById(id) { return Copy.questions.filter(function (x) { return x.id === id; })[0]; }

  // draft holds the working values for the screen; seeded from the profile
  function loadDraft(id, p) {
    var d = {};
    switch (id) {
      case 'q1': d.name = p.me.name; d.address = p.me.address; break;
      case 'q2':
        d.enlist = p.service.enlistDate; d.discharge = p.service.dischargeDate;
        d.notYet = p.service.status === 'serving' || p.service.status === 'national_serving' || p.service.status === 'keva_serving';
        d.stage = p.service.status === 'keva_serving' ? 'keva' : p.service.status === 'national_serving' ? 'national' : p.service.status === 'serving' ? 'compulsory' : '';
        d.keva = p.service.continuedKeva; d.expectedDischarge = p.service.expectedDischarge;
        d.dischargeEnd = p.service.dischargeDate; d.kevaExit = p.service.kevaExitDate;
        d.monthsConfirmed = p.service.monthsConfirmed; d.monthsCorrected = p.service.monthsConfirmed ? p.service.monthsServed : null;
        d._today = todayISO(); break;
      case 'q3': d.type = p.service.type; break;
      case 'q4': d.certificate = p.service.certificate; break;
      case 'q5': d.status = p.reserve.status; d.days = p.reserve.daysSinceOct23; break;
      case 'q6': d.status = (p.now.status || []).slice(); break;
      case 'q7': d.bagrut = p.education.bagrut; d.psychometric = p.education.psychometric; d.prior = p.education.prior; break;
      case 'q8': d.locality = p.home.locality; d.region = p.home.region; d.livesElsewhere = p.home.livesElsewhere; d.actual = p.home.actualLocality; break;
      case 'q9': d.type = p.living.type; break;
      case 'q10': d.sel = selectedGroups(p); break;
      case 'q11': d.selected = (p.needs.selected || []).slice(); break;
      case 'q12': d.selected = (p.goals.selected || []).slice(); d.fields = (p.goals.fields || []).slice(); d.text = p.goals.text; d.first = p.goals.first; d.studyStage = p.goals.studyStage; break;
    }
    return d;
  }
  function selectedGroups(p) { var out = []; ['lone', 'oleh', 'tashmash', 'minority', 'ethiopian', 'haredi', 'wounded', 'orphan', 'none', 'undisclosed'].forEach(function (k) { if (p.groups[k]) out.push(k); }); return out; }

  // ---------- build each question kind ----------
  function buildQuestion(q, body) {
    body.append(h('h1', { class: 'ob-title', tabindex: '-1' }, title(q)));
    // why we ask — every question says it in one plain sentence
    if (q.why) body.append(h('p', { class: 'ob-why' }, q.why));
    if (q.sub) body.append(h('p', { class: 'ob-sub' }, q.sub));
    var k = q.kind;
    if (k === 'name') return buildName(q, body);
    if (k === 'dates') return buildDates(q, body);
    if (k === 'single') return buildSingle(q, body);
    if (k === 'multi') return buildMulti(q, body);
    if (k === 'chips-rows') return buildChipRows(q, body);
    if (k === 'locality') return buildLocality(q, body);
    if (k === 'goals') return buildGoals(q, body);
  }
  function title(q) {
    var p = profile();
    if (q.id === 'q3' && (p.service.status === 'serving' || p.service.status === 'national_serving' || p.service.status === 'keva_serving')) return q.titleServing || q.title;
    if (q.id === 'q4' && p.service.status === 'serving') return q.titleExpected || q.title;
    return q.title;
  }

  function buildName(q, body) {
    var input = h('input', { type: 'text', class: 'ob-input', value: draft.name || '', maxlength: '30', autocomplete: 'given-name', lang: 'he', 'aria-label': q.nameLabel, placeholder: q.nameLabel });
    input.addEventListener('input', function () { draft.name = input.value; });
    body.append(h('label', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.nameLabel), input));
    body.append(radioGroup(q.legend, q.options, draft.address, function (v) { draft.address = v; }));
  }

  function buildSingle(q, body) {
    body.append(cardGroup(q.options, draft.type || draft.certificate || draft.status || '', function (v) {
      if (q.id === 'q3') { draft.type = v; renderMoney(body, q); }
      else if (q.id === 'q4') draft.certificate = v;
      else if (q.id === 'q9') draft.type = v;
    }, singleValue(q)));
    if (q.id === 'q3') renderMoney(body, q);
  }
  function singleValue(q) { return q.id === 'q3' ? 'type' : q.id === 'q4' ? 'certificate' : q.id === 'q9' ? 'type' : 'type'; }

  function renderMoney(body, q) {
    var old = body.querySelector('.ob-money');
    var p = profile(); var type = draft.type; if (!type) { if (old) old.remove(); return; }
    var months = p.service.monthsServed;
    if (months == null || !ctx.KB || !ctx.KB.estimate) { if (old) old.remove(); return; }
    var gender = (p.me.address === 'm' || p.me.address === 'f') ? p.me.address : (p.calc.genderForCalc || '');
    var e = ctx.KB.estimate(type, months, gender);
    var mode = Logic.mode(p) || 'post';
    var card = h('div', { class: 'ob-money', 'aria-live': 'polite' });
    if (e && e.grant != null) {
      var line = (Copy.money[mode] || Copy.money.post).replace('{X}', fmt(e.grant)).replace('{Y}', fmt(e.deposit));
      card.append(h('p', { class: 'ob-money-line' }, bidiNums(line)), h('p', { class: 'ob-money-small' }, Copy.money.small));
    } else if (p.service.earlyReason === 'medical') {
      card.append(h('p', { class: 'ob-money-line' }, Copy.money.medical));
    } else {
      card.append(h('p', { class: 'ob-money-line' }, Copy.money.none));
    }
    if (old && old.parentNode) old.replaceWith(card); else body.append(card);
  }

  function buildMulti(q, body) {
    var sel = q.id === 'q10' ? draft.sel : draft.selected; if (!sel) { sel = []; if (q.id === 'q10') draft.sel = sel; else draft.selected = sel; }
    var max = q.max || 99;
    var grp = h('div', { class: 'ob-chips', role: 'group' });
    var opts = (q.options || []).concat(q.closers || []);
    var closerVals = (q.closers || []).map(function (o) { return o[0]; });
    var exclusive = (q.exclusive || []).concat(closerVals);
    opts.forEach(function (o) {
      var b = chip(o[1], sel.indexOf(o[0]) >= 0, function () {
        var i = sel.indexOf(o[0]);
        if (i >= 0) sel.splice(i, 1);
        else {
          if (exclusive.indexOf(o[0]) >= 0) { sel.length = 0; }
          else { exclusive.forEach(function (x) { var j = sel.indexOf(x); if (j >= 0) sel.splice(j, 1); }); }
          if (sel.length >= max && closerVals.indexOf(o[0]) < 0) { errCode = 'V-MAX3'; showErr(body); return; }
          sel.push(o[0]);
        }
        errCode = ''; showErr(body); refreshChips(grp, opts, sel);
      });
      grp.append(b);
    });
    body.append(grp);
  }
  function refreshChips(grp, opts, sel) { Array.prototype.forEach.call(grp.children, function (b, i) { var on = sel.indexOf(opts[i][0]) >= 0; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); }); }

  function buildChipRows(q, body) {
    q.rows.forEach(function (row) {
      body.append(h('div', { class: 'ob-rowlabel' }, row.label));
      body.append(cardGroup(row.options, draft[row.key] || '', function (v) { draft[row.key] = v; }, row.key, true));
    });
  }

  function buildLocality(q, body) {
    // our own suggestion list (the browser's datalist arrow did nothing on Android) — offline, ~1,290 localities
    var input = h('input', { type: 'text', class: 'ob-input', value: draft.locality || '', maxlength: '40', lang: 'he', dir: 'auto', 'aria-label': q.title, placeholder: 'מתחילים להקליד, למשל: באר', autocomplete: 'off', role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': 'ob-loc-sug' });
    var sug = h('div', { class: 'ob-loc-sug', id: 'ob-loc-sug', role: 'listbox' });
    var regionUserPicked = !!draft.region, regionBox = h('div');
    var paintRegion = function () { regionBox.replaceChildren(radioGroup(q.regionLegend, q.regions, draft.region, function (v) { draft.region = v; regionUserPicked = true; }, 'ob-regions')); };
    var choose = function (txt) {
      draft.locality = txt; draft.localityMatch = matchLocality(txt);
      // a recognised town fills its region — unless the person already chose one themselves
      if (draft.localityMatch && draft.localityMatch.region && !regionUserPicked && draft.region !== draft.localityMatch.region) { draft.region = draft.localityMatch.region; paintRegion(); }
    };
    var paintSug = function () {
      var n = normLoc(input.value);
      if (n.length < 2 || (draft.localityMatch && normLoc(draft.localityMatch.name) === n)) { sug.replaceChildren(); input.setAttribute('aria-expanded', 'false'); return; }
      var list = window.TC_LOCALITIES || [], starts = [], has = [];
      for (var i = 0; i < list.length && starts.length < 8; i++) { var k = normLoc(list[i].name); if (k.indexOf(n) === 0) starts.push(list[i]); else if (has.length < 8 && k.indexOf(n) > 0) has.push(list[i]); }
      var top = starts.concat(has).slice(0, 8);
      sug.replaceChildren.apply(sug, top.length ? top.map(function (l) {
        return h('button', { type: 'button', class: 'ob-loc-opt', role: 'option', onclick: function () { input.value = l.name; choose(l.name); paintSug(); paintRegionNeed(); try { input.blur(); } catch (e) {} } }, l.name);
      }) : [h('p', { class: 'ob-small' }, 'לא מצאנו יישוב בשם הזה — אפשר להשאיר כמו שכתבת ולבחור אזור למטה.')]);
      var wasOpen = input.getAttribute('aria-expanded') === 'true';
      input.setAttribute('aria-expanded', top.length ? 'true' : 'false');
      if (top.length && !wasOpen) { try { var last = sug.lastElementChild; if (last && last.getBoundingClientRect().bottom > (window.visualViewport ? window.visualViewport.height : window.innerHeight)) last.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
    };
    var paintRegionNeed = function () {
      var m = draft.localityMatch, typed = normLoc(input.value).length >= 2;
      // a recognised place with a known region → no question; otherwise ask, worded for what actually happened
      var need = regionUserPicked || (typed && !(m && m.region));
      regionBox.hidden = !need;
      if (need && !regionBox.childNodes.length) paintRegion();
      var lg = regionBox.querySelector && regionBox.querySelector('legend');
      if (lg) lg.textContent = m ? 'באיזה אזור בארץ נמצא ' + m.name + '?' : 'לא מצאנו את היישוב ברשימה. באיזה אזור בארץ הוא?';
    };
    input.addEventListener('input', function () { browse.hidden = true; choose(input.value); paintSug(); paintRegionNeed(); });
    // "pick from the list": every locality, by first letter — for anyone who'd rather tap than type
    var browse = h('div', { class: 'ob-loc-browse', hidden: true });
    var letters = 'אבגדהוזחטיכלמנסעפצקרשת'.split('');
    var showLetter = function (L) {
      var all = (window.TC_LOCALITIES || []).filter(function (l) { return l.name.charAt(0) === L; }).sort(function (x, y) { return x.name.localeCompare(y.name, 'he'); });
      browse.replaceChildren(
        h('div', { class: 'ob-loc-letters', role: 'group', 'aria-label': 'אות ראשונה' }, letters.map(function (x) { return h('button', { type: 'button', class: 'ob-loc-letter' + (x === L ? ' is-on' : ''), 'aria-pressed': String(x === L), onclick: function () { showLetter(x); } }, x); })),
        h('p', { class: 'ob-small' }, all.length ? all.length + ' יישובים שמתחילים ב־' + L + ' — מקישים על שלך:' : 'אין יישובים שמתחילים ב־' + L + '.'),
        h('div', { class: 'ob-loc-all', role: 'listbox' }, all.map(function (l) { return h('button', { type: 'button', class: 'ob-loc-opt', role: 'option', onclick: function () { input.value = l.name; choose(l.name); browse.hidden = true; paintSug(); paintRegionNeed(); } }, l.name); })));
    };
    var browseBtn = h('button', { type: 'button', class: 'ob-loc-browse-btn', 'aria-expanded': 'false', onclick: function () {
      browse.hidden = !browse.hidden; browseBtn.setAttribute('aria-expanded', String(!browse.hidden));
      if (!browse.hidden) { sug.replaceChildren(); input.setAttribute('aria-expanded', 'false'); }
      if (!browse.hidden && !browse.childNodes.length) showLetter(normLoc(input.value).charAt(0) && letters.indexOf(normLoc(input.value).charAt(0)) >= 0 ? normLoc(input.value).charAt(0) : 'א');
    } }, 'לא בא לך להקליד? בחירה מהרשימה ▾');
    body.append(h('div', { class: 'ob-field' }, input, sug), browseBtn, browse);
    var elsewhere = chip(q.elsewhereChip, !!draft.livesElsewhere, function () { draft.livesElsewhere = !draft.livesElsewhere; elsewhere.setAttribute('aria-pressed', String(draft.livesElsewhere)); elsewhere.classList.toggle('on', draft.livesElsewhere); });
    body.append(h('div', { class: 'ob-chips' }, elsewhere));
    paintRegion(); body.append(regionBox); paintRegionNeed();
  }
  function matchLocality(txt) {
    var list = window.TC_LOCALITIES || [];
    var n = normLoc(txt);
    for (var i = 0; i < list.length; i++) { if (normLoc(list[i].name) === n) return list[i]; }
    return null;
  }
  function normLoc(s) { return String(s || '').replace(/["'׳״ְ-ׇ]/g, '').replace(/קרית/g, 'קריית').replace(/[-־–]/g, ' ').replace(/\s+/g, ' ').trim(); }

  function buildGoals(q, body) {
    var sel = draft.selected || (draft.selected = []);
    var grp = h('div', { class: 'ob-cards', role: 'group' });
    q.options.forEach(function (o) {
      grp.append(bigCard(o[1], sel.indexOf(o[0]) >= 0, function () { var i = sel.indexOf(o[0]); if (i >= 0) sel.splice(i, 1); else sel.push(o[0]); refreshCardGrp(grp, q.options, sel); renderGoalExtras(q, body); }));
    });
    body.append(grp);
    renderGoalExtras(q, body);
  }
  function renderGoalExtras(q, body) {
    var old = body.querySelector('.ob-goal-extras');
    var wrap = h('div', { class: 'ob-goal-extras' });
    var sel = draft.selected || [];
    if (sel.indexOf('study') >= 0) {
      var ti = h('input', { type: 'text', class: 'ob-input', maxlength: '40', value: draft.studyField || '', dir: 'auto', placeholder: q.textLabel, 'aria-label': 'מה ללמוד' });
      ti.addEventListener('input', function () { draft.studyField = ti.value; });
      wrap.append(h('div', { class: 'ob-field' }, ti));
    }
    if (sel.length >= 2) {
      wrap.append(h('div', { class: 'ob-rowlabel' }, q.firstLegend));
      wrap.append(cardGroup(sel.map(function (v) { return [v, labelOf(q.options, v)]; }), draft.first || '', function (v) { draft.first = v; }, 'first', true));
    }
    var free = h('textarea', { class: 'ob-textarea', maxlength: '300', placeholder: q.textPlaceholder, 'aria-label': q.textLabel });
    free.value = draft.text || '';
    free.addEventListener('input', function () { draft.text = free.value; });
    wrap.append(h('label', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.textLabel), free));
    if (old) old.replaceWith(wrap); else body.append(wrap);
    // no scrollIntoView here: tapping a goal used to throw the screen down to this box
  }
  function labelOf(opts, v) { for (var i = 0; i < opts.length; i++) if (opts[i][0] === v) return opts[i][1]; return v; }

  // ---------- q2 dates (with the key branches) ----------
  function buildDates(q, body) {
    var wrap = h('div', { class: 'ob-dates' });
    var enlist = dateField(q.enlist, draft.enlist, function (v) { draft.enlist = v; branchRefresh(q, body); });
    wrap.append(enlist);
    body.append(wrap);
    // "not discharged yet" sits ABOVE the discharge date: ticking it only changes what's below it (it used to hide
    // the field above it, so the whole question shifted up under the finger)
    var chipRow = h('div', { class: 'ob-chips' });
    var notYet = chip(q.chips[0][1], !!draft.notYet, function () { draft.notYet = !draft.notYet; if (draft.notYet) draft.keva = false; branchRefresh(q, body); });
    chipRow.append(notYet);
    body.append(chipRow);
    var discWrap = h('div', { class: 'ob-discharge' });
    fillDischarge(q, body, discWrap);
    body.append(discWrap);
    branchArea(q, body);
  }
  function fillDischarge(q, body, disc) {
    disc.replaceChildren();
    if (draft.notYet) return;
    disc.append(dateField(q.discharge, draft.discharge, function (v) { draft.discharge = v; branchRefresh(q, body); }));
    disc.append(h('div', { class: 'ob-chips' }, chip(q.chips[1][1], !!draft.keva, function () { draft.keva = !draft.keva; branchRefresh(q, body); })));
  }
  function branchRefresh(q, body) { var disc = body.querySelector('.ob-discharge'); if (disc) fillDischarge(q, body, disc); branchArea(q, body); }
  function branchArea(q, body) {
    var old = body.querySelector('.ob-branches');
    var area = h('div', { class: 'ob-branches' });
    var p = profile(); p._today = draft._today;
    var branches = Logic.visibleBranches('q2', draft, p);
    if (branches.indexOf('2.1') >= 0) {
      area.append(radioGroup(q.stageLegend, q.stages, stageVal(), function (v) { draft.stage = v; branchArea(q, body); }));
      if (branches.indexOf('2.1a') >= 0) area.append(h('div', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.expectedLabel), monthInput(draft.expectedDischarge, function (v) { draft.expectedDischarge = v; })));
      if (branches.indexOf('2.1b') >= 0) { area.append(h('div', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.kevaEndLabel), monthInput(draft.dischargeEnd, function (v) { draft.dischargeEnd = v; }))); area.append(h('div', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.kevaExitLabel), monthInput(draft.kevaExit, function (v) { draft.kevaExit = v; }))); }
    }
    if (branches.indexOf('2.2') >= 0) { area.append(h('div', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.kevaEndLabel), monthInput(draft.dischargeEnd, function (v) { draft.dischargeEnd = v; }))); area.append(h('div', { class: 'ob-field' }, h('span', { class: 'ob-label' }, 'מתי השתחררת מהקבע?'), monthInput(draft.kevaExit, function (v) { draft.kevaExit = v; }))); }
    if (branches.indexOf('2.3') >= 0) {
      var N = Logic.monthsServed(draft);
      var tmpl = draft.notYet ? q.monthsConfirmPre : (draft.keva || draft.stage === 'keva') ? q.monthsConfirmKeva : q.monthsConfirm;
      var row = h('div', { class: 'ob-confirm' }, h('p', {}, tmpl.replace('{N}', String(N))),
        h('div', { class: 'ob-chips' },
          chip(Copy.buttons.yes, draft.monthsConfirmed !== true, function () { draft.monthsConfirmed = false; draft.monthsCorrected = null; branchArea(q, body); }),
          chip(q.monthsFix, draft.monthsConfirmed === true, function () { draft.monthsConfirmed = true; draft.monthsCorrected = N; branchArea(q, body); })));
      area.append(row);
      if (draft.monthsConfirmed === true) {
        var num = h('input', { type: 'number', inputmode: 'numeric', class: 'ob-input ob-num', min: '1', max: '60', value: String(draft.monthsCorrected != null ? draft.monthsCorrected : N) });
        num.addEventListener('input', function () { draft.monthsCorrected = num.value === '' ? null : Number(num.value); });
        area.append(h('label', { class: 'ob-field' }, h('span', { class: 'ob-label' }, q.monthsExact), num));
      }
    }
    if (old && old.parentNode) old.replaceWith(area); else body.append(area);
    showErr(body);
  }
  function stageVal() { return draft.stage || ''; }

  // ---------- shared controls ----------
  function radioGroup(legend, options, value, onpick, cls) {
    var fs = h('fieldset', { class: 'ob-fieldset ' + (cls || '') }, h('legend', { class: 'ob-legend' }, legend));
    var grp = h('div', { class: 'ob-radios', role: 'radiogroup' });
    options.forEach(function (o) {
      var b = h('button', { type: 'button', class: 'ob-radio' + (value === o[0] ? ' on' : ''), role: 'radio', 'aria-checked': String(value === o[0]), onclick: function () { value = o[0]; onpick(o[0]); Array.prototype.forEach.call(grp.children, function (x, i) { var on = options[i][0] === o[0]; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }); } }, h('span', { class: 'ob-check', 'aria-hidden': 'true' }), h('span', {}, o[1]));
      grp.append(b);
    });
    fs.append(grp); return fs;
  }
  function cardGroup(options, value, onpick, key, small) {
    var grp = h('div', { class: 'ob-cards' + (small ? ' ob-cards-sm' : ''), role: 'radiogroup' });
    options.forEach(function (o) {
      grp.append(bigCard(o[1], value === o[0], function () { value = o[0]; onpick(o[0]); refreshCardGrp(grp, options, [o[0]], true); }, true));
    });
    return grp;
  }
  function refreshCardGrp(grp, options, sel, single) { Array.prototype.forEach.call(grp.children, function (b, i) { var on = sel.indexOf(options[i][0]) >= 0; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); }
  function bigCard(label, on, onclick, radio) { return h('button', { type: 'button', class: 'ob-card' + (on ? ' on' : ''), role: radio ? 'radio' : 'checkbox', 'aria-checked': String(on), 'aria-pressed': String(on), onclick: onclick }, h('span', { class: 'ob-check', 'aria-hidden': 'true' }), h('span', { class: 'ob-card-t' }, label)); }
  function chip(label, on, onclick) { return h('button', { type: 'button', class: 'ob-chip' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: onclick }, label); }
  function dateField(label, value, onchange) { var i = h('input', { type: value && value.length === 7 ? 'month' : 'date', class: 'ob-input ob-date', dir: 'ltr', value: value || '' }); i.addEventListener('change', function () { onchange(i.value); }); return h('label', { class: 'ob-field' }, h('span', { class: 'ob-label' }, label), i); }
  function monthInput(value, onchange) { var i = h('input', { type: 'month', class: 'ob-input ob-date', dir: 'ltr', value: value || '' }); i.addEventListener('change', function () { onchange(i.value); }); return i; }

  function showErr(bodyEl) {
    if (!bodyEl) return;
    var target = bodyEl.querySelector && bodyEl.querySelector('.ob-body') ? bodyEl.querySelector('.ob-body') : bodyEl; // accept .ob-body or .ob-screen
    var old = target.querySelector && target.querySelector('.ob-err'); if (old) old.remove();
    if (!errCode) return;
    target.append(h('p', { class: 'ob-err', role: 'alert' }, Copy.errors[errCode] || ''));
  }

  // ---------- navigation ----------
  function next(id) {
    var p = profile(); p._today = draft._today || todayISO();
    var err = Logic.validate(id, draft, p);
    if (err) { errCode = err; var body = container.querySelector('.ob-screen'); if (body) showErr(body); return; }
    commit(id);
    advance(id);
  }
  function skip() { var id = curId; try { var sk = profile().onboarding.skipped || []; if (sk.indexOf(id) < 0) { sk.push(id); Prof.set('onboarding.skipped', sk); } } catch (e) {} advance(id); }
  function back() {
    var p = profile(), vis = Logic.visibleQuestions(p), i = vis.indexOf(curId);
    commitSilent(curId);
    if (i <= 0) { curId = '__intro__'; paint(); return; }
    curId = vis[i - 1]; paint();
  }
  function advance(id) {
    var p = profile(), vis = Logic.visibleQuestions(p), i = vis.indexOf(id);
    if (qById(id).last || i >= vis.length - 1) return finish();
    curId = vis[i + 1]; paint();
  }
  try { window.TCOnboardingLeft = function () { try { return leftCount(); } catch (e) { return null; } }; } catch (e) {}
  // the progress line grows from where it was on the previous question — it never restarts from zero
  var lastFrac = null;
  function obBar(frac) {
    var bar = h('i', { style: '--ob-p:' + (lastFrac != null ? lastFrac : frac).toFixed(3) });
    var to = frac; lastFrac = to;
    requestAnimationFrame(function () { requestAnimationFrame(function () { bar.style.setProperty('--ob-p', to.toFixed(3)); }); });
    return bar;
  }
  function closeOverlay(o) {
    var reduce = false; try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.getAttribute('data-motion') === 'reduce'; } catch (e) {}
    if (reduce) { o.remove(); return; }
    o.classList.add('is-closing'); setTimeout(function () { o.remove(); }, 150);
  }
  function leftCount() {
    var p = profile(), vis = Logic.visibleQuestions(p), sk = (p.onboarding && p.onboarding.skipped) || [];
    return vis.filter(function (id) { return !answered(id, p) && sk.indexOf(id) < 0; }).length;
  }
  function stop() {
    // keep what is on this screen (if it is valid) — an answer filled in right before ✕ is not lost
    try { var p0 = profile(); p0._today = draft._today || todayISO(); if (curId && curId !== '__details__' && !Logic.validate(curId, draft, p0)) commit(curId); } catch (e) {}
    // finished before, or nothing left to answer → just close; never "fill it in again"
    var st0 = profile().onboarding.status;
    if (st0 === 'done' || leftCount() === 0) {
      if (st0 !== 'done') Prof.patch({ 'onboarding.status': 'done', 'onboarding.completedAt': todayISO() });
      goHome(); refreshHome(); return;
    }
    var d = Copy.stop;
    var box = h('div', { class: 'ob-stop' }, h('p', {}, d.title),
      h('div', { class: 'ob-stop-btns' },
        btn(d.continue, function () { Prof.set('onboarding.status', 'in_progress'); overlay.remove(); goHome(); refreshHome(); }, 'plus-btn primary'),
        btn(d.back, function () { closeOverlay(overlay); }, 'plus-btn')));
    var overlay = h('div', { class: 'ob-overlay' }, box);
    container.append(overlay);
  }

  function finish() {
    commit('q12');
    Prof.patch({ 'onboarding.status': 'done', 'onboarding.completedAt': todayISO() });
    try { Prof.set('goals.setAt', todayISO()); } catch (e) {}
    try { sessionStorage.setItem('mp-signup-session', '1'); } catch (e) {}
    createJourneyRecords();
    try { if (ctx.toast) ctx.toast(profile().me.name ? Copy.done.savedName.replace('{name}', profile().me.name) : Copy.done.saved); } catch (e) {}
    refreshHome();
    // Arm the guided site tour so it runs once the user lands on Home — this is
    // the "explain the site" demo that should follow sign-up.
    try { if (window.MomentumPlus && window.MomentumPlus.armTour) window.MomentumPlus.armTour(true); } catch (e) {}
    // Continue straight from q12 into Personal Guidance: it reads the answers just
    // given (status + goals) and deepens them — no generic summary screen, a real
    // next step tailored to the person. Falls back to Home if guidance isn't available.
    var wentGuided = false;
    try { if (window.MomentumPlus && window.MomentumPlus.showPage) { window.MomentumPlus.showPage('guided'); wentGuided = true; } } catch (e) {}
    if (!wentGuided) goHome();
  }

  // ---------- commit draft → profile ----------
  function commitSilent(id) { try { commit(id); } catch (e) {} }
  function commit(id) {
    var patch = {};
    switch (id) {
      case 'q1': patch['me.name'] = (draft.name || '').trim(); patch['me.address'] = draft.address || ''; break;
      case 'q2': commitQ2(patch); break;
      case 'q3':
        patch['service.type'] = draft.type || '';
        if (Logic.NATIONAL.indexOf(draft.type) >= 0) { var serving = Logic.STILL_SERVING.indexOf(profile().service.status) >= 0; patch['service.status'] = serving ? 'national_serving' : 'national_done'; }
        break;
      case 'q4': patch['service.certificate'] = draft.certificate || ''; if (profile().service.status === 'serving') patch['service.certificateExpected'] = true; break;
      case 'q5': patch['reserve.status'] = draft.status || ''; patch['reserve.daysSinceOct23'] = draft.days || ''; break;
      case 'q6': patch['now.status'] = draft.status || []; patch['now.updatedAt'] = todayISO(); break;
      case 'q7': patch['education.bagrut'] = draft.bagrut || ''; patch['education.psychometric'] = draft.psychometric || ''; patch['education.prior'] = draft.prior || ''; break;
      case 'q8':
        patch['home.locality'] = (draft.locality || '').trim();
        patch['home.livesElsewhere'] = !!draft.livesElsewhere; patch['home.actualLocality'] = draft.actual || '';
        if (draft.localityMatch) { patch['home.localityCode'] = draft.localityMatch.code || ''; patch['home.priorityArea'] = draft.localityMatch.priority === true ? true : (draft.localityMatch.priority === false ? false : null); patch['home.region'] = draft.localityMatch.region || ''; }
        else if (draft.region) { patch['home.region'] = draft.region; patch['home.priorityArea'] = null; }
        break;
      case 'q9': patch['living.type'] = draft.type || ''; break;
      case 'q10': commitGroups(patch); break;
      case 'q11': patch['needs.selected'] = (draft.selected || []).slice(0, 3); patch['needs.updatedAt'] = todayISO(); break;
      case 'q12':
        patch['goals.selected'] = draft.selected || []; patch['goals.fields'] = (draft.fields || []).slice(0, 3);
        patch['goals.studyField'] = (draft.studyField || '').slice(0, 40); patch['goals.studyStage'] = draft.studyStage || '';
        patch['goals.text'] = (draft.text || '').slice(0, 300);
        if (draft.first && (draft.selected || []).indexOf(draft.first) >= 0) patch['goals.first'] = draft.first; else if ((draft.selected || []).length === 1) patch['goals.first'] = draft.selected[0];
        break;
    }
    patch['onboarding.step'] = id;
    Prof.patch(patch);
  }
  function commitQ2(patch) {
    patch['service.enlistDate'] = draft.enlist || '';
    patch['service.datePrecision'] = (draft.enlist && draft.enlist.length === 7) ? 'month' : 'day';
    if (draft.notYet) {
      patch['service.status'] = draft.stage === 'keva' ? 'keva_serving' : draft.stage === 'national' ? 'national_serving' : 'serving';
      if (draft.stage === 'keva') { patch['service.dischargeDate'] = draft.dischargeEnd || ''; patch['service.kevaExitDate'] = draft.kevaExit || ''; patch['service.kevaExitPlanned'] = true; }
      else { patch['service.expectedDischarge'] = draft.expectedDischarge || ''; patch['service.expectedPrecision'] = 'month'; patch['service.dischargeDate'] = ''; }
    } else {
      patch['service.status'] = 'discharged';
      patch['service.expectedDischarge'] = '';
      if (draft.keva) { patch['service.dischargeDate'] = draft.dischargeEnd || ''; patch['service.kevaExitDate'] = draft.kevaExit || ''; patch['service.kevaExitPlanned'] = false; patch['service.continuedKeva'] = true; }
      else { patch['service.dischargeDate'] = draft.discharge || ''; patch['service.continuedKeva'] = false; }
    }
    var N = Logic.monthsServed(draft);
    if (draft.monthsConfirmed === true && draft.monthsCorrected != null) { patch['service.monthsServed'] = draft.monthsCorrected; patch['service.monthsConfirmed'] = true; }
    else if (N != null) { patch['service.monthsServed'] = N; patch['service.monthsConfirmed'] = false; }
  }
  function commitGroups(patch) {
    var sel = draft.sel || [];
    ['lone', 'oleh', 'tashmash', 'minority', 'ethiopian', 'haredi', 'wounded', 'orphan', 'none', 'undisclosed'].forEach(function (k) { patch['groups.' + k] = sel.indexOf(k) >= 0; });
  }

  function createJourneyRecords() {
    try {
      var p = profile(); var sel = p.goals.selected || [];
      var raw = localStorage.getItem('momentum-soldier-journey-v1'); var J = raw ? JSON.parse(raw) : {};
      J.goals = J.goals || [];
      sel.forEach(function (g) { if (!J.goals.some(function (x) { return x.key === g; })) J.goals.push({ key: g, status: 'exploring', createdAt: todayISO() }); });
      localStorage.setItem('momentum-soldier-journey-v1', JSON.stringify(J));
    } catch (e) {}
  }

  // ---------- "my details" (status = done) ----------
  function detailsScreen() {
    var p = profile(), vis = Logic.visibleQuestions(p);
    var wrap = h('div', { class: 'ob-screen ob-details' }, h('h1', { class: 'ob-title', tabindex: '-1' }, 'הפרטים שלי'));
    vis.forEach(function (id) {
      var q = qById(id);
      wrap.append(h('div', { class: 'ob-detail-card' },
        h('div', { class: 'ob-detail-h' }, h('b', {}, q.short), btn('לשנות', function () { curId = id; paint(); }, 'plus-btn ob-edit')),
        h('p', { class: 'ob-detail-v' }, detailValue(id, p) || 'עוד לא ענית')));
    });
    wrap.append(h('div', { class: 'ob-details-foot' },
      btn('להתחיל את השאלון מחדש', function () { if (confirm('התשובות שלך יישארו מסומנות, ואפשר לשנות כל אחת. להמשיך?')) { curId = 'q1'; paint(); } }, 'plus-btn'),
      btn('מחיקת כל הפרטים', function () { if (confirm('למחוק את כל הפרטים מהטלפון? אי אפשר לבטל.')) { Prof.clearAll(); try { location.reload(); } catch (e) {} } }, 'plus-btn ob-danger')));
    return wrap;
  }
  function detailValue(id, p) {
    switch (id) {
      case 'q1': return p.me.name || '';
      case 'q2': return p.service.dischargeDate || p.service.expectedDischarge || '';
      case 'q3': return labelOf(qById('q3').options, p.service.type);
      case 'q4': return labelOf(qById('q4').options, p.service.certificate);
      case 'q5': return labelOf(qById('q5').options, p.reserve.status);
      case 'q6': return (p.now.status || []).map(function (v) { return labelOf(qById('q6').options, v); }).join(', ');
      case 'q9': return labelOf(qById('q9').options, p.living.type);
      case 'q10': { var k = selectedGroups(p).length; return k ? 'נבחרו ' + k + ' פריטים' : ''; }
      case 'q11': return (p.needs.selected || []).length ? 'נבחרו ' + p.needs.selected.length + ' פריטים' : '';
      case 'q12': return (p.goals.selected || []).map(function (v) { return labelOf(qById('q12').options, v); }).join(', ');
    }
    return '';
  }

  // ---------- utils ----------
  function todayISO() { try { return new Date().toISOString().slice(0, 10); } catch (e) { return ''; } }
  function fmt(n) { try { return Number(n).toLocaleString('he-IL'); } catch (e) { return String(n); } }
  function bidiNums(s) { return s; }

  function predischarge() { try { return window.TCPreDischargePage ? window.TCPreDischargePage(ctx) : h('div'); } catch (e) { return h('div'); } }
  return {
    pages: { onboarding: render, predischarge: predischarge },
    heads: { onboarding: { icon: 'compass', title: ['Getting started', 'הרשמה'] }, predischarge: { icon: 'calendar', title: ['Before discharge', 'לפני השחרור'] } }
  };
};
