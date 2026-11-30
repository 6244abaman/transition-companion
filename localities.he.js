/*
 * localities.he.js — window.TC_LOCALITIES: locality list for on-device search
 * in q8 (build-spec §2.2, §5.9). onboarding-signup.
 *
 * ⚠️ §16.12: the priority (education-benefit) flag is derived from an Agaf PDF
 * of unknown year, so until it is verified every entry ships priority: null —
 * which the UI shows as "כדאי לבדוק", never "מתאים". Do not invent priority.
 * Seeded with major localities; extend the list, don't change the code.
 */
(function (root) {
  'use strict';
  function L(name, region) { return { name: name, code: '', region: region, priority: null }; }
  var LIST = [
    L('תל אביב', 'tel_aviv'), L('ירושלים', 'jerusalem'), L('חיפה', 'haifa'), L('ראשון לציון', 'center'),
    L('פתח תקווה', 'center'), L('אשדוד', 'south'), L('נתניה', 'center'), L('באר שבע', 'south'),
    L('בני ברק', 'center'), L('חולון', 'center'), L('רמת גן', 'tel_aviv'), L('רחובות', 'center'),
    L('בת ים', 'tel_aviv'), L('אשקלון', 'south'), L('כפר סבא', 'center'), L('הרצליה', 'tel_aviv'),
    L('חדרה', 'haifa'), L('מודיעין מכבים רעות', 'center'), L('נצרת', 'north'), L('רמלה', 'center'),
    L('רעננה', 'center'), L('בית שמש', 'jerusalem'), L('לוד', 'center'), L('קריית גת', 'south'),
    L('עפולה', 'north'), L('נהריה', 'north'), L('קריית אתא', 'haifa'), L('אום אל פחם', 'haifa'),
    L('אילת', 'south'), L('טבריה', 'north'), L('צפת', 'north'), L('כרמיאל', 'north'),
    L('דימונה', 'south'), L('קריית שמונה', 'north'), L('שדרות', 'south'), L('ירוחם', 'south'),
    L('מצפה רמון', 'south'), L('בית שאן', 'north'), L('מגדל העמק', 'north'), L('נוף הגליל', 'north'),
    L('קצרין', 'north'), L('אופקים', 'south'), L('נתיבות', 'south'), L('ערד', 'south'),
    L('מעלות תרשיחא', 'north'), L('רהט', 'south'), L('טמרה', 'north'), L('סח\'נין', 'north')
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = LIST;
  if (root) { root.TC_LOCALITIES = LIST; }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
