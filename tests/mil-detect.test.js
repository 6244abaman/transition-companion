'use strict';
/*
 * Unit tests for the military→civilian engine (mil-translate.js).
 * Covers §7.14, §24.11 and §28.1/§28.2 acceptance cases. Node-only, no jsdom.
 */
const Mil = require('../mil-translate.js');

let pass = 0, fail = 0;
const fails = [];
function ok(cond, name) { if (cond) pass++; else { fail++; fails.push(name); } }

// severity set / category set for a text
function cats(t) { return new Set(Mil.detect(t).map(f => f.cat)); }
function sevs(t) { return new Set(Mil.detect(t).map(f => f.severity)); }
function has(t, cat, name) { ok(cats(t).has(cat), name || (`"${t}" → ${cat}`)); }
function hasnt(t, cat, name) { ok(!cats(t).has(cat), name || (`"${t}" NOT ${cat}`)); }
// no sensitive finding at all (block/private/warn/notice)
function clean(t, name) {
  const s = sevs(t);
  ok(!(s.has('block') || s.has('private') || s.has('warn') || s.has('notice')), name || `"${t}" clean`);
}

// ---------- §28.1 detection ----------
has('הייתי מ"פ בגולני בעזה', 'location_ops', 'case1 location');
has('הייתי מ"פ בגולני בעזה', 'unit_known', 'case1 unit_known (notice)');
has('שירתתי ב-8200', 'unit_secret', 'case12 8200 block');
has('Unit 8200', 'unit_secret', 'case13 8200 EN');
has('גדוד 51', 'unit_number', 'case9 unit number');
has('בגדוד 51', 'unit_number', 'case10 prefix');
has("פלוגה ב'", 'unit_number', 'case11 letter');
has('צוק-איתן', 'operation', 'case14 hyphen op');
has('ה-7 באוקטובר', 'operation', 'case16 oct7');
has('השתתפתי ב-40 פשיטות', 'ops_numbers', 'case18 ops noun');
has('עצרנו 15 מחבלים', 'ops_numbers', 'case19 ops verb');
has('מפעילת כיפת ברזל', 'weapon_system', 'case21 iron dome');
has('Iron Dome operator', 'weapon_system', 'case22 iron dome EN');
has('ירי ב-M16', 'weapon_system', 'case24 model');
has('נהג D9', 'weapon_system', 'case25 D9');
has('פרופיל 21', 'medical_private', 'case27 profile');
has('יש לי PTSD', 'medical_private', 'case28 ptsd');
has('פוסט-טראומה', 'medical_private', 'case29 post-trauma');
has('נכה צה"ל', 'medical_private', 'case30 disability');
has('איבדתי חברים בקרב', 'casualties_graphic', 'case31 casualties');
has('עבדתי בשב"כ', 'security_org', 'case34 shabak');
has('Shin Bet', 'security_org', 'case35 shabak EN');
has('ישבתי בכלא 4', 'disciplinary', 'case36 prison');
has('המ"פ שלי יוסי', 'people_names', 'case37 name after role');
has('סרן כהן', 'people_names', 'case38 rank name');
has('הייתי במסטבה', 'belittling_slang', 'case39 mastaba');
has("ג'ובניקית", 'belittling_slang', 'case40 jobnik f');
has('גולאני', 'unit_known', 'case41 misspelling');
has('גבעטי', 'unit_known', 'case42 givati misspelling');
has('מוצב בגבול הצפון', 'location_ops', 'case44 border');
has('בבסיס תל נוף', 'base_soft', 'case45 base');
has('נ"צ 1234567', 'coords', 'case55 coords');
has('יש לי סיווג סודי ביותר', 'clearance', 'case56 clearance warn');
hasnt('יש לי סיווג סודי ביותר', 'classified', 'case56 not classified block');
has('עבדנו עם מקורות יומינט', 'classified', 'case57 humint');
has("קיבלתי צל\"ש אלוף על המבצע בג'נין", 'award_merit', 'case58 award');
has("קיבלתי צל\"ש אלוף על המבצע בג'נין", 'location_ops', 'case58 jenin');
has("גולנצ'יק", 'unit_known', 'case61 golani slang');
has('לוחמות קרקל', 'unit_known', 'case62 caracal');
has('GOLANI', 'unit_known', 'case64 case-insensitive');

// Swords of Iron allowed, surroundings still flagged
clean('בחרבות ברזל עשיתי 200 ימי מילואים', 'case15 swords-of-iron clean');
has('מילואים במלחמת חרבות ברזל בעזה', 'location_ops', 'case15a gaza flagged');
ok(!cats('מילואים במלחמת חרבות ברזל בעזה').has('operation'), 'case15a war-name not flagged');
clean('Reserve duty, Swords of Iron war', 'case15b EN swords clean');

