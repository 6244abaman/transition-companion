/* Momentum — one id for every "done" task (declutter brief, 2 Dec 2026, §4.6 / D3).
 * The same real-world task appeared in several lists under different ids (the after-discharge list,
 * the week-by-week guide, the benefit cards and the personal dates). Each list keeps its own ids;
 * this map says which of them are the same task, so marking it in one place marks it everywhere.
 * Namespaces: after = after-discharge list, guide = week-by-week guide, bn = benefit card (TCBenefits id),
 * dl = personal date, plan = a step from the personal plan. Pure data, no storage, Node-testable. */
(function (root) {
  'use strict';
  var GROUPS = {
    'bank': ['after:bank', 'after:bank5y', 'guide:w1a', 'bn:deposit_after_5y', 'dl:deposit-5y'],
    'docs': ['after:docs', 'guide:w1b', 'guide:w3d'],
    'health': ['after:health', 'guide:w1d', 'bn:health_fund_return'],
    'personalarea': ['after:personalarea', 'guide:w2a'],
    'grant-arrived': ['after:grant', 'guide:w2b', 'guide:m6a', 'bn:discharge_grant', 'dl:grant'],
    'deposit': ['after:deposit', 'guide:w2c', 'guide:w2d', 'guide:m6b', 'bn:personal_deposit', 'dl:deposit-open'],
    'tax': ['after:tax', 'after:taxlocal', 'guide:w3a', 'bn:tax_credit_points', 'dl:tax'],
    'arnona-transport': ['after:arnona', 'after:ravkav', 'after:young33', 'guide:w3b', 'guide:y1c', 'bn:arnona', 'bn:public_transport_free', 'bn:young_transport_33', 'dl:arnona', 'dl:transport'],
    'study': ['after:study', 'guide:m2c', 'guide:m3c', 'guide:m3d'],
    'emotional': ['after:talk', 'after:counselling', 'guide:w1e', 'guide:w4c'],
    'reserves': ['after:reserves', 'after:reservetier', 'guide:y1d'],
    'courses': ['after:modcourse', 'after:employment', 'guide:y1b', 'bn:division_courses', 'bn:employment_service_courses'],
    'btl': ['after:btl', 'dl:btl']
  };
  var MAP = {}, REV = {};
  Object.keys(GROUPS).forEach(function (c) { REV[c] = GROUPS[c].slice(); GROUPS[c].forEach(function (ref) { MAP[ref] = c; }); });
  // the after-list and the guide use short unique ids: an unmapped one is its own canonical id
  function canon(ns, id) {
    id = String(id == null ? '' : id);
    var r = MAP[ns + ':' + id]; if (r) return r;
    return (ns === 'after' || ns === 'guide') ? id : ns + ':' + id;
  }
  // every id in this namespace that means the same task
  function aliases(ns, c) {
    var out = [];
    (REV[c] || []).forEach(function (ref) { var k = ref.indexOf(':'); if (ref.slice(0, k) === ns) out.push(ref.slice(k + 1)); });
    return out;
  }
  // "the same as" for display: the other places this task lives (for the one merged checklist)
  function sameAs(ns, id) { var c = canon(ns, id); return (REV[c] || []).filter(function (r) { return r !== ns + ':' + id; }); }
  var api = {canon: canon, aliases: aliases, sameAs: sameAs, groups: function () { return JSON.parse(JSON.stringify(GROUPS)); }};
  root.TCTaskCanon = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
