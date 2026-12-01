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
    L('מעלות תרשיחא', 'north'), L('רהט', 'south'), L('טמרה', 'north'), L('סח\'נין', 'north'),
    L('גבעתיים', 'tel_aviv'), L('קריית אונו', 'center'), L('יהוד מונוסון', 'center'), L('אור יהודה', 'center'),
    L('ראש העין', 'center'), L('הוד השרון', 'center'), L('גבעת שמואל', 'center'), L('נס ציונה', 'center'),
    L('יבנה', 'center'), L('גדרה', 'center'), L('אלעד', 'center'), L('שוהם', 'center'), L('כפר יונה', 'center'),
    L('עכו', 'north'), L('קריית ביאליק', 'haifa'), L('קריית מוצקין', 'haifa'), L('קריית ים', 'haifa'),
    L('נשר', 'haifa'), L('טירת כרמל', 'haifa'), L('אור עקיבא', 'haifa'), L('זכרון יעקב', 'haifa'),
    L('יקנעם עילית', 'north'), L('שלומי', 'north'), L('כפר ורדים', 'north'), L('שפרעם', 'north'),
    L('כפר כנא', 'north'), L('מג\'אר', 'north'), L('ראמה', 'north'), L('בועיינה נוג\'ידאת', 'north'),
    L('קריית מלאכי', 'south'), L('להבים', 'south'), L('מיתר', 'south'), L('עומר', 'south'),
    L('כסייפה', 'south'), L('חורה', 'south'), L('תל שבע', 'south'), L('ערערה בנגב', 'south'), L('שגב שלום', 'south'),
    L('ביתר עילית', 'jerusalem'), L('מבשרת ציון', 'jerusalem'), L('מעלה אדומים', 'judea_samaria'),
    L('אריאל', 'judea_samaria'), L('קריית ארבע', 'judea_samaria'), L('אפרת', 'judea_samaria'), L('מודיעין עילית', 'judea_samaria'),
    L('באקה אל גרביה', 'haifa'), L('טייבה', 'center'), L('טירה', 'center'), L('קלנסווה', 'center'), L('כפר קאסם', 'center'),
    L('רמת השרון', 'tel_aviv'), L('אזור', 'center'), L('סביון', 'center'), L('גני תקווה', 'center'), L('קדימה צורן', 'center'),
    L('תל מונד', 'center'), L('אבן יהודה', 'center'), L('באר יעקב', 'center'), L('קריית עקרון', 'center'), L('מזכרת בתיה', 'center'),
    L('גן יבנה', 'center'), L('חריש', 'haifa'), L('פרדס חנה כרכור', 'haifa'), L('בנימינה גבעת עדה', 'haifa'), L('קריית טבעון', 'haifa'),
    L('רכסים', 'haifa'), L('דאלית אל כרמל', 'haifa'), L('עוספיא', 'haifa'), L('פוריידיס', 'haifa'), L('ג\'סר א זרקא', 'haifa'),
    L('כפר קרע', 'haifa'), L('ג\'ת', 'haifa'), L('זמר', 'haifa'),
    L('חצור הגלילית', 'north'), L('ראש פינה', 'north'), L('יבנאל', 'north'), L('כפר תבור', 'north'), L('מגדל', 'north'),
    L('כפר כמא', 'north'), L('בית ג\'ן', 'north'), L('אעבלין', 'north'), L('שעב', 'north'), L('סאג\'ור', 'north'),
    L('דיר אל אסד', 'north'), L('ג\'דיידה מכר', 'north'), L('ירכא', 'north'), L('חורפיש', 'north'), L('פקיעין', 'north'),
    L('כסרא סמיע', 'north'), L('אבו סנאן', 'north'), L('כאבול', 'north'), L('דיר חנא', 'north'), L('עראבה', 'north'),
    L('כפר מנדא', 'north'), L('ריינה', 'north'), L('עילוט', 'north'), L('משהד', 'north'), L('אכסאל', 'north'),
    L('יפיע', 'north'), L('כפר מצר', 'north'), L('בוקעתא', 'north'), L('מסעדה', 'north'), L('מג\'דל שמס', 'north'),
    L('עין קנייא', 'north'), L('טובא זנגריה', 'north'), L('בסמת טבעון', 'north'), L('נצרת עילית', 'north'),
    L('גבעת זאב', 'jerusalem'), L('הר אדר', 'jerusalem'), L('אורנית', 'judea_samaria'), L('אלקנה', 'judea_samaria'),
    L('קרני שומרון', 'judea_samaria'), L('עמנואל', 'judea_samaria'), L('בית אל', 'judea_samaria'), L('קדומים', 'judea_samaria'),
    L('אלפי מנשה', 'judea_samaria'), L('מעלה אפרים', 'judea_samaria'),
    L('אל סייד', 'south'), L('לקיה', 'south'), L('כוחלה', 'south'), L('מולדה', 'south'),
    L('ערוער', 'south'), L('קריית ענבים', 'jerusalem')
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = LIST;
  if (root) { root.TC_LOCALITIES = LIST; }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