// responsibility number is NOT ops_numbers (§6.4, case20)
hasnt('פיקדתי על 40 לוחמים', 'ops_numbers', 'case20 responsibility not ops');

// ---------- §24.11 / §28.1 negatives (must NOT flag) ----------
clean('קיבלתי ציון ממוצע 95', 'neg ממוצע');
clean('מבצע סוף עונה בחנות', 'neg mivtza retail');
clean('גר בפתח תקווה, עובד בבאר שבע', 'neg cities');
clean('בסיס נתונים SQL', 'neg database');
clean('צוות של 5 אנשים בחברה', 'neg team of 5');
clean('עבדתי בחברת אבטחה כמאבטח', 'neg security guard');
clean('סיימתי בגרות 5 יח"ל מתמטיקה', 'neg yahal');
clean('עשיתי מבחן פסיכומטרי', 'neg psychometric');
clean('Gazania flowers', 'neg gazania');
clean('שירתתי בפתח תקווה', 'case48 city in service context');

// fallback: unknown acronym flagged review; civilian abbreviations not
ok(cats('הייתי תפ"ק').has('review'), 'case52 unknown acronym → review');
clean('עבדתי בחברה בע"מ עם עו"ד ומנכ"ל', 'case53 civil abbreviations clean');
clean('שירתתי בצה"ל', 'case54 IDF allowed');

// ---------- §28.2 translation ----------
function tr(t, o) { return Mil.translate(t, o); }

let r = tr('הייתי מ"מ');
ok(r.roleId === 'role.platoon_commander', 'case71 role recognised');
ok(r.lines.join(' ').search(/\d/) < 0, 'case71 no number invented');
ok(r.questions.some(q => q.field === 'people'), 'case71 asks for people');

ok(tr('הייתי מ"מ, בערך 30 אנשים').lines.join(' ').indexOf('כ-30') >= 0, 'case72 approx number');
ok(tr('הייתי מ״מ').roleId === 'role.platoon_commander', 'case2 gershayim');
ok(tr("הייתי מ'מ").roleId === 'role.platoon_commander', 'case3 geresh');
ok(tr('ממ בצנחנים').roleId === 'role.platoon_commander', 'case4 no-quote abbr');
ok(tr('כמ"מ ניהלתי').roleId === 'role.platoon_commander', 'case5 prefix kaf');

ok(tr('לוחם').level === 'entry', 'case74 lohem entry');
ok(tr('לוחם').lines.join(' ').indexOf('ראש צוות') < 0, 'case74 not team lead');
ok(tr('סמל').roleId == null, 'case75 samal not a manager role');
ok(tr('פראמדיק').lines.join(' ').indexOf('מוסמך') < 0, 'case76 no certified claim');

ok(tr('מ"מ', { industry: 'defense' }).lines[0].indexOf('מ"מ') >= 0, 'case80 defense industry');
ok(tr('מ"מ', { industry: 'retail' }).lines[0].indexOf('משמרת') >= 0, 'case81 retail industry');
ok(tr('מש"קית ת"ש', { lang: 'en' }).lines[0] === 'Welfare Coordinator', 'case82 EN welfare');
ok(tr('מ"פ', { gender: 'f' }).lines[0].indexOf('מנהלת') >= 0, 'case83 female phrasing');

let amb = tr('פק"לית');
ok(amb.ambiguous === true && amb.questions.length > 0, 'case70 ambiguous asks');

// ---------- redact + finalCheck (§25, §26.6) ----------
let red = Mil.redact('הייתי מ"פ בגולני בעזה');
ok(red.text.indexOf('עזה') < 0, 'redact removes location');
ok(red.text.indexOf('גולני') >= 0, 'redact keeps known unit (Lavi)');

ok(Mil.finalCheck('תקציר עם פרופיל 21').canDownload === false, 'case91a private blocks PDF');
ok(Mil.finalCheck('בעזה שירתתי').canDownload === false, 'case91 block blocks PDF');
ok(Mil.finalCheck('ניהול צוות של 30 אנשים').canDownload === true, 'clean passes PDF');
ok(Mil.finalCheck('שירתתי בגולני').canDownload === true, 'case91b notice does not block PDF');

// ---------- report ----------
console.log(`\nmil-detect: ${pass} passed, ${fail} failed`);
if (fail) { console.log('FAILURES:\n - ' + fails.join('\n - ')); process.exit(1); }
