/* path-copy.he.js — "המסלול שלי" content (Hebrew).
 * Method: WOOP for the questionnaire + duration-based scheduling — every step
 * carries a realistic length (weeks), the engine lays them end to end, and the
 * APP proposes how long the whole route takes (the soldier doesn't guess a date).
 * Each step can open a real tool in the app via `go` (an in-app page id).
 * Milestone: { key, title, detail, domain, weeks, at?, go?, actionLabel?, url?, branch? }.
 * UMD so Node tests can require it. */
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
    emptyTitle: 'לאן אתה רוצה להגיע?',
    emptyLead: 'בחר מטרה, וענה על כמה שאלות קצרות. אני אבנה לך מסלול אמיתי — צעד אחרי צעד, עם זמנים ריאליים וכלים שפותחים בלחיצה.',
    emptyCta: 'נתחיל במטרה הראשונה',
    addCta: 'מטרה חדשה',
    manyNote: 'אפשר לנהל כמה מטרות במקביל — כל אחת עם המסלול שלה.',
    recommended: 'מומלץ לך',
    fromSignup: 'לפי מה שסימנת בהרשמה, סימנתי לך כמה מטרות מראש — אפשר לשנות.',
    pickTitle: 'מה המטרות שלך?',
    pickLead: 'אפשר לבחור כמה — נבנה מסלול לכל אחת.',
    pickContinue: 'המשך',
    multiTitle: 'כמה דברים, ונצא לדרך',
    multiLead: 'אותן העדפות יחולו על כל המסלולים שבחרת. אפשר לכוונן כל אחד בנפרד אחר כך.',
    multiBuild: 'בנה את המסלולים',
    helpTitle: 'לא בטוח? האתר יעזור לך לבחור',
    helpLead: 'הכלים האלה באתר ממקדים אותך — ואז נחזור לבנות את המסלול.',
    connectedTitle: 'מחובר לפרופיל שלך',
    depositEst: 'פיקדון משוער לניצול',
    grantEst: 'מענק שחרור משוער',
    seeDeposit: 'מתכנן הפיקדון',
    seeRights: 'כל מה שמגיע לי',
    back: 'חזרה',
    next: 'הבא',
    build: 'בנה לי את המסלול',
    // questionnaire
    situationTitle: 'ספר לי קצת על המצב שלך, ואתאים את המסלול בדיוק אליך',
    outcomeLabel: 'איך זה ייראה כשתגיע לשם? (משפט אחד, לא חובה)',
    outcomePlaceholder: 'לדוגמה: "מתחיל תואר, רגוע מבחינה כלכלית".',
    obstacleLabel: 'מה הכי עלול לעכב אותך בדרך? (אפשר לבחור אחד)',
    paceLabel: 'באיזה קצב אתה רוצה להתקדם?',
    // suggestion screen
    suggestTitle: 'הנה ההצעה שלי',
    suggestLead: 'לפי מה שסיפרת, ככה נראה מסלול הגיוני:',
    aboutTime: 'בערך',
    months: 'חודשים',
    month: 'חודש',
    weeks: 'שבועות',
    targetApprox: 'יעד משוער',
    stepsCount: 'שלבים',
    retune: 'אפשר לכוונן את הקצב — והזמנים יתעדכנו.',
    haveDeadline: 'יש לי תאריך יעד מדויק',
    deadlineLabel: 'תאריך היעד שלך',
    buildNow: 'מעולה, בנה את המסלול',
    // roadmap
    nextAction: 'הצעד הבא שלך',
    openNext: 'פתיחת המסלול',
    seeFullPath: 'כל המסלול',
    stepOf: 'צעד {n} מתוך {t}',
    planLine: 'כשנהיה קשה:',
    done: 'בוצע',
    markDone: 'סמן כבוצע',
    undo: 'בטל',
    allToCal: 'כל המסלול ליומן',
    toCal: 'ליומן',
    official: 'מידע רשמי',
    openTool: 'פתח',
    calNote: 'נפתח קובץ יומן שמתווסף ליומן גוגל או ליומן האייפון, עם תזכורת שבוע לפני כל שלב.',
    editTarget: 'שינוי קצב / יעד',
    deletePath: 'מחיקה',
    deleteConfirm: 'למחוק את המסלול? אי אפשר לשחזר.',
    savedLocal: 'נשמר רק אצלך במכשיר.',
    warnTight: 'התאריך שבחרת צפוף למסלול כזה — דחסתי את השלבים, אבל שקול להקדים את ההתחלה.',
    created: 'המסלול שלך מוכן ✓',
    tooLate: 'התאריך שבחרת כבר עבר. בחר תאריך עתידי.',
    overviewNext: 'מה הכי דחוף עכשיו',
    allDone: 'הגעת ליעד',
    late: 'באיחור',
    behind: 'קצת פיגרת? אין בעיה. אפשר לסדר מחדש את התאריכים מהיום.',
    catchUp: 'עדכן אותי להיום',
    momentum: 'השלמת {d} מתוך {t} צעדים במסע שלך',
    momentumDone: 'סיימת את כל הצעדים. כל הכבוד',
    // integrated journey
    combinedCta: 'המסע המשולב שלי',
    combinedTitle: 'המסע המשולב שלך',
    combinedLead: 'שזרתי את כל המטרות שלך לרצף אחד חכם, לפי מה שהכי עובד אחרי השחרור.',
    combinedWhy: 'למה בסדר הזה',
    insDegTrip: 'סידרתי שתעשה את הפסיכומטרי לפני הטיול הגדול, כך שתחזור רגוע ותספיק להירשם לתואר. שנת הלימודים מתחילה באוקטובר.',
    insMoneyFirst: 'קודם מסדרים כסף ועבודה, כדי לצאת לדרך עם ראש שקט ותקציב מוכן.',
    insSequence: 'הסדר בנוי לפי מסלול החיים שמוכר אחרי הצבא: קודם לסדר את הבסיס, ואז המטרות הגדולות.',
    // small lines in the screens
    datesUpdated: 'עדכנתי את התאריכים ✓',
    calAdded: 'נוסף ליומן ✓',
    calFailed: 'לא ניתן לייצא יומן בדפדפן הזה.',
    youAreHere: 'אתה כאן',
    start: 'התחלה',
    wellDone: 'כל הכבוד על הדרך',
    goalsActive1: ' מטרה פעילה',
    goalsActiveN: ' מטרות פעילות',
    combinedSub: 'רצף חכם אחד לכל המטרות',
    moneySub: 'מענק ופיקדון — איך לחלק נכון',
    pathsReady: ' מסלולים מוכנים ✓',
    pacePrefix: 'קצב: ',
    goalWordMap: { degree: 'לימודים', business: 'עסק', marriage: 'נישואין' }
  };

  var types = [
    {id: 'degree',   icon: 'cap',       category: 'education', label: 'תואר / לימודים', desc: 'מהתחום המתאים ועד תחילת הלימודים.', goalWord: 'תחילת הלימודים'},
    {id: 'job',      icon: 'briefcase', category: 'work',      label: 'מציאת עבודה',     desc: 'קו״ח, הכשרה, חיפוש ועבודה מועדפת.', goalWord: 'התחלת העבודה'},
    {id: 'travel',   icon: 'bus',       category: 'life',      label: 'טיול גדול בחו״ל', desc: 'חיסכון, דרכון, ויזות וכרטיסים.',    goalWord: 'היציאה לטיול'},
    {id: 'business', icon: 'award',     category: 'business',  label: 'עסק משלי',        desc: 'רעיון, תוכנית, מימון ופתיחה.',      goalWord: 'פתיחת העסק'},
    {id: 'marriage', icon: 'heart',     category: 'life',      label: 'חתונה',           desc: 'תכנון, תקציב, פיקדון וספקים.',      goalWord: 'החתונה'},
    {id: 'money',    icon: 'wallet',    category: 'life',      label: 'סדר בכסף',        desc: 'תקציב, זכויות, חובות וחיסכון.',     goalWord: 'תקציב יציב'}
  ];

  var obstacles = [
    {id: 'time',  label: 'זמן — קשה לי למצוא זמן',   ifThen: 'אם לא נשאר זמן השבוע, אז אשריין שעה קבועה ביומן לצעד הבא.'},
    {id: 'money', label: 'כסף — התקציב מעיק',         ifThen: 'אם התקציב נתקע, אז אבדוק מימון מהפיקדון, מלגה או זכות שעוד לא מימשתי.'},
    {id: 'know',  label: 'לא יודע מאיפה להתחיל',     ifThen: 'אם אני תקוע, אז אפתח את הצעד הבא ואעשה רק אותו — כלום מעבר לזה.'},
    {id: 'motiv', label: 'מוטיבציה — קשה להתמיד',     ifThen: 'אם בא לי לוותר, אז אסמן צעד קטן אחד כבוצע ואזכיר לעצמי למה התחלתי.'},
    {id: 'other', label: 'משהו אחר (לא ברשימה)',                  ifThen: 'אם משהו יעכב, אז אחזור למסלול ואבחר את הצעד הקטן הבא.'}
  ];

  // pace scales every step's length
  var paces = [
    {id: 'relaxed', label: 'רגוע', note: 'בנחת, בלי לחץ — המסלול ייקח יותר זמן', factor: 1.4},
    {id: 'normal',  label: 'מאוזן', note: 'קצב רגיל שאפשר להחזיק לאורך זמן', factor: 1.0},
    {id: 'focused', label: 'מהיר', note: 'הרבה צעדים בכל שבוע — מסיימים מוקדם יותר', factor: 0.72}
  ];

  // tools in the app that help the soldier decide, when he answers "I don't know"
  var helpTools = {
    degree: [{go: 'fieldquiz', label: 'איזה תחום מתאים לי'}, {go: 'profile', label: 'אבחון החוזקות שלי'}, {go: 'studypaths', label: 'מסלולי לימוד'}],
    job: [{go: 'profile', label: 'אבחון החוזקות שלי'}, {go: 'fieldquiz', label: 'איזה תחום מתאים לי'}, {go: 'cv', label: 'בניית קורות חיים'}]
  };

  var questions = {
    degree: [
      {id: 'direction', q: 'יש לך כבר תחום שאתה רוצה ללמוד? (למשל מחשבים, כלכלה, סיעוד)', why: 'לפי זה נבנה את השלבים — בחירת מוסד, תנאי קבלה ומלגות.', helpTools: helpTools.degree,
        options: [{v: 'yes', label: 'כן, אני יודע'}, {v: 'some', label: 'יש לי כיוון כללי'}, {v: 'no', label: 'עדיין לא — עזרו לי', help: true}]},
      {id: 'bagrut', q: 'יש לך תעודת בגרות מלאה?', why: 'רוב התארים דורשים בגרות מלאה. בלעדיה המסלול יתחיל במכינה או בהשלמת בחינות.', options: [{v: 'yes', label: 'כן, בגרות מלאה'}, {v: 'partial', label: 'חלקית — חסרות לי בחינות'}, {v: 'no', label: 'אין לי בגרות'}]},
      {id: 'psychometric', q: 'עשית כבר את המבחן הפסיכומטרי? (או שיש לך פטור / מסלול חלופי)', why: 'זה מבחן הכניסה לאוניברסיטאות. אם עוד לא — נוסיף למסלול זמן הכנה.', options: [{v: 'yes', label: 'כן, עשיתי / יש לי פטור'}, {v: 'no', label: 'עוד לא'}]}
    ],
    job: [
      {id: 'direction', q: 'אתה יודע איזו עבודה אתה מחפש?', why: 'גם כיוון כללי מספיק — לפיו נבנה את השלבים: קורות חיים, הכשרה וראיונות.', helpTools: helpTools.job,
        options: [{v: 'yes', label: 'כן, אני יודע'}, {v: 'some', label: 'יש לי כיוון כללי, לא משרה מסוימת'}, {v: 'no', label: 'עדיין לא — עזרו לי', help: true}]},
      {id: 'training', q: 'העבודה שאתה רוצה דורשת קורס או הכשרה קודם?', why: 'אם כן, נוסיף למסלול שלב הכשרה — חלק מהקורסים ממומנים לחיילים משוחררים.', options: [{v: 'yes', label: 'כן, צריך הכשרה'}, {v: 'no', label: 'לא / לא בטוח'}]}
    ],
    money: [
      {id: 'debt', q: 'יש לך כרגע חוב או מינוס בבנק שמעיק עליך?', why: 'אם כן, המסלול יתחיל בסידור החוב — יש לזה ליווי חינמי ודיסקרטי.', options: [{v: 'yes', label: 'כן, יש חוב או מינוס'}, {v: 'no', label: 'לא'}]}
    ],
    travel: [], business: [], marriage: []
  };

  // which goal types can be funded from the discharge deposit (for the profile suggestion)
  var depositGoals = {degree: true, business: true, marriage: true};

  // map the goals the soldier already picked at sign-up (goals.selected) to path types,
  // so "המסלול שלי" opens already knowing what they care about
  var onboardingGoalMap = {
    study: 'degree', bagrut_psy: 'degree', job: 'job', big_trip: 'travel',
    business: 'business', marriage: 'marriage', money_order: 'money', fast_money: 'money'
  };

  // weeks = realistic length of the step; go = in-app page to open; actionLabel = the verb
  var templates = {
    degree: [
      {key: 'explore', weeks: 3, domain: 'education', go: 'fieldquiz', actionLabel: 'איזה תחום מתאים לי', title: 'בחירת תחום וחוג', detail: 'תתחיל מהשאלה החשובה — מה מעניין אותך ובמה אתה טוב. הכלי באתר עוזר למקד תחום, ומשם בודקים 2–3 חוגים ואת סף הקבלה שלהם.'},
      {key: 'bagrut', weeks: 20, domain: 'education', branch: 'noBagrut', go: 'studypaths', actionLabel: 'מסלולי השלמה', title: 'השלמת בגרויות', detail: 'אם חסרות יחידות — בודקים מסלול השלמה (מכינה, בית ספר ערב או בגרות למבוגרים) שעונה על הסף של החוג שבחרת.'},
      {key: 'psychoReg', weeks: 2, domain: 'education', branch: 'noPsycho', go: 'psychometric', actionLabel: 'מתכנן הפסיכומטרי', title: 'תכנון הפסיכומטרי', detail: 'קובעים מועד בחינה שמשאיר זמן ללמוד, ונרשמים לקורס הכנה. אפשר לממן קורס הכנה מהפיקדון.', url: HACHVANA},
      {key: 'psychoExam', weeks: 12, domain: 'education', branch: 'noPsycho', go: 'psychometric', actionLabel: 'מתכנן הפסיכומטרי', title: 'לימוד ומבחן הפסיכומטרי', detail: 'תקופת לימוד מרוכזת עד הבחינה במרכז הארצי (נייט). שים לב שהציון יספיק עד ההרשמה למוסד.', url: NITE},
      {key: 'apply', weeks: 4, domain: 'education', go: 'studypaths', actionLabel: 'מסלולי לימוד', title: 'הרשמה למוסדות', detail: 'מגישים מועמדות לחוגים שבחרת. מועדי ההרשמה משתנים בין מוסדות — בדוק מוקדם כדי לא לפספס.'},
      {key: 'funding', weeks: 3, domain: 'money', go: 'deposit', actionLabel: 'מתכנן הפיקדון', title: 'סידור מימון', detail: 'מפעילים את הפיקדון ללימודים, בודקים "ממדים ללימודים" ומחפשים מלגות. מתחילים מוקדם — לחלקן יש מועדי הגשה.', url: HACHVANA},
      {key: 'accept', weeks: 6, domain: 'education', title: 'קבלה, שיבוץ והסדר תשלום', detail: 'קיבלת תשובה? אשר מקום, הסדר שכר לימוד, ובדוק דיור אם צריך.'},
      {key: 'start', weeks: 0, domain: 'education', title: 'תחילת הלימודים', detail: 'הגעת. בשבוע הראשון — גש לדקאנט הסטודנטים; שם יש מלגות והקלות נוספות למשוחררים.'}
    ],
    job: [
      {key: 'target', weeks: 2, domain: 'work', go: 'profile', actionLabel: 'אבחון החוזקות שלי', title: 'הגדרת כיוון', detail: 'מתחילים מלהבין מה החוזקות שלך ואיזה תפקיד מתאים. אבחון החוזקות באתר ממקד את זה תוך כמה דקות.'},
      {key: 'cv', weeks: 2, domain: 'work', go: 'cv', actionLabel: 'בניית קורות חיים', title: 'קורות חיים מוכנים', detail: 'בונים קו״ח נקיים שמתרגמים את השירות לשפה אזרחית — הכלי באתר עושה בדיוק את זה.'},
      {key: 'training', weeks: 16, domain: 'work', branch: 'needTraining', go: 'studypaths', actionLabel: 'מסלולי הכשרה', title: 'קורס או הכשרה', detail: 'אם התפקיד דורש הסמכה — בוחרים קורס במוסד מוכר. אפשר לממן הכשרה מקצועית מהפיקדון.', url: HACHVANA},
      {key: 'preferred', weeks: 1, domain: 'work', url: BTL, actionLabel: 'מידע רשמי', title: 'בדיקת "עבודה מועדפת"', detail: 'אם העבודה בענף מאושר, 6 חודשים מלאים (כ-150 ימי עבודה) בתוך 24 חודש מהשחרור מזכים במענק. בדוק אם זה מתאים לך.'},
      {key: 'search', weeks: 6, domain: 'work', title: 'חיפוש והגשות', detail: 'מגישים בקביעות, עוקבים אחרי מה שהוגש, ומפעילים את הרשת — חברים מהצבא, מרכז צעירים, קבוצות בתחום.'},
      {key: 'interview', weeks: 4, domain: 'work', go: 'interviewsim', actionLabel: 'סימולטור ראיון', title: 'ראיונות', detail: 'מתכוננים לשאלות הנפוצות ולומדים לספר על התפקיד הצבאי בשפה אזרחית. הסימולטור באתר נותן לתרגל בלי לחץ.'},
      {key: 'start', weeks: 0, domain: 'work', title: 'התחלת העבודה', detail: 'התקבלת. בדוק תלוש ראשון, זכויות עובד ונקודות זיכוי בטופס 101.'}
    ],
    travel: [
      {key: 'decide', weeks: 2, domain: 'life', title: 'יעד ותקופה', detail: 'בוחרים לאן ולכמה זמן — זה קובע את התקציב, הוויזות והחיסונים.'},
      {key: 'budget', weeks: 4, domain: 'money', go: 'budgetplan', actionLabel: 'מתכנן התקציב', title: 'יעד חיסכון לטיול', detail: 'מחשבים כמה הטיול יעלה ומציבים יעד חודשי. שים לב: טיול אינו מטרה מאושרת של הפיקדון — חוסכים אליו מכסף עצמי.'},
      {key: 'preferred', weeks: 1, domain: 'work', url: BTL, actionLabel: 'מידע רשמי', title: 'תזמון מול זכויות השחרור', detail: 'אם תכננת עבודה מועדפת או דמי אבטלה — ודא שהטיול לא פוגע בחלון הזמן שלהן.'},
      {key: 'passport', weeks: 3, domain: 'life', url: GOV, actionLabel: 'רשות האוכלוסין', title: 'דרכון בתוקף', detail: 'הדרכון צריך להיות בתוקף לפחות חצי שנה אחרי החזרה. אם צריך — מחדשים מוקדם.'},
      {key: 'visa', weeks: 3, domain: 'life', title: 'ויזות וחיסונים', detail: 'בודקים לכל יעד אם צריך ויזה ואילו חיסונים מומלצים (לשכת הבריאות).'},
      {key: 'insurance', weeks: 1, domain: 'life', go: 'insurance', actionLabel: 'מדריך הביטוחים', title: 'ביטוח נסיעות', detail: 'מסדרים ביטוח שמכסה את מה שאתה מתכנן (טרקים, ספורט אתגרי וכו׳).'},
      {key: 'booking', weeks: 2, domain: 'life', title: 'כרטיסים והזמנות', detail: 'מזמינים טיסות ולינה ראשונה, ושומרים עותקים דיגיטליים של המסמכים.'},
      {key: 'depart', weeks: 0, domain: 'life', title: 'יוצאים לדרך', detail: 'בדרך. השאר פרטי קשר וביטוח אצל מישהו בבית.'}
    ],
    business: [
      {key: 'idea', weeks: 3, domain: 'business', title: 'גיבוש הרעיון', detail: 'מנסחים במשפט מה מוכרים, למי ולמה דווקא ממך — ובודקים ביקוש אמיתי.'},
      {key: 'plan', weeks: 5, domain: 'business', title: 'תוכנית עסקית', detail: 'תוכנית פשוטה: הוצאות, הכנסות צפויות ונקודת איזון. אפשר ליווי חינם במרכז צעירים ובאגף.'},
      {key: 'funding', weeks: 4, domain: 'money', go: 'deposit', actionLabel: 'מתכנן הפיקדון', title: 'מימון', detail: 'אפשר לממש פיקדון לפתיחת עסק, ולבדוק קרנות הלוואה לעצמאים צעירים ומשוחררים.', url: HACHVANA},
      {key: 'register', weeks: 3, domain: 'business', title: 'רישום מול הרשויות', detail: 'פותחים תיק (עוסק פטור/מורשה) ברשות המסים ומסדירים ביטוח לאומי.'},
      {key: 'marketing', weeks: 4, domain: 'business', title: 'שיווק ולקוחות ראשונים', detail: 'נוכחות בסיסית והלקוחות הראשונים — הם המשוב הכי חשוב.'},
      {key: 'open', weeks: 0, domain: 'business', title: 'פותחים את העסק', detail: 'יצאת לדרך. עקוב אחרי ההכנסות וההוצאות מהיום הראשון.'}
    ],
    marriage: [
      {key: 'plan', weeks: 4, domain: 'life', title: 'תאריך, סגנון ותקציב', detail: 'קובעים יחד תאריך, גודל וסגנון, ומסגרת תקציב — הבסיס לכל השאר.'},
      {key: 'save', weeks: 10, domain: 'money', go: 'budgetplan', actionLabel: 'מתכנן התקציב', title: 'יעד חיסכון', detail: 'מפרקים את התקציב ליעד חודשי עד התאריך.'},
      {key: 'deposit', weeks: 2, domain: 'money', go: 'deposit', actionLabel: 'מתכנן הפיקדון', title: 'מימוש הפיקדון לנישואין', detail: 'נישואין הם מטרה מאושרת של הפיקדון — מגישים בקשה דרך האזור האישי.', url: HACHVANA},
      {key: 'venue', weeks: 6, domain: 'life', title: 'אולם וספקים', detail: 'סוגרים אולם, קייטרינג וספקים עיקריים. משווים הצעות וסוגרים מוקדם את המבוקשים.'},
      {key: 'invites', weeks: 8, domain: 'life', title: 'הזמנות וסידורים אחרונים', detail: 'רשימת מוזמנים, הזמנות, הושבה ותיאומים אחרונים.'},
      {key: 'wedding', weeks: 0, domain: 'life', title: 'מזל טוב', detail: 'היום הגדול. תיהנו — התכנון עבד.'}
    ],
    money: [
      {key: 'map', weeks: 1, domain: 'money', go: 'budgetplan', actionLabel: 'מתכנן התקציב', title: 'מיפוי הכנסות והוצאות', detail: 'כותבים כמה נכנס וכמה יוצא. מתכנן התקציב באתר עושה את זה בכמה דקות — בלי זה אי אפשר לתכנן.'},
      {key: 'rights', weeks: 2, domain: 'money', go: 'total', actionLabel: 'כל מה שמגיע לי', title: 'מיצוי זכויות השחרור', detail: 'ודא שקיבלת את המענק, ובדוק פטורים (ארנונה, ביטוח לאומי) ונקודות זיכוי — זה כסף שמגיע לך.', url: HACHVANA},
      {key: 'debt', weeks: 8, domain: 'money', branch: 'hasDebt', title: 'טיפול בחוב / אוברדרפט', detail: 'ממפים את החובות לפי ריבית ומתחילים מהיקר. אפשר לבקש פריסה או איחוד בבנק.'},
      {key: 'emergency', weeks: 12, domain: 'money', title: 'קרן חירום', detail: 'יעד ראשון: חיסכון שמכסה כ-3 חודשי הוצאות, בצד, לשעת צורך.'},
      {key: 'save', weeks: 8, domain: 'money', title: 'חיסכון קבוע', detail: 'הפקדה חודשית קבועה, אפילו קטנה. בדוק אפשרויות חיסכון פשוטות ובטוחות.'},
      {key: 'balanced', weeks: 0, domain: 'money', title: 'תקציב יציב', detail: 'הגעת לשליטה: יודע כמה נכנס, כמה יוצא, ויש כרית ביטחון.'}
    ]
  };

  // ---- standalone money helper: splitting the grant + deposit wisely ----
  var moneyCopy = {
    navTitle: 'חלוקת הכסף',
    title: 'איך לחלק נכון את הכסף שלך',
    lead: 'עם השחרור מחכים לך שני סכומים נפרדים. הם מתנהגים אחרת לגמרי — וחבל לבזבז. הנה חלוקה חכמה.',
    noData: 'עוד לא חישבנו לך את הסכומים. אפשר לראות הערכה במתכנן הפיקדון, ואז לחזור לכאן.',
    estimateLabel: 'משוער',
    estimateNote: 'הסכומים כאן משוערים לפי סוג ומשך השירות שלך, וצמודים למדד (משתנים מחודש לחודש). המספר המדויק מופיע באזור האישי באתר האגף והקרן לחיילים משוחררים.',
    planNote: 'זו הצעה להתנעה — לא כלל מחייב. התאם את החלוקה למצב שלך.',
    grantTitle: 'מענק שחרור',
    grantTag: 'כסף חופשי',
    grantDesc: 'נכנס לחשבון הבנק בלי תנאים, לכל מטרה. בדרך כלל תוך 60 יום (לבודדים — מקדמה תוך כשבועיים). בלי תוכנית מראש הוא נוטה להיעלם תוך חודשים.',
    depositTitle: 'פיקדון אישי',
    depositTag: 'למטרות מאושרות',
    depositDesc: 'ב-5 השנים הראשונות משוחרר רק מול מטרה מוכרת בחוק. אחרי 5 שנים עובר אוטומטית לבנק וזמין לכל מטרה. מימוש רק בישראל.',
    approvedTitle: 'מה הפיקדון מממן',
    approved: ['לימודים / השכלה גבוהה', 'הכשרה מקצועית', 'שיעורי נהיגה', 'רכישת דירה או קרקע', 'פתיחת עסק', 'נישואין'],
    planTitle: 'הצעת חלוקה בשבילך',
    fromGrant: 'מתוך המענק (חופשי)',
    fromDeposit: 'מתוך הפיקדון (למטרה)',
    emergency: 'קרן חירום',
    emergencyWhy: 'כרית ביטחון (בערך 3 חודשי הוצאות). נקודת פתיחה — התאם לעצמך.',
    flexible: 'גמיש — טיול, הוצאות פתיחה או חיסכון',
    flexibleWhy: 'מה שנשאר מהמענק, לפי מה שחשוב לך.',
    toGoalWhy: 'מכוון למטרה שסימנת (מטרה מאושרת של הפיקדון).',
    tipsTitle: 'כללים ששווים כסף',
    tips: [
      'נקודות זיכוי במס ל-36 החודשים שאחרי השחרור: 2 נקודות למי ששירת 23 חודשים ומעלה (22 לחיילות), נקודה אחת ל-12–23 חודשים. ודא שמימשת (טופס 101).',
      'אל תיקח הלוואה מהבנק כנגד הפיקדון — זה הכסף שלך ממילא, ותשלם ריבית מיותרת.',
      'נצל את הפיקדון למטרה בתוך 5 שנים; אחרי 5 שנים הוא משתחרר לכל מטרה ממילא.',
      'אל תערבב בין השניים: אל תתכנן הוצאות על כסף שעדיין סגור בפיקדון.'
    ],
    openDeposit: 'מתכנן הפיקדון',
    openBudget: 'מתכנן התקציב',
    openRights: 'כל מה שמגיע לי',
    fromSignupMoney: 'התאמתי את ההצעה למטרות שסימנת.'
  };

  return {ui: ui, types: types, obstacles: obstacles, paces: paces, questions: questions, templates: templates, helpTools: helpTools, depositGoals: depositGoals, onboardingGoalMap: onboardingGoalMap, money: moneyCopy};
});
