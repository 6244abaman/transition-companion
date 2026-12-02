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
        x._field = f; x._ignKey = ignKey;
        all.push(x);
      });
    });
    return all;
  }

  function applyReplace(f, finding, replacement) {
    var text = String(f.get() || '');
    if (finding.origStart < 0 || finding.origEnd < 0) return;
    f.set(text.slice(0, finding.origStart) + replacement + text.slice(finding.origEnd));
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
          softFindings.forEach(function (x) { applyReplace(x._field, x, (x.suggestions && x.suggestions[0]) || ''); });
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
  function guardPdf(text, lang) {
    if (!available()) return true;
    var res;
    try { res = Mil().finalCheck(text); } catch (e) { return true; }
    if (res.canDownload) return true;
    showGate(res, lang);
    return false;
  }
  function showGate(res, lang) {
    var old = d.getElementById('milGate'); if (old) old.remove();
    var items = res.blocking.map(function (f) {
      return h('li', {}, [h('b', { text: '"' + (f.text || '').trim() + '"' }), d.createTextNode('  —  ' + (he(lang) ? (f.explain || '') : (f.explainEn || f.explain || '')))]);
    });
    var box = h('div', { class: 'mil-gate-box', role: 'dialog', 'aria-modal': 'true' }, [
      h('h3', { class: 'mil-gate-title', text: T(lang, 'אי אפשר להוריד עדיין', "You can't download yet") }),
      h('p', { class: 'mil-gate-body', text: T(lang, 'יש בקו"ח ' + res.blocking.length + ' פרטים שאסור שיופיעו בו:', 'Your CV has ' + res.blocking.length + " details that can't be included:") }),
      h('ul', { class: 'mil-gate-list' }, items),
      h('p', { class: 'mil-gate-how', text: T(lang, 'איך מתקנים: לוחצים על כל פרט למעלה בטופס ובוחרים "להסיר" או "לערוך".', 'To fix: use the cards in the form above and choose "Remove" or "Edit".') }),
      res.soft.length ? h('p', { class: 'mil-gate-soft', text: T(lang, 'יש עוד ' + res.soft.length + ' המלצות שאפשר לבדוק.', res.soft.length + ' more suggestions you can review.') }) : null,
      h('button', { type: 'button', class: 'mil-btn mil-btn-primary mil-gate-fix', onclick: function () { var g = d.getElementById('milGate'); if (g) g.remove(); }, text: T(lang, 'תקן עכשיו', 'Fix now') })
    ]);
    var overlay = h('div', { id: 'milGate', class: 'mil-gate', onclick: function (e) { if (e.target.id === 'milGate') { /* keep open; don't dismiss accidentally */ } } }, [box]);
    d.body.appendChild(overlay);
    try { box.querySelector('.mil-gate-fix').focus(); } catch (e) {}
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

  w.MomentumMilUI = { panel: panel, guardPdf: guardPdf, chatGuard: chatGuard, available: available };
})(window, document);
