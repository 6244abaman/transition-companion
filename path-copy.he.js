/* path-copy.he.js — "המסלול שלי" content as data (Hebrew).
 * Methodology: WOOP (Wish-Outcome-Obstacle-Plan, Oettingen — evidence-based)
 * for the questionnaire, and backward planning (place milestones as a fraction
 * of the available time, so the route scales to how long the soldier has).
 * Milestone shape: { key, title, detail, domain, url?, at (0..1), branch? }.
 * `at` is where the step sits between today (0) and the target date (1).
 * `branch` includes the step only when path-logic turns that flag on.
 * No invented figures; amounts/thresholds stay qualitative and point to the
 * official source. UMD so Node tests can require it. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TCPathCopy = api;
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';

  var HACHVANA = 'https://www.hachvana.mod.gov.il';
  var NITE = 'https://nite.org.il';
  var BTL = 'https://www.btl.gov.il';
  var GOV = 'https://www.gov.il';

  var ui = {
    navTitle: 'המסלול שלי',
    emptyTitle: 'עדיין אין לך מסלול',
    emptyLead: 'נבנה יחד מסלול אישי עד המטרה — צעד אחרי צעד, עם תאריכים אמיתיים לפי הזמן שיש לך.',
    emptyCta: 'בוא נבנה מסלול',
    addCta: 'מסלול חדש',
    pickTitle: 'מה המטרה הבאה שלך?',
    pickLead: 'אפשר לבנות עוד מסלולים אחר כך.',
    back: 'חזרה',
    next: 'הבא',
    build: 'בנה לי את המסלול',
    targetLabel: 'עד מתי?',
    targetHint: 'אפשר תאריך משוער — תמיד אפשר לשנות.',
    outcomeLabel: 'איך זה ייראה כשתגיע לשם? (משפט אחד, לא חובה)',
    outcomePlaceholder: 'לדוגמה: "מתחיל תואר בהנדסה, רגוע מבחינה כלכלית".',
    obstacleLabel: 'מה הכי עלול לעכב אותך?',
    planLine: 'התוכנית שלך למכשול:',
    done: 'בוצע',
    markDone: 'סמן כבוצע',
    nextStep: 'הצעד הבא',
    ofSteps: 'צעדים',
    stepsDone: 'בוצעו',
    allToCal: 'הוסף הכול ליומן',
    toCal: 'ליומן',
    official: 'מידע רשמי',
    calNote: 'נפתח קובץ יומן שמתווסף ליומן גוגל או ליומן של האייפון, עם תזכורת שבוע לפני כל שלב.',
    editTarget: 'שינוי תאריך יעד',
    deletePath: 'מחיקת המסלול',
    deleteConfirm: 'למחוק את המסלול? אי אפשר לשחזר.',
    savedLocal: 'נשמר רק אצלך במכשיר.',
    warnShort: 'הזמן עד היעד קצר — חלק מהשלבים צפופים. שקול תאריך מעט רחוק יותר, או התחל כבר עכשיו.',
    created: 'המסלול שלך מוכן ✓',
    tooLate: 'התאריך שבחרת כבר עבר. בחר תאריך עתידי.'
  };

  // the six goal types the engine builds routes for
  var types = [
    {id: 'degree',   icon: 'cap',       category: 'education', label: 'תואר / לימודים', desc: 'פסיכומטרי, הרשמה, מימון ועד תחילת הלימודים.', goalWord: 'תחילת הלימודים'},
    {id: 'job',      icon: 'briefcase', category: 'work',      label: 'מציאת עבודה',     desc: 'קורות חיים, הכשרה, חיפוש ועבודה מועדפת.', goalWord: 'התחלת העבודה'},
    {id: 'travel',   icon: 'bus',       category: 'life',      label: 'טיול גדול בחו״ל', desc: 'חיסכון, דרכון, ויזות, ביטוח וכרטיסים.',    goalWord: 'היציאה לטיול'},
    {id: 'business', icon: 'award',     category: 'business',  label: 'עסק משלי',        desc: 'רעיון, תוכנית, מימון ופתיחה.',            goalWord: 'פתיחת העסק'},
    {id: 'marriage', icon: 'heart',     category: 'life',      label: 'חתונה',           desc: 'תכנון, תקציב, מימוש הפיקדון וספקים.',     goalWord: 'החתונה'},
    {id: 'money',    icon: 'wallet',    category: 'life',      label: 'סדר בכסף',        desc: 'תקציב, מיצוי זכויות, חובות וחיסכון.',     goalWord: 'תקציב מאוזן'}
  ];

  // shared WOOP obstacle choices → an if-then "implementation intention"
  var obstacles = [
    {id: 'time',    label: 'זמן — קשה לי למצוא זמן',         ifThen: 'אם לא נשאר זמן בשבוע, אז אקבע שעה קבועה ביומן לצעד הבא.'},
    {id: 'money',   label: 'כסף — אין לי מספיק תקציב',       ifThen: 'אם התקציב נתקע, אז אבדוק מימון מהפיקדון, מלגה או זכות שעוד לא מימשתי.'},
    {id: 'know',    label: 'לא יודע מאיפה להתחיל',           ifThen: 'אם אני תקוע, אז אפתח את הצעד הבא במסלול ואעשה רק אותו.'},
    {id: 'motiv',   label: 'מוטיבציה — קשה לי להתמיד',       ifThen: 'אם בא לי לוותר, אז אסמן צעד קטן אחד כבוצע ואזכיר לעצמי למה התחלתי.'},
    {id: 'other',   label: 'משהו אחר',                        ifThen: 'אם משהו יעכב, אז אחזור למסלול ואבחר את הצעד הקטן הבא.'}
  ];

  // per-type situation questions (drive the branches). kind: 'single'
  var questions = {
    degree: [
      {id: 'bagrut', q: 'יש לך תעודת בגרות מלאה?', options: [{v: 'yes', label: 'כן'}, {v: 'partial', label: 'חלקית / חסרות יחידות'}, {v: 'no', label: 'אין'}]},
      {id: 'psychometric', q: 'עשית פסיכומטרי (או פטור/חלופה)?', options: [{v: 'yes', label: 'כן'}, {v: 'no', label: 'עדיין לא'}]}
    ],
    job: [
      {id: 'training', q: 'התפקיד שאתה מכוון אליו דורש קורס או הכשרה?', options: [{v: 'yes', label: 'כן'}, {v: 'no', label: 'לא / לא בטוח'}]}
    ],
    money: [
      {id: 'debt', q: 'יש חוב או אוברדרפט שמעיק עליך?', options: [{v: 'yes', label: 'כן'}, {v: 'no', label: 'לא'}]}
    ],
    travel: [], business: [], marriage: []
  };

  // milestone templates. at: 0=today .. 1=target. branch names map to flags in path-logic.
  var templates = {
    degree: [
      {key: 'explore', at: 0.03, domain: 'education', title: 'בחירת חוג ובדיקת סף קבלה', detail: 'בחר 2–3 חוגים ומוסדות שמעניינים אותך, ובדוק לכל אחד את תנאי הקבלה (בגרות, פסיכומטרי, מיונים).'},
      {key: 'bagrut', at: 0.10, domain: 'education', branch: 'noBagrut', title: 'השלמת בגרויות', detail: 'אם חסרות יחידות או תעודה מלאה — בדוק מסלול השלמה (מכינה, בית ספר ערב או מבחני בגרות למבוגרים) שמתאים לסף של החוג.'},
      {key: 'psychoReg', at: 0.14, domain: 'education', branch: 'noPsycho', title: 'הרשמה לקורס הכנה לפסיכומטרי', detail: 'אם צריך פסיכומטרי — הירשם לקורס הכנה והצב תאריך יעד לבחינה. אפשר לממן קורס הכנה מהפיקדון.', url: HACHVANA},
      {key: 'psychoExam', at: 0.32, domain: 'education', branch: 'noPsycho', title: 'מועד בחינת הפסיכומטרי', detail: 'קבע את מועד הבחינה במרכז הארצי לבחינות (נייט). שים לב למועד שהציון יספיק עד ההרשמה למוסד.', url: NITE},
      {key: 'apply', at: 0.55, domain: 'education', title: 'הרשמה למוסדות', detail: 'הגש מועמדות לחוגים שבחרת. מועדי ההרשמה משתנים בין מוסדות — בדוק אותם מוקדם כדי לא לפספס.'},
      {key: 'funding', at: 0.62, domain: 'money', title: 'סידור מימון הלימודים', detail: 'הגש בקשה לשימוש בפיקדון ללימודים, בדוק זכאות ל"ממדים ללימודים", וחפש מלגות (אגף, מוסד, קרנות). מתחילים מוקדם כי לחלק יש מועדים.', url: HACHVANA},
      {key: 'accept', at: 0.85, domain: 'education', title: 'קבלה, שיבוץ ואישור', detail: 'קיבלת תשובה? אשר מקום, סדר שכר לימוד והסדר תשלום, ובדוק דיור אם צריך.'},
      {key: 'start', at: 1, domain: 'education', title: 'תחילת הלימודים 🎓', detail: 'הגעת. שבוע ראשון — הכר את דקאנט הסטודנטים; שם יש מלגות והקלות נוספות למשוחררים.'}
    ],
    job: [
      {key: 'target', at: 0.05, domain: 'work', title: 'הגדרת התחום והתפקיד', detail: 'בחר 1–2 תחומים שמתאימים לך. אפשר להיעזר ב"אבחון הכישורים" ובשיחה עם המלווה באתר.'},
      {key: 'cv', at: 0.15, domain: 'work', title: 'קורות חיים מוכנים', detail: 'בנה קורות חיים נקיים — אפשר דרך "בניית קורות חיים" באתר, שמתרגם את השירות לשפה אזרחית.'},
      {key: 'training', at: 0.30, domain: 'work', branch: 'needTraining', title: 'קורס או הכשרה מקצועית', detail: 'אם התפקיד דורש הסמכה — בחר קורס במוסד מוכר. אפשר לממן הכשרה מקצועית מהפיקדון.', url: HACHVANA},
      {key: 'preferred', at: 0.38, domain: 'work', title: 'בדיקת "עבודה מועדפת"', detail: 'אם העבודה בענף מאושר, 6 חודשים מלאים (כ-150 ימי עבודה) בתוך 24 חודש מהשחרור מזכים במענק. בדוק אם זה מתאים לך.', url: BTL},
      {key: 'search', at: 0.55, domain: 'work', title: 'חיפוש והגשת מועמדות', detail: 'הגש באופן קבוע, עקוב אחרי מה שהגשת, והיעזר ברשת הקשרים — חברים מהצבא, מרכז צעירים, קבוצות בתחום.'},
      {key: 'interview', at: 0.82, domain: 'work', title: 'ראיונות והכנה', detail: 'התכונן לשאלות נפוצות וספר על התפקיד בצבא בשפה אזרחית. אפשר לתרגל ב"סימולטור הראיון" באתר.'},
      {key: 'start', at: 1, domain: 'work', title: 'התחלת העבודה 💼', detail: 'התקבלת. בדוק תלוש ראשון, זכויות עובד ונקודות זיכוי בטופס 101.'}
    ],
    travel: [
      {key: 'decide', at: 0.05, domain: 'life', title: 'יעד ותקופה', detail: 'בחר לאן ולכמה זמן. זה קובע את התקציב, הוויזות והחיסונים.'},
      {key: 'budget', at: 0.15, domain: 'money', title: 'יעד חיסכון לטיול', detail: 'חשב כמה הטיול יעלה והצב יעד חיסכון חודשי. שים לב: טיול אינו אחת המטרות המאושרות של הפיקדון, אז מתוכננים עליו מחיסכון עצמי.'},
      {key: 'preferred', at: 0.25, domain: 'work', title: 'תזמון מול זכויות השחרור', detail: 'אם תכננת עבודה מועדפת או דמי אבטלה — בדוק שהטיול לא פוגע בחלון הזמן שלהן (למשל 6 חודשי עבודה בתוך 24 חודש).', url: BTL},
      {key: 'passport', at: 0.4, domain: 'life', title: 'דרכון בתוקף', detail: 'ודא שהדרכון בתוקף לפחות חצי שנה אחרי החזרה. אם צריך — חדש אותו מוקדם ברשות האוכלוסין.', url: GOV},
      {key: 'visa', at: 0.55, domain: 'life', title: 'ויזות וחיסונים', detail: 'בדוק לכל יעד אם צריך ויזה ואילו חיסונים מומלצים (לשכת הבריאות / טיפת חלב למטייל).'},
      {key: 'insurance', at: 0.8, domain: 'life', title: 'ביטוח נסיעות', detail: 'סדר ביטוח נסיעות שמכסה את מה שאתה מתכנן (טרקים, ספורט אתגרי וכו׳).'},
      {key: 'booking', at: 0.9, domain: 'life', title: 'כרטיסים והזמנות', detail: 'הזמן טיסות ולינה ראשונה. שמור עותקים דיגיטליים של כל המסמכים.'},
      {key: 'depart', at: 1, domain: 'life', title: 'יוצאים לדרך ✈️', detail: 'בדרך! השאר פרטי קשר וביטוח אצל מישהו בבית.'}
    ],
    business: [
      {key: 'idea', at: 0.05, domain: 'business', title: 'גיבוש הרעיון', detail: 'נסח במשפט מה אתה מוכר, למי, ולמה דווקא ממך. בדוק אם יש ביקוש אמיתי.'},
      {key: 'plan', at: 0.25, domain: 'business', title: 'תוכנית עסקית', detail: 'בנה תוכנית פשוטה: הוצאות, הכנסות צפויות ונקודת איזון. אפשר לקבל ליווי חינם במרכז צעירים ובאגף.'},
      {key: 'funding', at: 0.45, domain: 'money', title: 'מימון', detail: 'אפשר לממש פיקדון לפתיחת עסק או להרחבתו, ולבדוק קרנות הלוואה לעצמאים צעירים ומשוחררים.', url: HACHVANA},
      {key: 'register', at: 0.65, domain: 'business', title: 'רישום והתנהלות מול רשויות', detail: 'פתח תיק (עוסק פטור/מורשה) ברשות המסים, והסדר ביטוח לאומי. רואה חשבון או ייעוץ במרכז צעירים יכוונו אותך.'},
      {key: 'marketing', at: 0.85, domain: 'business', title: 'שיווק ולקוחות ראשונים', detail: 'הקם נוכחות בסיסית (עמוד, המלצות) והשג את הלקוחות הראשונים — הם המשוב החשוב ביותר.'},
      {key: 'open', at: 1, domain: 'business', title: 'פותחים את העסק 🚀', detail: 'יצאת לדרך. עקוב אחרי ההכנסות וההוצאות מהיום הראשון.'}
    ],
    marriage: [
      {key: 'plan', at: 0.05, domain: 'life', title: 'תאריך, סגנון ותקציב', detail: 'קבעו יחד תאריך, גודל וסגנון, ומסגרת תקציב. זה הבסיס לכל השאר.'},
      {key: 'save', at: 0.2, domain: 'money', title: 'יעד חיסכון', detail: 'פרקו את התקציב ליעד חיסכון חודשי עד התאריך.'},
      {key: 'deposit', at: 0.3, domain: 'money', title: 'מימוש הפיקדון לנישואין', detail: 'נישואין הם אחת המטרות המאושרות של הפיקדון — אפשר להגיש בקשה דרך האזור האישי.', url: HACHVANA},
      {key: 'venue', at: 0.5, domain: 'life', title: 'אולם וספקים', detail: 'סגרו אולם, קייטרינג וספקים עיקריים. כדאי להשוות הצעות ולסגור מוקדם את המבוקשים.'},
      {key: 'invites', at: 0.8, domain: 'life', title: 'הזמנות וסידורים אחרונים', detail: 'רשימת מוזמנים, הזמנות, לוח הושבה ותיאומים אחרונים.'},
      {key: 'wedding', at: 1, domain: 'life', title: 'מזל טוב 💍', detail: 'היום הגדול. תיהנו — התכנון עבד.'}
    ],
    money: [
      {key: 'map', at: 0.1, domain: 'money', title: 'מיפוי הכנסות והוצאות', detail: 'כתוב כמה נכנס וכמה יוצא בחודש. אפשר להיעזר ב"מתכנן התקציב" באתר. בלי זה אי אפשר לתכנן.'},
      {key: 'rights', at: 0.25, domain: 'money', title: 'מיצוי זכויות השחרור', detail: 'ודא שקיבלת את מענק השחרור, ובדוק פטורים (ארנונה, ביטוח לאומי) ונקודות זיכוי במס — זה כסף שמגיע לך.', url: HACHVANA},
      {key: 'debt', at: 0.35, domain: 'money', branch: 'hasDebt', title: 'טיפול בחוב / אוברדרפט', detail: 'מפים את החובות לפי ריבית, ומתחילים מהיקר ביותר. אפשר לבקש פריסה או איחוד בבנק.'},
      {key: 'emergency', at: 0.55, domain: 'money', title: 'קרן חירום', detail: 'יעד ראשון: חיסכון שמכסה כ-3 חודשי הוצאות, בצד, לשעת צורך.'},
      {key: 'save', at: 0.8, domain: 'money', title: 'חיסכון והשקעה בסיסית', detail: 'הפקדה חודשית קבועה, אפילו קטנה. בדוק אפשרויות חיסכון פשוטות ובטוחות לפני השקעה.'},
      {key: 'balanced', at: 1, domain: 'money', title: 'תקציב מאוזן ויציב 💪', detail: 'הגעת לשליטה: יודע כמה נכנס, כמה יוצא, ויש כרית ביטחון.'}
    ]
  };

  return {ui: ui, types: types, obstacles: obstacles, questions: questions, templates: templates};
});
