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

    var root = null, view = 'home', openId = null, draft = null;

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
    function prefillAnswers(type) {
      var a = {}, p = profile();
      if (type === 'degree' && p && p.education) { a.bagrut = p.education.bagrut ? 'yes' : ''; a.psychometric = p.education.psychometric ? 'yes' : ''; }
      return a;
    }
    function openTool(go) { if (!go) return; try { showPage(go); } catch (e) {} }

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
      view = 'home'; openId = null; draft = null;
      paint();
      return root;
    }
    function paint() {
      if (!root) return;
      root.replaceChildren();
      if (view === 'pick') root.append(pickScreen());
      else if (view === 'quiz') root.append(quizScreen());
      else if (view === 'suggest') root.append(suggestScreen());
      else if (view === 'road') root.append(roadScreen(openId));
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

    // ---------- home ----------
    function homeScreen() {
      var paths = Store.list();
      if (!paths.length) {
        return h('div', { class: 'pa-screen pa-empty' },
          routeMark(),
          h('h1', { class: 'pa-title', tabindex: '-1' }, U.emptyTitle),
          h('p', { class: 'pa-lead' }, U.emptyLead),
          h('p', { class: 'pa-small' }, U.manyNote + ' ' + U.savedLocal),
          h('div', { class: 'pa-cta' }, btn(U.emptyCta, startPick, 'plus-btn primary pa-primary')));
      }
      var wrap = h('div', { class: 'pa-screen' },
        h('div', { class: 'pa-home-head' }, h('h1', { class: 'pa-title', tabindex: '-1' }, U.navTitle),
          btn('+ ' + U.addCta, startPick, 'plus-btn pa-add')));
      // the single most urgent next step across every goal
      var urgent = null;
      paths.forEach(function (p) { var n = L.nextMilestone(p); if (n && (!urgent || n.date < urgent.m.date)) urgent = { p: p, m: n }; });
      if (urgent) wrap.append(nextActionCard(urgent.p, urgent.m, U.overviewNext));
      paths.forEach(function (p) { wrap.append(pathCard(p)); });
      return wrap;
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

    // ---------- pick ----------
    function startPick() { view = 'pick'; draft = null; paint(); }
    function pickScreen() {
      var grid = h('div', { class: 'pa-types' });
      (Copy.types || []).forEach(function (t) {
        grid.append(h('button', { type: 'button', class: 'pa-type domain-' + t.category, onclick: function () { chooseType(t.id); } },
          h('span', { class: 'pa-type-ill' }, illu ? illu(t.icon, 32) : null), h('b', {}, t.label), h('small', {}, t.desc)));
      });
      return h('div', { class: 'pa-screen' }, topbar(U.pickTitle, function () { view = 'home'; paint(); }),
        h('div', { class: 'pa-body' }, h('h1', { class: 'pa-title', tabindex: '-1' }, U.pickTitle), h('p', { class: 'pa-sub' }, U.pickLead), grid));
    }
    function chooseType(type) { draft = { type: type, answers: prefillAnswers(type), obstacle: '', outcome: '', pace: 'normal', deadline: '' }; view = 'quiz'; paint(); }

    // ---------- quiz ----------
    function singleField(label, options, current, onpick) {
      var group = h('div', { class: 'pa-cards' });
      options.forEach(function (o) {
        var b = h('button', { type: 'button', class: 'pa-opt' + (current === o.v ? ' on' : ''), onclick: function () {
          onpick(o.v); Array.prototype.forEach.call(group.children, function (x) { x.classList.remove('on'); }); b.classList.add('on'); clearErr();
        } }, h('span', { class: 'pa-opt-check' }), h('span', {}, o.label));
        group.append(b);
      });
      return h('div', { class: 'pa-field' }, h('label', { class: 'pa-label' }, label), group);
    }
    function quizScreen() {
      var meta = typeMeta(draft.type) || {};
      var body = h('div', { class: 'pa-body' });
      body.append(h('h1', { class: 'pa-title', tabindex: '-1' }, meta.label || ''));
      body.append(h('p', { class: 'pa-sub' }, U.situationTitle));
      (Copy.questions[draft.type] || []).forEach(function (q) {
        body.append(singleField(q.q, q.options, draft.answers[q.id], function (v) { draft.answers[q.id] = v; }));
      });
      var ta = h('textarea', { class: 'pa-textarea', rows: '2', placeholder: U.outcomePlaceholder, maxlength: '280' }, draft.outcome || '');
      ta.addEventListener('input', function () { draft.outcome = ta.value; });
      body.append(h('div', { class: 'pa-field' }, h('label', { class: 'pa-label' }, U.outcomeLabel), ta));
      body.append(singleField(U.obstacleLabel, (Copy.obstacles || []).map(function (o) { return { v: o.id, label: o.label }; }), draft.obstacle, function (v) { draft.obstacle = v; }));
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
      body.append(h('h1', { class: 'pa-title', tabindex: '-1' }, U.suggestTitle));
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
      if (p.outcome) body.append(h('p', { class: 'pa-outcome' }, '״' + p.outcome + '״'));
      if (next) body.append(nextActionCard(p, next, U.nextAction));
      else body.append(h('div', { class: 'pa-hero pa-hero-done' }, h('b', { class: 'pa-hero-t' }, U.allDone)));

      if (p.planLine) body.append(h('div', { class: 'pa-plan' }, h('b', {}, U.planLine + ' '), h('span', {}, p.planLine)));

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
      var li = h('li', { class: 'pa-step domain-' + (m.domain || 'life') + (m.done ? ' is-done' : '') + (isNext ? ' is-next' : '') + (i === p.milestones.length - 1 ? ' is-goal' : '') });
      var node = h('button', { type: 'button', class: 'pa-node', 'aria-pressed': String(!!m.done), 'aria-label': m.done ? U.undo : U.markDone,
        onclick: function () { Store.setMilestoneDone(p.id, m.key, !m.done); paint(); } }, m.done ? '✓' : String(i + 1));
      var row = h('div', { class: 'pa-step-row' });
      if (m.go) row.append(btn((m.actionLabel || U.openTool) + ' ›', function () { openTool(m.go); }, 'plus-btn pa-step-go'));
      if (m.url) row.append(h('a', { class: 'plus-btn pa-step-link', href: m.url, target: '_blank', rel: 'noopener noreferrer' }, U.official));
      row.append(btn(U.toCal, function () { downloadICS('step-' + m.key + '.ics', [m]); }, 'plus-btn pa-step-cal'));
      row.append(btn(m.done ? U.done + ' ✓' : U.markDone, function () { Store.setMilestoneDone(p.id, m.key, !m.done); paint(); }, 'plus-btn pa-step-do' + (m.done ? ' on' : '')));
      var card = h('div', { class: 'pa-step-card' },
        h('div', { class: 'pa-step-top' }, h('span', { class: 'pa-step-date' }, fmtMonth(m.date)), isNext ? h('span', { class: 'pa-step-badge' }, U.nextAction) : null),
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

    return { pages: { path: render }, heads: { path: { icon: 'map', title: ['My Path', 'המסלול שלי'] } } };
  };
})();
