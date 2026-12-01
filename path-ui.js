/* path-ui.js — "המסלול שלי" page. Factory registered in companion-plus.
 * Empty state → goal picker → short WOOP questionnaire → a generated, dated
 * roadmap (vertical timeline) with per-step calendar export. Device-only. */
(function () {
  'use strict';
  if (typeof window === 'undefined') return;

  window.MomentumPath = function (ctx) {
    var h = ctx.h, btn = ctx.btn, icon = ctx.icon, illu = ctx.illu, toast = ctx.toast;
    var L = window.TCPathLogic, Copy = window.TCPathCopy, Store = window.TCPath;
    var U = (Copy && Copy.ui) || {};

    // flow state (reset each time the page is opened fresh)
    var root = null, view = 'home', openId = null;
    var draft = null;

    function todayISO() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    function fmt(iso) { try { return new Date(iso + 'T12:00:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return iso; } }
    function typeMeta(t) { return L.typeMeta(t, Copy); }
    function profile() { try { return window.TCProfile ? window.TCProfile.get() : null; } catch (e) { return null; } }

    // prefill situation answers from the sign-up profile where we can
    function prefillAnswers(type) {
      var a = {}, p = profile();
      if (type === 'degree' && p && p.education) {
        a.bagrut = p.education.bagrut ? 'yes' : '';
        a.psychometric = p.education.psychometric ? 'yes' : '';
      }
      return a;
    }

    // ---------- calendar (same shape as the rest of the app) ----------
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
      } catch (e) { if (toast) toast('לא ניתן לייצא יומן בדפדפן הזה.'); }
    }

    // ---------- paint ----------
    function render() {
      root = h('div', { class: 'pa-root', dir: 'rtl', lang: 'he' });
      view = Store.list().length ? 'home' : 'home';
      paint();
      return root;
    }
    function paint() {
      if (!root) return;
      root.replaceChildren();
      if (view === 'pick') root.append(pickScreen());
      else if (view === 'quiz') root.append(quizScreen());
      else if (view === 'road') root.append(roadScreen(openId));
      else root.append(homeScreen());
      try { var t = root.querySelector('.pa-title'); if (t && t.focus) t.focus({ preventScroll: true }); } catch (e) {}
    }

    function topbar(title, onBack) {
      return h('div', { class: 'pa-bar' },
        onBack ? h('button', { type: 'button', class: 'pa-nav', 'aria-label': U.back, onclick: onBack }, icon('back')) : h('span', {}),
        h('span', { class: 'pa-bar-t' }, title),
        h('span', {}));
    }

    // ---------- home / empty ----------
    function routeMark() {
      var w = h('div', { class: 'pa-mark', 'aria-hidden': 'true' });
      w.innerHTML = '<svg viewBox="0 0 132 96" fill="none" xmlns="http://www.w3.org/2000/svg">' +
        '<defs><linearGradient id="paFlag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC36B"/><stop offset="1" stop-color="#FF7A4D"/></linearGradient>' +
        '<radialGradient id="paGlow"><stop offset="0" stop-color="#FFC36B" stop-opacity=".45"/><stop offset="1" stop-color="#FFC36B" stop-opacity="0"/></radialGradient></defs>' +
        '<circle class="pa-m-glow" cx="104" cy="26" r="26" fill="url(#paGlow)"/>' +
        '<path class="pa-m-route" d="M14 86 C 34 70 18 52 44 46 C 70 40 56 24 96 22" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="3 9"/>' +
        '<circle class="pa-m-dot" cx="14" cy="86" r="5" fill="currentColor"/>' +
        '<g class="pa-m-flag"><path d="M100 22 V6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M100 7 L120 12 L100 18 Z" fill="url(#paFlag)"/></g>' +
        '</svg>';
      return w;
    }

    function homeScreen() {
      var paths = Store.list();
      if (!paths.length) {
        return h('div', { class: 'pa-screen pa-empty' },
          routeMark(),
          h('h1', { class: 'pa-title', tabindex: '-1' }, U.emptyTitle),
          h('p', { class: 'pa-lead' }, U.emptyLead),
          h('p', { class: 'pa-small' }, U.savedLocal),
          h('div', { class: 'pa-cta' }, btn(U.emptyCta, function () { startPick(); }, 'plus-btn primary pa-primary')));
      }
      var wrap = h('div', { class: 'pa-screen' },
        h('div', { class: 'pa-home-head' }, h('h1', { class: 'pa-title', tabindex: '-1' }, U.navTitle),
          btn(U.addCta, function () { startPick(); }, 'plus-btn pa-add')));
      paths.forEach(function (p) { wrap.append(pathCard(p)); });
      return wrap;
    }

    function pathCard(p) {
      var meta = typeMeta(p.type) || {}, pr = L.progress(p), next = L.nextMilestone(p);
      var card = h('button', { type: 'button', class: 'pa-card', onclick: function () { openId = p.id; view = 'road'; paint(); } },
        h('span', { class: 'pa-card-ill domain-' + (meta.category || 'life') }, illu ? illu(meta.icon, 30) : null),
        h('span', { class: 'pa-card-body' },
          h('b', { class: 'pa-card-t' }, meta.label || p.type),
          next ? h('small', { class: 'pa-card-next' }, U.nextStep + ': ' + next.title) : h('small', { class: 'pa-card-next' }, 'הושלם 🎉'),
          h('span', { class: 'pa-bar-track' }, h('i', { style: 'transform:scaleX(' + (pr.pct / 100).toFixed(3) + ')' }))),
        h('span', { class: 'pa-card-pct' }, pr.pct + '%'));
      return card;
    }

    // ---------- pick ----------
    function startPick() { view = 'pick'; draft = null; paint(); }
    function pickScreen() {
      var grid = h('div', { class: 'pa-types' });
      (Copy.types || []).forEach(function (t) {
        grid.append(h('button', { type: 'button', class: 'pa-type domain-' + t.category, onclick: function () { chooseType(t.id); } },
          h('span', { class: 'pa-type-ill' }, illu ? illu(t.icon, 34) : null),
          h('b', {}, t.label), h('small', {}, t.desc)));
      });
      return h('div', { class: 'pa-screen' },
        topbar(U.pickTitle, function () { view = 'home'; paint(); }),
        h('div', { class: 'pa-body' }, h('h1', { class: 'pa-title', tabindex: '-1' }, U.pickTitle), h('p', { class: 'pa-sub' }, U.pickLead), grid));
    }
    function chooseType(type) {
      draft = { type: type, answers: prefillAnswers(type), obstacle: '', outcome: '', targetDate: '' };
      view = 'quiz'; paint();
    }

    // ---------- quiz (WOOP) ----------
    function quizScreen() {
      var meta = typeMeta(draft.type) || {};
      var body = h('div', { class: 'pa-body' });
      body.append(h('h1', { class: 'pa-title', tabindex: '-1' }, 'נכוון את המסלול: ' + (meta.label || '')));
      body.append(h('p', { class: 'pa-sub' }, 'כמה שאלות קצרות, ואבנה לך מסלול מדורג עד היעד.'));

      // target date + quick chips
      var dateInput = h('input', { type: 'date', class: 'pa-input pa-date', min: todayISO(), value: draft.targetDate || '' });
      dateInput.addEventListener('change', function () { draft.targetDate = dateInput.value; clearErr(); });
      var chips = h('div', { class: 'pa-chips' });
      [['3 חודשים', 3], ['חצי שנה', 6], ['שנה', 12], ['שנתיים', 24]].forEach(function (c) {
        chips.append(h('button', { type: 'button', class: 'pa-chip', onclick: function () { var d = new Date(); d.setMonth(d.getMonth() + c[1]); draft.targetDate = d.toISOString().slice(0, 10); dateInput.value = draft.targetDate; markChips(chips, c[1]); clearErr(); } }, c[0]));
      });
      body.append(h('div', { class: 'pa-field' }, h('label', { class: 'pa-label' }, U.targetLabel), dateInput, chips, h('p', { class: 'pa-hint' }, U.targetHint)));

      // situation questions (branches)
      (Copy.questions[draft.type] || []).forEach(function (q) {
        body.append(singleField(q.q, q.options, draft.answers[q.id], function (v) { draft.answers[q.id] = v; }));
      });

      // outcome (optional)
      var ta = h('textarea', { class: 'pa-textarea', rows: '2', placeholder: U.outcomePlaceholder, maxlength: '280' }, draft.outcome || '');
      ta.addEventListener('input', function () { draft.outcome = ta.value; });
      body.append(h('div', { class: 'pa-field' }, h('label', { class: 'pa-label' }, U.outcomeLabel), ta));

      // obstacle (WOOP)
      body.append(singleField(U.obstacleLabel, (Copy.obstacles || []).map(function (o) { return { v: o.id, label: o.label }; }), draft.obstacle, function (v) { draft.obstacle = v; }));

      var err = h('p', { class: 'pa-err', hidden: true });
      var buildBtn = btn(U.build, function () { tryBuild(err); }, 'plus-btn primary pa-primary');
      return h('div', { class: 'pa-screen' },
        topbar(meta.label || '', function () { view = 'pick'; paint(); }),
        body, err, h('div', { class: 'pa-foot' }, buildBtn));
    }
    function clearErr() { var e = root.querySelector('.pa-err'); if (e) e.hidden = true; }
    function markChips(box, months) {
      Array.prototype.forEach.call(box.children, function (b, i) { b.classList.toggle('on', [3, 6, 12, 24][i] === months); });
    }
    function singleField(label, options, current, onpick) {
      var group = h('div', { class: 'pa-cards' });
      options.forEach(function (o) {
        var b = h('button', { type: 'button', class: 'pa-opt' + (current === o.v ? ' on' : ''), onclick: function () {
          current = o.v; onpick(o.v);
          Array.prototype.forEach.call(group.children, function (x) { x.classList.remove('on'); });
          b.classList.add('on');
        } }, h('span', { class: 'pa-opt-check' }), h('span', {}, o.label));
        group.append(b);
      });
      return h('div', { class: 'pa-field' }, h('label', { class: 'pa-label' }, label), group);
    }
    function tryBuild(err) {
      if (!draft.targetDate || !/^\d{4}-\d{2}-\d{2}$/.test(draft.targetDate)) { return showErr(err, U.targetLabel); }
      if (draft.targetDate < todayISO()) { return showErr(err, U.tooLate); }
      if (!draft.obstacle) { return showErr(err, U.obstacleLabel); }
      var path = L.buildPath({ type: draft.type, today: todayISO(), targetDate: draft.targetDate, answers: draft.answers, obstacle: draft.obstacle, outcome: draft.outcome }, Copy);
      var rec = Store.create(path);
      if (toast) toast(U.created);
      try { window.MomentumStats && window.MomentumStats.track('path', 'create_' + draft.type); } catch (e) {}
      openId = rec.id; view = 'road'; paint();
    }
    function showErr(err, msg) { if (err) { err.textContent = msg; err.hidden = false; err.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }

    // ---------- roadmap ----------
    function roadScreen(id) {
      var p = Store.get(id);
      if (!p) { view = 'home'; return homeScreen(); }
      var meta = typeMeta(p.type) || {}, pr = L.progress(p);
      var body = h('div', { class: 'pa-body' });

      // header: goal + target + progress ring
      body.append(h('div', { class: 'pa-road-head' },
        h('div', {}, h('h1', { class: 'pa-title', tabindex: '-1' }, meta.label || p.type),
          h('p', { class: 'pa-road-target' }, 'יעד: ' + fmt(p.targetDate))),
        ring(pr.pct)));
      if (p.outcome) body.append(h('p', { class: 'pa-outcome' }, '״' + p.outcome + '״'));

      // WOOP plan line (if-then implementation intention)
      if (p.planLine) body.append(h('div', { class: 'pa-plan' }, h('b', {}, U.planLine + ' '), h('span', {}, p.planLine)));
      if (p.warning === 'short') body.append(h('div', { class: 'pa-warn' }, U.warnShort));

      // actions
      body.append(h('div', { class: 'pa-road-actions' },
        btn('📅 ' + U.allToCal, function () { downloadICS('my-path.ics', p.milestones); }, 'plus-btn pa-cal-all'),
        btn(U.editTarget, function () { editTarget(p); }, 'plus-btn pa-mini'),
        btn(U.deletePath, function () { if (confirm(U.deleteConfirm)) { Store.remove(p.id); view = 'home'; paint(); } }, 'plus-btn pa-mini pa-danger')));
      body.append(h('p', { class: 'pa-hint pa-cal-note' }, U.calNote));

      // the timeline
      var tl = h('ol', { class: 'pa-tl' });
      p.milestones.forEach(function (m, i) {
        tl.append(milestoneItem(p, m, i, i === pr.done && !m.done));
      });
      body.append(tl);

      return h('div', { class: 'pa-screen pa-road' }, topbar(meta.label || '', function () { view = 'home'; openId = null; paint(); }), body);
    }

    function ring(pct) {
      var w = h('div', { class: 'pa-ring', role: 'img', 'aria-label': pct + '% ' + U.stepsDone });
      var r = 26, c = 2 * Math.PI * r, off = c * (1 - pct / 100);
      w.innerHTML = '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="' + r + '" class="pa-ring-bg"/>' +
        '<circle cx="32" cy="32" r="' + r + '" class="pa-ring-fg" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg>' +
        '<b>' + pct + '%</b>';
      return w;
    }

    function milestoneItem(p, m, i, isNext) {
      var li = h('li', { class: 'pa-step domain-' + (m.domain || 'life') + (m.done ? ' is-done' : '') + (isNext ? ' is-next' : '') });
      var node = h('button', { type: 'button', class: 'pa-node', 'aria-pressed': String(!!m.done), 'aria-label': m.done ? U.done : U.markDone,
        onclick: function () { Store.setMilestoneDone(p.id, m.key, !m.done); paint(); } }, m.done ? '✓' : String(i + 1));
      var card = h('div', { class: 'pa-step-card' },
        h('div', { class: 'pa-step-top' }, h('span', { class: 'pa-step-date' }, fmt(m.date)), isNext ? h('span', { class: 'pa-step-badge' }, U.nextStep) : null),
        h('b', { class: 'pa-step-t' }, m.title),
        h('p', { class: 'pa-step-d' }, m.detail),
        h('div', { class: 'pa-step-row' },
          btn(m.done ? U.done + ' ✓' : U.markDone, function () { Store.setMilestoneDone(p.id, m.key, !m.done); paint(); }, 'plus-btn pa-step-do' + (m.done ? ' on' : '')),
          btn(U.toCal, function () { downloadICS('step-' + m.key + '.ics', [m]); }, 'plus-btn pa-step-cal'),
          m.url ? h('a', { class: 'plus-btn pa-step-link', href: m.url, target: '_blank', rel: 'noopener noreferrer' }, U.official) : null));
      li.append(node, card);
      return li;
    }

    function editTarget(p) {
      var cur = p.targetDate;
      var v = window.prompt(U.editTarget + ' (YYYY-MM-DD):', cur);
      if (!v) return;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v < todayISO()) { if (toast) toast(U.tooLate); return; }
      // keep done flags, re-date the milestones to the new target
      var rebuilt = L.buildPath({ type: p.type, today: todayISO(), targetDate: v, answers: p.answers, obstacle: p.obstacle, outcome: p.outcome }, Copy);
      var doneKeys = {}; (p.milestones || []).forEach(function (m) { if (m.done) doneKeys[m.key] = true; });
      rebuilt.milestones.forEach(function (m) { if (doneKeys[m.key]) m.done = true; });
      Store.update(p.id, { targetDate: v, milestones: rebuilt.milestones, warning: rebuilt.warning });
      paint();
    }

    return {
      pages: { path: render },
      heads: { path: { icon: 'map', title: ['My Path', 'המסלול שלי'] } }
    };
  };
})();
