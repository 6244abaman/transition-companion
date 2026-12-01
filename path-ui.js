/* path-ui.js — "המסלול שלי". Factory registered in companion-plus.
 * pick a goal → short WOOP questionnaire → the app PROPOSES a duration and a
 * target date (pace-adjustable) → a dated roadmap where every step is a button
 * that opens the real tool it needs (CV builder, deposit planner, strengths
 * questionnaire, budget…). Multiple goals run side by side. Device-only. */
(function () {
  'use strict';
  if (typeof window === 'undefined') return;

  window.MomentumPath = function (ctx) {
    var h = ctx.h, btn = ctx.btn, icon = ctx.icon, illu = ctx.illu, toast = ctx.toast, showPage = ctx.showPage;
    var L = window.TCPathLogic, Copy = window.TCPathCopy, Store = window.TCPath;
    var U = (Copy && Copy.ui) || {};

    var root = null, view = 'home', openId = null, draft = null, picked = [], pickFootRef = null;
    var money = ctx.money || function (n) { return '~' + Math.round(n).toLocaleString('he-IL') + ' ₪'; };

    function todayISO() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    function fmtMonth(iso) { try { return new Date(iso + 'T12:00:00').toLocaleDateString('he-IL', { month: 'long', year: 'numeric' }); } catch (e) { return iso; } }
    function fmtDay(iso) { try { return new Date(iso + 'T12:00:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return iso; } }
    function timeLabel(weeks) {
      var m = Math.max(1, Math.round(weeks / 4.345));
      if (weeks < 4) return U.aboutTime + ' ' + Math.max(1, Math.round(weeks)) + ' ' + U.weeks;
      return U.aboutTime + ' ' + m + ' ' + (m === 1 ? U.month : U.months);
    }
    function typeMeta(t) { return L.typeMeta(t, Copy); }
    function profile() { try { return window.TCProfile ? window.TCProfile.get() : null; } catch (e) { return null; } }
    function firstName() { var n = ''; try { var p = profile(); n = (p && p.me && p.me.name) || (ctx.P && ctx.P.name) || ''; } catch (e) {} return String(n || '').trim().split(/\s+/)[0] || ''; }
    function greet(txt) { var n = firstName(); return n ? n + ', ' + txt : txt; }
    // goals the soldier already picked at sign-up, mapped to path types
    function recommendedTypes() {
      var out = [], map = Copy.onboardingGoalMap || {};
      try {
        var p = profile(), sel = (p && p.goals && p.goals.selected) || [];
        sel.forEach(function (g) { var t = map[g]; if (t && out.indexOf(t) < 0) out.push(t); });
      } catch (e) {}
      return out;
    }
    function prefillAnswers(type) {
      var a = {}, p = profile();
      if (type === 'degree' && p && p.education) { a.bagrut = p.education.bagrut ? 'yes' : ''; a.psychometric = p.education.psychometric ? 'yes' : ''; }
      return a;
    }
    function openTool(go) { if (!go) return; try { showPage(go); } catch (e) {} }
    function isOverdue(m) { return !m.done && m.date && m.date < todayISO(); }
    // adaptive re-planning: if the user fell behind, slide the remaining steps so
    // the next one starts today, keeping what's already done.
    function catchUp(p) {
      var ms = p.milestones || [], first = null;
      for (var i = 0; i < ms.length; i++) { if (!ms[i].done) { first = ms[i]; break; } }
      if (!first || first.date >= todayISO()) return false;
      var shift = L.weeksBetween(first.date, todayISO());
      var next = ms.map(function (m) { return m.done ? m : Object.assign({}, m, { date: L.addWeeks(m.date, shift) }); });
      Store.update(p.id, { milestones: next, targetDate: next[next.length - 1].date });
      if (toast) toast('עדכנתי את התאריכים ✓');
      return true;
    }

    // ---------- calendar ----------
    function icsFor(items) {
      var ymd = function (d) { return d.getUTCFullYear() + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0'); };
      var esc = function (s) { return String(s).replace(/[\\,;]/g, function (m) { return '\\' + m; }).replace(/\n/g, '\\n'); };
      var stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
      var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Momentum Path//HE', 'CALSCALE:GREGORIAN'];
      items.forEach(function (m, i) {
        var d = new Date(m.date + 'T12:00:00Z'), end = new Date(d.getTime()); end.setUTCDate(end.getUTCDate() + 1);
        lines.push('BEGIN:VEVENT', 'UID:mpath-' + ymd(d) + '-' + i + '-' + (m.key || '') + '@companion', 'DTSTAMP:' + stamp,
          'DTSTART;VALUE=DATE:' + ymd(d), 'DTEND;VALUE=DATE:' + ymd(end), 'SUMMARY:' + esc(m.title),
          'DESCRIPTION:' + esc((m.detail || '') + (m.url ? '\n' + m.url : '')),
          'BEGIN:VALARM', 'TRIGGER:-P7D', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(m.title), 'END:VALARM', 'END:VEVENT');
      });
      lines.push('END:VCALENDAR');
      return lines.join('\r\n');
    }
    function downloadICS(name, items) {
      try {
        var blob = new Blob([icsFor(items)], { type: 'text/calendar' });
        var a = h('a', { href: URL.createObjectURL(blob), download: name });
        document.body.append(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
        if (toast) toast('נוסף ליומן ✓');
      } catch (e) { if (toast) toast('לא ניתן לייצא יומן בדפדפן הזה.'); }
    }

    // ---------- paint ----------
    function render() {
      root = h('div', { class: 'pa-root', dir: 'rtl', lang: 'he' });
      view = 'home'; openId = null; draft = null; picked = [];
      paint();
      return root;
    }
    function paint() {
      if (!root) return;
      root.replaceChildren();
      if (view === 'pick') root.append(pickScreen());
      else if (view === 'multi') root.append(multiScreen());
      else if (view === 'quiz') root.append(quizScreen());
      else if (view === 'suggest') root.append(suggestScreen());
      else if (view === 'road') root.append(roadScreen(openId));
      else if (view === 'combined') root.append(combinedScreen());
      else root.append(homeScreen());
      try { var t = root.querySelector('.pa-title'); if (t && t.focus) t.focus({ preventScroll: true }); } catch (e) {}
      try { root.scrollTop = 0; } catch (e) {}
    }
    function topbar(title, onBack) {
      return h('div', { class: 'pa-bar' },
        onBack ? h('button', { type: 'button', class: 'pa-nav', 'aria-label': U.back, onclick: onBack }, icon('back')) : h('span', {}),
        h('span', { class: 'pa-bar-t' }, title), h('span', {}));
    }

    // ---------- marks ----------
    function routeMark() {
      var w = h('div', { class: 'pa-mark', 'aria-hidden': 'true' });
      w.innerHTML = '<svg viewBox="0 0 132 96" fill="none" xmlns="http://www.w3.org/2000/svg">' +
        '<defs><linearGradient id="paFlag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC36B"/><stop offset="1" stop-color="#FF7A4D"/></linearGradient>' +
        '<radialGradient id="paGlow"><stop offset="0" stop-color="#FFC36B" stop-opacity=".45"/><stop offset="1" stop-color="#FFC36B" stop-opacity="0"/></radialGradient></defs>' +
        '<circle class="pa-m-glow" cx="104" cy="26" r="26" fill="url(#paGlow)"/>' +
        '<path class="pa-m-route" d="M14 86 C 34 70 18 52 44 46 C 70 40 56 24 96 22" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="3 9"/>' +
        '<circle class="pa-m-dot" cx="14" cy="86" r="5" fill="currentColor"/>' +
        '<g class="pa-m-flag"><path d="M100 22 V6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M100 7 L120 12 L100 18 Z" fill="url(#paFlag)"/></g></svg>';
      return w;
    }
    function ring(pct) {
      var w = h('div', { class: 'pa-ring', role: 'img', 'aria-label': pct + '%' });
      var r = 26, c = 2 * Math.PI * r, off = c * (1 - pct / 100);
      w.innerHTML = '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="' + r + '" class="pa-ring-bg"/>' +
        '<circle cx="32" cy="32" r="' + r + '" class="pa-ring-fg" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg><b>' + pct + '%</b>';
      return w;
    }

    // smooth path through points (Catmull-Rom → cubic bezier)
    function smoothPath(pts) {
      if (!pts || pts.length < 2) return pts && pts.length ? 'M' + pts[0].x + ' ' + pts[0].y : '';
      var d = 'M' + pts[0].x + ' ' + pts[0].y;
      for (var i = 0; i < pts.length - 1; i++) {
        var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        var c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
        var c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
        d += 'C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
      }
      return d;
    }

    // the "מסלול החיים" made visual: an illustrated climbing trail from today
    // (bottom-right, RTL start) to the goal summit (top), your position marked.
    function trailMap(p) {
      var ms = (p && p.milestones) || [], n = ms.length;
      if (n < 2) return null;
      var nextIdx = -1; for (var k = 0; k < n; k++) { if (!ms[k].done) { nextIdx = k; break; } }
      var allDone = nextIdx < 0; if (allDone) nextIdx = n - 1;
      var W = 320, mx = 36, yT = 42, yB = 150, pts = [];
      for (var i = 0; i < n; i++) {
        var f = i / (n - 1);
        var x = (W - mx) - f * (W - 2 * mx);
        var y = yB - f * (yB - yT) + 9 * Math.sin(f * Math.PI * 2.4);
        pts.push({ x: +x.toFixed(1), y: +y.toFixed(1) });
      }
      var base = smoothPath(pts);
      var prog = smoothPath(pts.slice(0, allDone ? n : nextIdx + 1));
      var g = pts[n - 1], dots = '';
      for (var j = 0; j < n; j++) {
        var P = pts[j], cls = ms[j].done ? 't-done' : (j === nextIdx && !allDone ? 't-next' : 't-future');
        if (j === n - 1) {
          dots += '<circle class="t-sun" cx="' + g.x + '" cy="' + (g.y - 14) + '" r="24"/>' +
            '<path class="t-pole" d="M' + g.x + ' ' + (g.y - 8) + ' V' + (g.y - 27) + '"/>' +
            '<path class="t-flag" d="M' + g.x + ' ' + (g.y - 27) + ' l15 4.5 -15 5 z"/>' +
            '<circle class="t-dot ' + cls + ' t-goal" cx="' + g.x + '" cy="' + g.y + '" r="9"/>';
        } else {
          if (j === nextIdx && !allDone) dots += '<circle class="t-pulse" cx="' + P.x + '" cy="' + P.y + '" r="8"/>';
          dots += '<circle class="t-dot ' + cls + '" cx="' + P.x + '" cy="' + P.y + '" r="' + (j === nextIdx && !allDone ? 8 : 6.5) + '" style="--d:' + j + '"/>';
          if (ms[j].done) dots += '<text class="t-check" x="' + P.x + '" y="' + (P.y + 3.6) + '">✓</text>';
        }
      }
      var cur = pts[nextIdx];
      var here = !allDone ? '<g class="t-here" transform="translate(' + cur.x + ' ' + (cur.y - 19) + ')"><rect x="-26" y="-13" width="52" height="17" rx="8.5"/><text x="0" y="-0.5">אתה כאן</text></g>' : '';
      var start = '<text class="t-start" x="' + pts[0].x + '" y="' + (pts[0].y + 20) + '">התחלה</text>';
      var wrap = h('div', { class: 'pa-trail', 'aria-hidden': 'true' });
      wrap.innerHTML = '<svg viewBox="0 0 320 182" xmlns="http://www.w3.org/2000/svg">' +
        '<path class="t-base" d="' + base + '" pathLength="1"/>' +
        '<path class="t-prog" d="' + prog + '" pathLength="1"/>' +
        dots + start + here + '</svg>';
      return wrap;
    }

    // ---------- home ----------
    function homeScreen() {
      var paths = Store.list();
      if (!paths.length) {
        return h('div', { class: 'pa-screen pa-empty' },
          routeMark(),
          h('h1', { class: 'pa-title', tabindex: '-1' }, greet(U.emptyTitle)),
          h('p', { class: 'pa-lead' }, U.emptyLead),
          h('p', { class: 'pa-small' }, U.manyNote + ' ' + U.savedLocal),
          h('div', { class: 'pa-cta' }, btn(U.emptyCta, startPick, 'plus-btn primary pa-primary')),
          moneyCard());
      }
      var wrap = h('div', { class: 'pa-screen' },
        h('div', { class: 'pa-home-head' }, h('h1', { class: 'pa-title', tabindex: '-1' }, U.navTitle),
          btn('+ ' + U.addCta, startPick, 'plus-btn pa-add')));
      // momentum across all goals
      var tot = 0, dn = 0; paths.forEach(function (p) { var pr = L.progress(p); tot += pr.total; dn += pr.done; });
      if (tot) wrap.append(h('p', { class: 'pa-momentum' + (dn >= tot ? ' is-all' : '') }, dn >= tot ? U.momentumDone : U.momentum.replace('{d}', dn).replace('{t}', tot)));
      // the single most urgent next step across every goal
      var urgent = null;
      paths.forEach(function (p) { var n = L.nextMilestone(p); if (n && (!urgent || n.date < urgent.m.date)) urgent = { p: p, m: n }; });
      if (urgent) wrap.append(nextActionCard(urgent.p, urgent.m, U.overviewNext));
      if (paths.length >= 2) wrap.append(h('button', { type: 'button', class: 'pa-combined-cta', onclick: function () { view = 'combined'; paint(); } },
        h('span', { class: 'pa-combined-ico' }, illu ? illu('map', 24) : '🧭'),
        h('span', {}, h('b', {}, U.combinedCta), h('small', {}, 'רצף חכם אחד לכל המטרות')), h('span', { class: 'pa-combined-arr' }, '‹')));
      paths.forEach(function (p) { wrap.append(pathCard(p)); });
      wrap.append(moneyCard());
      return wrap;
    }
    function moneyCard() {
      return h('button', { type: 'button', class: 'pa-combined-cta pa-money-card', onclick: function () { openTool('moneysplit'); } },
        h('span', { class: 'pa-combined-ico' }, illu ? illu('wallet', 24) : '₪'),
        h('span', {}, h('b', {}, Copy.money.navTitle), h('small', {}, 'מענק ופיקדון — איך לחלק נכון')),
        h('span', { class: 'pa-combined-arr' }, '‹'));
    }
    function nextActionCard(p, m, label) {
      var meta = typeMeta(p.type) || {};
      return h('div', { class: 'pa-hero domain-' + (m.domain || 'life') },
        h('span', { class: 'pa-hero-eyebrow' }, label),
        h('b', { class: 'pa-hero-t' }, m.title),
        h('span', { class: 'pa-hero-meta' }, (meta.label || '') + ' · ' + fmtDay(m.date)),
        h('div', { class: 'pa-hero-row' },
          m.go ? btn((m.actionLabel || U.openTool), function () { openTool(m.go); }, 'plus-btn primary pa-hero-go') : btn(U.openNext, function () { openId = p.id; view = 'road'; paint(); }, 'plus-btn primary pa-hero-go'),
          btn(U.openNext, function () { openId = p.id; view = 'road'; paint(); }, 'plus-btn pa-hero-open')));
    }
    function pathCard(p) {
      var meta = typeMeta(p.type) || {}, pr = L.progress(p), next = L.nextMilestone(p);
      return h('button', { type: 'button', class: 'pa-card', onclick: function () { openId = p.id; view = 'road'; paint(); } },
        h('span', { class: 'pa-card-ill domain-' + (meta.category || 'life') }, illu ? illu(meta.icon, 28) : null),
        h('span', { class: 'pa-card-body' },
          h('b', { class: 'pa-card-t' }, meta.label || p.type),
          next ? h('small', { class: 'pa-card-next' }, next.title + ' · ' + fmtMonth(next.date)) : h('small', { class: 'pa-card-next' }, U.allDone),
          h('span', { class: 'pa-bar-track' }, h('i', { style: 'transform:scaleX(' + (pr.pct / 100).toFixed(3) + ')' }))),
        ring(pr.pct));
    }

    // ---------- pick (multi-select) ----------
    function startPick() {
      view = 'pick'; draft = null;
      // pre-select the goals they picked at sign-up that they haven't started yet
      var started = Store.list().map(function (p) { return p.type; });
      picked = recommendedTypes().filter(function (t) { return started.indexOf(t) < 0; });
      paint();
    }
    function pickScreen() {
      var rec = recommendedTypes();
      var grid = h('div', { class: 'pa-types' });
      (Copy.types || []).forEach(function (t) {
        var sel = picked.indexOf(t.id) >= 0, isRec = rec.indexOf(t.id) >= 0;
        var b = h('button', { type: 'button', class: 'pa-type domain-' + t.category + (sel ? ' on' : '') + (isRec ? ' is-rec' : ''), 'aria-pressed': String(sel), onclick: function () {
          var i = picked.indexOf(t.id); if (i >= 0) picked.splice(i, 1); else picked.push(t.id);
          b.classList.toggle('on'); b.setAttribute('aria-pressed', String(picked.indexOf(t.id) >= 0)); updatePickFoot();
        } }, h('span', { class: 'pa-type-check' }), isRec ? h('span', { class: 'pa-type-rec' }, U.recommended) : null,
          h('span', { class: 'pa-type-ill' }, illu ? illu(t.icon, 32) : null), h('b', {}, t.label), h('small', {}, t.desc));
        grid.append(b);
      });
      pickFootRef = h('div', { class: 'pa-foot', hidden: picked.length === 0 }, btn(U.pickContinue + ' (' + picked.length + ')', continuePick, 'plus-btn primary pa-primary'));
      var body = h('div', { class: 'pa-body' }, h('h1', { class: 'pa-title', tabindex: '-1' }, greet(U.pickTitle)), h('p', { class: 'pa-sub' }, U.pickLead));
      if (picked.length && rec.length) body.append(h('p', { class: 'pa-signup-note' }, '✓ ' + U.fromSignup));
      body.append(grid);
      return h('div', { class: 'pa-screen' }, topbar(U.pickTitle, function () { picked = []; view = 'home'; paint(); }), body, pickFootRef);
    }
    function updatePickFoot() {
      if (!pickFootRef) return;
      pickFootRef.hidden = picked.length === 0;
      var b = pickFootRef.querySelector('.pa-primary'); if (b) b.textContent = U.pickContinue + ' (' + picked.length + ')';
    }
    function continuePick() {
      if (picked.length <= 1) { chooseType(picked[0] || (Copy.types[0] && Copy.types[0].id)); picked = []; return; }
      draft = { types: picked.slice(), answers: {}, obstacle: '', pace: 'normal' }; view = 'multi'; paint();
    }
    function chooseType(type) { draft = { type: type, answers: prefillAnswers(type), obstacle: '', outcome: '', pace: 'normal', deadline: '' }; view = 'quiz'; paint(); }

    // shared setup when several goals are picked at once
    function multiScreen() {
      var body = h('div', { class: 'pa-body' });
      body.append(h('h1', { class: 'pa-title', tabindex: '-1' }, U.multiTitle), h('p', { class: 'pa-sub' }, U.multiLead));
      var chips = h('div', { class: 'pa-chosen' });
      draft.types.forEach(function (t) { var m = typeMeta(t) || {}; chips.append(h('span', { class: 'pa-chosen-chip domain-' + (m.category || 'life') }, (illu ? illu(m.icon, 18) : null), (m.label || t))); });
      body.append(chips);
      body.append(fieldFromQ({ q: U.obstacleLabel, options: (Copy.obstacles || []).map(function (o) { return { v: o.id, label: o.label }; }) }, draft.obstacle, function (v) { draft.obstacle = v; }));
      body.append(paceField());
      var err = h('p', { class: 'pa-err', hidden: true });
      return h('div', { class: 'pa-screen' }, topbar(U.multiTitle, function () { view = 'pick'; paint(); }), body, err,
        h('div', { class: 'pa-foot' }, btn(U.multiBuild, function () { if (!draft.obstacle) return showErr(err, U.obstacleLabel); buildMany(); }, 'plus-btn primary pa-primary')));
    }
    function buildMany() {
      var today = todayISO(), made = 0;
      draft.types.forEach(function (t) {
        var p = L.buildPath({ type: t, today: today, answers: prefillAnswers(t), obstacle: draft.obstacle, pace: draft.pace }, Copy);
        Store.create(p); made++;
      });
      if (toast) toast(made + ' מסלולים מוכנים ✓');
      try { window.MomentumStats && window.MomentumStats.track('path', 'create_multi_' + made); } catch (e) {}
      picked = []; view = 'home'; openId = null; paint();
    }
    function paceField() {
      var paceRow = h('div', { class: 'pa-pace' });
      (Copy.paces || []).forEach(function (pc) {
        paceRow.append(h('button', { type: 'button', class: 'pa-pace-opt' + (draft.pace === pc.id ? ' on' : ''), onclick: function () { draft.pace = pc.id; paint(); } }, h('b', {}, pc.label), h('small', {}, pc.note)));
      });
      return h('div', { class: 'pa-field' }, h('label', { class: 'pa-label' }, U.paceLabel), paceRow);
    }

    // ---------- quiz ----------
    // a single-choice field that, when an option is flagged help:true, reveals
    // the app's own tools so an unsure soldier can go find the answer first.
    function fieldFromQ(q, current, onpick) {
      var group = h('div', { class: 'pa-cards' });
      var helpBox = h('div', { class: 'pa-help', hidden: true });
      function renderHelp(show) {
        helpBox.replaceChildren();
        if (show && q.helpTools) {
          helpBox.hidden = false;
          helpBox.append(h('b', { class: 'pa-help-t' }, U.helpTitle), h('p', { class: 'pa-help-l' }, U.helpLead));
          var row = h('div', { class: 'pa-help-row' });
          q.helpTools.forEach(function (t) { row.append(btn(t.label + ' ›', function () { openTool(t.go); }, 'plus-btn pa-help-go')); });
          helpBox.append(row);
        } else { helpBox.hidden = true; }
      }
      (q.options || []).forEach(function (o) {
        var b = h('button', { type: 'button', class: 'pa-opt' + (current === o.v ? ' on' : ''), onclick: function () {
          onpick(o.v); Array.prototype.forEach.call(group.children, function (x) { x.classList.remove('on'); }); b.classList.add('on'); clearErr(); renderHelp(!!o.help);
        } }, h('span', { class: 'pa-opt-check' }), h('span', {}, o.label));
        group.append(b);
      });
      var cur = (q.options || []).filter(function (o) { return o.v === current; })[0];
      renderHelp(cur && cur.help);
      return h('div', { class: 'pa-field' }, h('label', { class: 'pa-label' }, q.q), group, helpBox);
    }
    // real profile data, surfaced inside the questionnaire
    function connectedBlock(type) {
      var d = null; try { d = window.TCProfile && window.TCProfile.derived ? window.TCProfile.derived() : null; } catch (e) {}
      if (!d || !d.estimate) return null;
      var est = d.estimate, rows = [];
      if (Copy.depositGoals[type] && est.deposit) rows.push({ k: U.depositEst, v: money(est.deposit), go: 'deposit', g: U.seeDeposit });
      if (type === 'money' && est.grant) rows.push({ k: U.grantEst, v: money(est.grant), go: 'total', g: U.seeRights });
      if (!rows.length) return null;
      var box = h('div', { class: 'pa-connected' }, h('span', { class: 'pa-connected-t' }, '◆ ' + U.connectedTitle));
      rows.forEach(function (r) { box.append(h('div', { class: 'pa-connected-row' }, h('span', { class: 'pa-connected-k' }, r.k), h('b', { class: 'pa-connected-v' }, r.v), btn(r.g + ' ›', function () { openTool(r.go); }, 'plus-btn pa-connected-go'))); });
      return box;
    }
    function quizScreen() {
      var meta = typeMeta(draft.type) || {};
      var body = h('div', { class: 'pa-body' });
      body.append(h('h1', { class: 'pa-title', tabindex: '-1' }, meta.label || ''));
      body.append(h('p', { class: 'pa-sub' }, U.situationTitle));
      (Copy.questions[draft.type] || []).forEach(function (q) {
        body.append(fieldFromQ(q, draft.answers[q.id], function (v) { draft.answers[q.id] = v; }));
      });
      var cb = connectedBlock(draft.type); if (cb) body.append(cb);
      var ta = h('textarea', { class: 'pa-textarea', rows: '2', placeholder: U.outcomePlaceholder, maxlength: '280' }, draft.outcome || '');
      ta.addEventListener('input', function () { draft.outcome = ta.value; });
      body.append(h('div', { class: 'pa-field' }, h('label', { class: 'pa-label' }, U.outcomeLabel), ta));
      body.append(fieldFromQ({ q: U.obstacleLabel, options: (Copy.obstacles || []).map(function (o) { return { v: o.id, label: o.label }; }) }, draft.obstacle, function (v) { draft.obstacle = v; }));
      var err = h('p', { class: 'pa-err', hidden: true });
      return h('div', { class: 'pa-screen' }, topbar(meta.label || '', function () { view = 'pick'; paint(); }),
        body, err, h('div', { class: 'pa-foot' }, btn(U.next, function () {
          if (!draft.obstacle) { return showErr(err, U.obstacleLabel); }
          view = 'suggest'; paint();
        }, 'plus-btn primary pa-primary')));
    }
    function clearErr() { var e = root && root.querySelector('.pa-err'); if (e) e.hidden = true; }
    function showErr(err, msg) { if (err) { err.textContent = msg; err.hidden = false; try { err.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} } }

    // ---------- suggestion (app proposes the time) ----------
    function preview() { return L.buildPath({ type: draft.type, today: todayISO(), answers: draft.answers, obstacle: draft.obstacle, outcome: draft.outcome, pace: draft.pace, deadline: draft.deadline || '' }, Copy); }
    function suggestScreen() {
      var meta = typeMeta(draft.type) || {};
      var pv = preview();
      var body = h('div', { class: 'pa-body' });
      body.append(h('h1', { class: 'pa-title', tabindex: '-1' }, greet(U.suggestTitle)));
      body.append(h('p', { class: 'pa-sub' }, U.suggestLead));

      // the proposal card
      body.append(h('div', { class: 'pa-propose' },
        h('span', { class: 'pa-propose-ill' }, illu ? illu(meta.icon, 30) : null),
        h('div', { class: 'pa-propose-body' },
          h('b', { class: 'pa-propose-time' }, timeLabel(pv.totalWeeks)),
          h('span', { class: 'pa-propose-sub' }, U.targetApprox + ': ' + fmtMonth(pv.targetDate) + ' · ' + pv.milestones.length + ' ' + U.stepsCount))));
      if (pv.warning === 'tight') body.append(h('div', { class: 'pa-warn' }, U.warnTight));

      // pace selector (live)
      var paceRow = h('div', { class: 'pa-pace' });
      (Copy.paces || []).forEach(function (pc) {
        paceRow.append(h('button', { type: 'button', class: 'pa-pace-opt' + (draft.pace === pc.id ? ' on' : ''), onclick: function () { draft.pace = pc.id; paint(); } },
          h('b', {}, pc.label), h('small', {}, pc.note)));
      });
      body.append(h('div', { class: 'pa-field' }, h('label', { class: 'pa-label' }, U.paceLabel), paceRow, h('p', { class: 'pa-hint' }, U.retune)));

      // optional exact deadline
      var hasD = !!draft.deadline;
      var toggle = h('button', { type: 'button', class: 'pa-deadline-toggle' + (hasD ? ' on' : ''), onclick: function () { if (draft.deadline) { draft.deadline = ''; } else { draft.deadline = pv.targetDate; } paint(); } }, (hasD ? '✓ ' : '+ ') + U.haveDeadline);
      body.append(h('div', { class: 'pa-field' }, toggle));
      if (hasD) {
        var di = h('input', { type: 'date', class: 'pa-input pa-date', min: todayISO(), value: draft.deadline });
        di.addEventListener('change', function () { if (di.value && di.value >= todayISO()) { draft.deadline = di.value; paint(); } });
        body.append(h('div', { class: 'pa-field' }, h('label', { class: 'pa-label' }, U.deadlineLabel), di));
      }

      return h('div', { class: 'pa-screen' }, topbar(meta.label || '', function () { view = 'quiz'; paint(); }),
        body, h('div', { class: 'pa-foot' }, btn(U.buildNow, buildIt, 'plus-btn primary pa-primary')));
    }
    function buildIt() {
      var path = preview();
      var rec = Store.create(path);
      if (toast) toast(U.created);
      try { window.MomentumStats && window.MomentumStats.track('path', 'create_' + draft.type); } catch (e) {}
      openId = rec.id; view = 'road'; paint();
    }

    // ---------- roadmap ----------
    function roadScreen(id) {
      var p = Store.get(id);
      if (!p) { view = 'home'; return homeScreen(); }
      var meta = typeMeta(p.type) || {}, pr = L.progress(p), next = L.nextMilestone(p);
      var body = h('div', { class: 'pa-body' });

      body.append(h('div', { class: 'pa-road-head' },
        h('div', { class: 'pa-road-head-txt' }, h('h1', { class: 'pa-title', tabindex: '-1' }, meta.label || p.type),
          h('p', { class: 'pa-road-meta' }, timeLabel(p.totalWeeks || 1) + ' · ' + U.targetApprox + ' ' + fmtMonth(p.targetDate))),
        ring(pr.pct)));
      var tm = trailMap(p); if (tm) body.append(tm);
      if (p.outcome) body.append(h('p', { class: 'pa-outcome' }, '״' + p.outcome + '״'));
      if (next) body.append(nextActionCard(p, next, U.nextAction));
      else body.append(h('div', { class: 'pa-hero pa-hero-done' }, h('b', { class: 'pa-hero-t' }, U.allDone)));

      if (p.planLine) body.append(h('div', { class: 'pa-plan' }, h('b', {}, U.planLine + ' '), h('span', {}, p.planLine)));

      if ((p.milestones || []).some(isOverdue)) body.append(h('div', { class: 'pa-catchup' },
        h('span', { class: 'pa-catchup-t' }, U.behind),
        btn(U.catchUp, function () { catchUp(p); paint(); }, 'plus-btn pa-catchup-btn')));

      body.append(h('div', { class: 'pa-road-actions' },
        btn('📅 ' + U.allToCal, function () { downloadICS('my-path.ics', p.milestones); }, 'plus-btn pa-cal-all'),
        btn(U.editTarget, function () { retune(p); }, 'plus-btn pa-mini'),
        btn(U.deletePath, function () { if (confirm(U.deleteConfirm)) { Store.remove(p.id); view = 'home'; openId = null; paint(); } }, 'plus-btn pa-mini pa-danger')));

      var tl = h('ol', { class: 'pa-tl' });
      p.milestones.forEach(function (m, i) { tl.append(milestoneItem(p, m, i, next && m.key === next.key)); });
      body.append(tl);
      body.append(h('p', { class: 'pa-hint pa-cal-note' }, U.calNote));

      return h('div', { class: 'pa-screen pa-road' }, topbar(meta.label || '', function () { view = 'home'; openId = null; paint(); }), body);
    }
    function milestoneItem(p, m, i, isNext) {
      var over = isOverdue(m);
      var li = h('li', { class: 'pa-step domain-' + (m.domain || 'life') + (m.done ? ' is-done' : '') + (isNext ? ' is-next' : '') + (over ? ' is-overdue' : '') + (i === p.milestones.length - 1 ? ' is-goal' : '') });
      var node = h('button', { type: 'button', class: 'pa-node', 'aria-pressed': String(!!m.done), 'aria-label': m.done ? U.undo : U.markDone,
        onclick: function () { Store.setMilestoneDone(p.id, m.key, !m.done); paint(); } }, m.done ? '✓' : String(i + 1));
      var row = h('div', { class: 'pa-step-row' });
      if (m.go) row.append(btn((m.actionLabel || U.openTool) + ' ›', function () { openTool(m.go); }, 'plus-btn pa-step-go'));
      if (m.url) row.append(h('a', { class: 'plus-btn pa-step-link', href: m.url, target: '_blank', rel: 'noopener noreferrer' }, U.official));
      row.append(btn(U.toCal, function () { downloadICS('step-' + m.key + '.ics', [m]); }, 'plus-btn pa-step-cal'));
      row.append(btn(m.done ? U.done + ' ✓' : U.markDone, function () { Store.setMilestoneDone(p.id, m.key, !m.done); paint(); }, 'plus-btn pa-step-do' + (m.done ? ' on' : '')));
      var card = h('div', { class: 'pa-step-card' },
        h('div', { class: 'pa-step-top' }, h('span', { class: 'pa-step-date' }, fmtMonth(m.date)),
          over ? h('span', { class: 'pa-step-late' }, U.late) : (isNext ? h('span', { class: 'pa-step-badge' }, U.nextAction) : null)),
        h('b', { class: 'pa-step-t' }, m.title), h('p', { class: 'pa-step-d' }, m.detail), row);
      li.append(node, card);
      return li;
    }
    function retune(p) {
      // cycle pace relaxed→normal→focused, re-date, keep done flags
      var order = (Copy.paces || []).map(function (x) { return x.id; });
      var idx = order.indexOf(p.pace); var nextPace = order[(idx + 1) % order.length] || 'normal';
      var rebuilt = L.buildPath({ type: p.type, today: todayISO(), answers: p.answers, obstacle: p.obstacle, outcome: p.outcome, pace: nextPace }, Copy);
      var done = {}; (p.milestones || []).forEach(function (m) { if (m.done) done[m.key] = true; });
      rebuilt.milestones.forEach(function (m) { if (done[m.key]) m.done = true; });
      Store.update(p.id, { pace: nextPace, targetDate: rebuilt.targetDate, totalWeeks: rebuilt.totalWeeks, milestones: rebuilt.milestones, warning: rebuilt.warning });
      if (toast) toast('קצב: ' + ((Copy.paces.filter(function (x) { return x.id === nextPace; })[0] || {}).label || ''));
      paint();
    }

    // ---------- integrated journey ----------
    function goalTag(type) { return 'g-' + type; }
    function combinedScreen() {
      var paths = Store.list();
      var cj = L.combineJourney(paths, todayISO(), Copy);
      if (!cj) { view = 'home'; return homeScreen(); }
      var pr = L.progress(cj), next = L.nextMilestone(cj);
      var body = h('div', { class: 'pa-body' });
      body.append(h('div', { class: 'pa-road-head' },
        h('div', { class: 'pa-road-head-txt' }, h('h1', { class: 'pa-title', tabindex: '-1' }, greet(U.combinedTitle)),
          h('p', { class: 'pa-road-meta' }, timeLabel(cj.totalWeeks || 1) + ' · ' + U.targetApprox + ' ' + fmtMonth(cj.targetDate))),
        ring(pr.pct)));
      body.append(h('p', { class: 'pa-sub' }, U.combinedLead));
      var tm = trailMap({ milestones: cj.milestones }); if (tm) body.append(tm);
      var legend = h('div', { class: 'pa-legend' });
      paths.forEach(function (p) { var m = typeMeta(p.type) || {}; legend.append(h('span', { class: 'pa-tag ' + goalTag(p.type) }, m.label || p.type)); });
      body.append(legend);
      if (cj.insights && cj.insights.length) {
        var ins = h('div', { class: 'pa-insights' }, h('b', { class: 'pa-insights-t' }, '◆ ' + U.combinedWhy));
        cj.insights.forEach(function (t) { ins.append(h('p', { class: 'pa-insight' }, t)); });
        body.append(ins);
      }
      body.append(h('div', { class: 'pa-road-actions' },
        btn('📅 ' + U.allToCal, function () { downloadICS('my-journey.ics', cj.milestones); }, 'plus-btn pa-cal-all')));
      var tl = h('ol', { class: 'pa-tl' });
      cj.milestones.forEach(function (m, i) { tl.append(combinedItem(cj, m, i, m === next)); });
      body.append(tl);
      return h('div', { class: 'pa-screen pa-road' }, topbar(U.combinedTitle, function () { view = 'home'; paint(); }), body);
    }
    function combinedItem(cj, m, i, isNext) {
      var meta = typeMeta(m.goalType) || {}, over = isOverdue(m);
      var li = h('li', { class: 'pa-step domain-' + (m.domain || 'life') + (m.done ? ' is-done' : '') + (isNext ? ' is-next' : '') + (over ? ' is-overdue' : '') });
      var node = h('button', { type: 'button', class: 'pa-node', 'aria-label': m.done ? U.undo : U.markDone,
        onclick: function () { Store.setMilestoneDone(m.pathId, m.key, !m.done); paint(); } }, m.done ? '✓' : String(i + 1));
      var row = h('div', { class: 'pa-step-row' });
      if (m.go) row.append(btn((m.actionLabel || U.openTool) + ' ›', function () { openTool(m.go); }, 'plus-btn pa-step-go'));
      if (m.url) row.append(h('a', { class: 'plus-btn pa-step-link', href: m.url, target: '_blank', rel: 'noopener noreferrer' }, U.official));
      row.append(btn(m.done ? U.done + ' ✓' : U.markDone, function () { Store.setMilestoneDone(m.pathId, m.key, !m.done); paint(); }, 'plus-btn pa-step-do' + (m.done ? ' on' : '')));
      var card = h('div', { class: 'pa-step-card' },
        h('div', { class: 'pa-step-top' }, h('span', { class: 'pa-tag ' + goalTag(m.goalType) }, meta.label || m.goalType),
          over ? h('span', { class: 'pa-step-late' }, U.late) : h('span', { class: 'pa-step-date' }, fmtMonth(m.date))),
        h('b', { class: 'pa-step-t' }, m.title), h('p', { class: 'pa-step-d' }, m.detail), row);
      li.append(node, card);
      return li;
    }

    // ---------- standalone money-split helper ----------
    function moneyEstimate() { try { var d = window.TCProfile && window.TCProfile.derived ? window.TCProfile.derived() : null; return (d && d.estimate) || null; } catch (e) { return null; } }
    function depositGoalLabel() {
      var map = { degree: 'לימודים', business: 'עסק', marriage: 'נישואין' };
      var types = Store.list().map(function (p) { return p.type; });
      for (var kk in map) { if (types.indexOf(kk) >= 0) return map[kk]; }
      try { var sel = (profile() && profile().goals && profile().goals.selected) || [], gm = Copy.onboardingGoalMap || {};
        for (var i = 0; i < sel.length; i++) { var t = gm[sel[i]]; if (map[t]) return map[t]; } } catch (e) {}
      return '';
    }
    function potCard(kind, title, tag, amount, desc, estLabel) {
      return h('div', { class: 'pa-pot pot-' + kind },
        h('div', { class: 'pa-pot-top' }, h('b', { class: 'pa-pot-t' }, title), h('span', { class: 'pa-pot-tag' }, tag)),
        h('div', { class: 'pa-pot-amt' + (amount ? '' : ' pa-pot-na') }, amount ? money(amount) : '—',
          amount ? h('span', { class: 'pa-pot-est' }, estLabel) : null),
        h('p', { class: 'pa-pot-d' }, desc));
    }
    function splitRow(kind, label, amount, why, from) {
      return h('div', { class: 'pa-splitrow split-' + kind },
        h('div', { class: 'pa-split-main' }, h('b', { class: 'pa-split-l' }, label), h('span', { class: 'pa-split-amt' }, amount)),
        h('div', { class: 'pa-split-sub' }, h('span', { class: 'pa-split-from' }, from), why ? h('span', { class: 'pa-split-why' }, ' · ' + why) : null));
    }
    function renderMoneySplit() {
      var MC = Copy.money, est = moneyEstimate();
      var grant = est && est.grant ? est.grant : null, deposit = est && est.deposit ? est.deposit : null;
      var body = h('div', { class: 'pa-body' });
      body.append(h('h1', { class: 'pa-title', tabindex: '-1' }, greet(MC.title)), h('p', { class: 'pa-sub' }, MC.lead));
      var pots = h('div', { class: 'pa-pots' },
        potCard('grant', MC.grantTitle, MC.grantTag, grant, MC.grantDesc, MC.estimateLabel),
        potCard('dep', MC.depositTitle, MC.depositTag, deposit, MC.depositDesc, MC.estimateLabel));
      body.append(pots);
      if (est) body.append(h('p', { class: 'pa-hint pa-est-note' }, MC.estimateNote));
      else body.append(h('p', { class: 'pa-hint' }, MC.noData));
      var ap = h('div', { class: 'pa-approved' }, h('b', { class: 'pa-approved-t' }, MC.approvedTitle));
      var al = h('div', { class: 'pa-approved-list' }); MC.approved.forEach(function (a) { al.append(h('span', { class: 'pa-approved-chip' }, a)); }); ap.append(al);
      body.append(ap);
      body.append(h('h2', { class: 'pa-plan-h' }, MC.planTitle));
      body.append(h('p', { class: 'pa-hint' }, MC.planNote));
      var plan = h('div', { class: 'pa-splitplan' }), goalLabel = depositGoalLabel();
      if (grant) {
        var emerg = Math.min(Math.round(grant * 0.6 / 100) * 100, 9000), flex = Math.max(0, grant - emerg);
        plan.append(splitRow('grant', MC.emergency, money(emerg), MC.emergencyWhy, MC.fromGrant));
        plan.append(splitRow('grant', MC.flexible, money(flex), MC.flexibleWhy, MC.fromGrant));
      }
      if (deposit) plan.append(splitRow('dep', goalLabel || MC.approved[0], money(deposit), goalLabel ? MC.toGoalWhy : '', MC.fromDeposit));
      if (!grant && !deposit) plan.append(h('p', { class: 'pa-hint' }, MC.noData));
      body.append(plan);
      if (goalLabel && deposit) body.append(h('p', { class: 'pa-signup-note' }, '✓ ' + MC.fromSignupMoney));
      var tips = h('div', { class: 'pa-insights' }, h('b', { class: 'pa-insights-t' }, '◆ ' + MC.tipsTitle));
      MC.tips.forEach(function (t) { tips.append(h('p', { class: 'pa-insight' }, t)); });
      body.append(tips);
      body.append(h('div', { class: 'pa-road-actions' },
        btn(MC.openDeposit, function () { openTool('deposit'); }, 'plus-btn pa-cal-all'),
        btn(MC.openBudget, function () { openTool('money'); }, 'plus-btn pa-mini'),
        btn(MC.openRights, function () { openTool('total'); }, 'plus-btn pa-mini')));
      return h('div', { class: 'pa-root', dir: 'rtl', lang: 'he' }, h('div', { class: 'pa-screen pa-road' }, body));
    }

    return { pages: { path: render, moneysplit: renderMoneySplit },
      heads: { path: { icon: 'map', title: ['My Path', 'המסלול שלי'] }, moneysplit: { icon: 'wallet', title: ['Splitting your money', 'חלוקת הכסף'] } } };
  };
})();
