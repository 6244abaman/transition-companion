/*
 * benefits-registry.js — window.TCBenefits
 * A unified, structured registry of everything a discharged IDF soldier may be
 * entitled to: rights, grants, the deposit, tax, housing, transport, health,
 * scholarships, mechina, courses, programs, preferred work, local benefits.
 *
 * This is PUBLIC reference data, not personal data. The personal profile stays
 * on the device (TCProfile). The matcher runs on-device and returns what fits
 * THIS person, with the reason, so nothing personal ever leaves the phone.
 *
 * HONESTY RULES (this is an app for soldiers — wrong info is harmful):
 *  - Never invent an amount, a date or an eligibility rule. `amount`/`timing`
 *    carry a value only when it is verified, with `verified` (date) + `source`.
 *    Unverified specifics stay null and the UI shows "כדאי לבדוק".
 *  - The matcher reuses TCProfile.derived().maybe (the app's authoritative
 *    eligibility flags) where one exists; otherwise it evaluates the structured
 *    `elig` tags and biases toward "check", never a false "you qualify".
 *
 * To grow the registry: add entries to ITEMS (with a real source), extend the
 * category list, don't change the matcher. Every new frontend file must also be
 * added to scripts/build-review.cjs, the Windows host list and the <script>
 * tags in indexH.html / index.html.
 */
(function (root) {
  'use strict';
  function T(he, en) { return { he: he, en: en }; }
  var CHECKED = '2026-11-27';
  var HACHVANA = 'https://www.hachvana.mod.gov.il/';

  // Category metadata: id → {title, icon}
  var CATS = [
    { id: 'money', title: T('כסף ומענקים', 'Money & grants'), icon: 'banknote' },
    { id: 'tax', title: T('מסים והחזרים', 'Tax & refunds'), icon: 'percent' },
    { id: 'housing', title: T('דיור', 'Housing'), icon: 'house' },
    { id: 'transport', title: T('תחבורה', 'Transport'), icon: 'bus' },
    { id: 'health', title: T('בריאות וביטוח', 'Health & insurance'), icon: 'shield' },
    { id: 'study', title: T('לימודים ומימון', 'Studies & funding'), icon: 'cap' },
    { id: 'scholarship', title: T('מלגות', 'Scholarships'), icon: 'star' },
    { id: 'course', title: T('קורסים והכשרות', 'Courses & training'), icon: 'bulb' },
    { id: 'work', title: T('עבודה ותעסוקה', 'Work & employment'), icon: 'briefcase' },
    { id: 'local', title: T('הטבות מקומיות', 'Local benefits'), icon: 'person' },
    { id: 'support', title: T('ליווי ותמיכה', 'Guidance & support'), icon: 'heart' }
  ];

  /* ---- the registry ---- amount/timing null unless verified. elig tags:
     everyone | serviceType:[] | certificate:[] | groups:[] (any match) |
     periphery:true | reservist:true | living:[] | withinYears:n |
     needBased:true | study:true | localityDependent:true | maybe:'<derived key>' */
  var ITEMS = [
    // ---- core rights / money ----
    { id: 'discharge_grant', cat: 'money', title: T('מענק שחרור', 'Discharge grant'),
      desc: T('כסף חופשי שמגיע אוטומטית לחשבון, בדרך כלל עד 60 יום מהשחרור. הסכום לפי סוג השירות ואורכו.', 'Free money paid automatically, usually within 60 days of discharge. Amount depends on service type and length.'),
      source: { name: T('האגף לחיילים משוחררים ומילואים', 'Division for Discharged Soldiers and Reserves'), url: HACHVANA + 'GrantAndDeposit/Pages/Grant.aspx' }, verified: CHECKED,
      elig: { maybe: 'grantByLength', serviceType: null }, tool: 'total',
      reason: T('מגיע לכל מי ששירת לפחות 12 חודשים', 'For everyone who served at least 12 months') },
    { id: 'personal_deposit', cat: 'money', title: T('פיקדון אישי', 'Personal deposit'),
      desc: T('כסף שנצבר לך במשך השירות. ב-5 השנים הראשונות – ל-6 המטרות המאושרות: לימודים אקדמיים ופסיכומטרי; קורסים והכשרה מקצועית; פתיחת עסק; לימודי נהיגה; נישואין; רכישת דירה, בית או קרקע לבנייה. אחרי 5 שנים היתרה עוברת לחשבון הבנק.', 'Money saved for you during service. In the first 5 years – for the 6 approved purposes: academic studies and the psychometric exam; courses and vocational training; opening a business; driving lessons; marriage; buying a flat, house or building plot. After 5 years the balance goes to your bank account.'),
      source: { name: T('האגף לחיילים משוחררים ומילואים', 'Division for Discharged Soldiers and Reserves'), url: HACHVANA + 'GrantAndDeposit/DepositUpTo5/Pages/default.aspx' }, verified: CHECKED,
      elig: { everyone: true }, tool: 'deposit',
      reason: T('לכל משוחרר יש פיקדון אישי', 'Every discharged soldier has a deposit') },
    { id: 'tax_credit_points', cat: 'tax', title: T('נקודות זיכוי במס', 'Tax credit points'),
      desc: T('משוחררים מקבלים נקודות זיכוי נוספות למשך תקופה אחרי השחרור. לא מגיע אוטומטית — צריך למלא טופס 101 אצל המעסיק.', 'Discharged soldiers get extra tax credit points for a period. Not automatic — fill form 101 with your employer.'),
      source: { name: T('כל זכות (לפי רשות המסים)', 'Kol Zchut (per the Tax Authority)'), url: 'https://www.kolzchut.org.il/he/%D7%A0%D7%A7%D7%95%D7%93%D7%95%D7%AA_%D7%96%D7%99%D7%9B%D7%95%D7%99_%D7%9E%D7%9E%D7%A1_%D7%94%D7%9B%D7%A0%D7%A1%D7%94_%D7%9C%D7%97%D7%99%D7%99%D7%9C%D7%99%D7%9D_%D7%9E%D7%A9%D7%95%D7%97%D7%A8%D7%A8%D7%99%D7%9D_%D7%95%D7%9E%D7%A1%D7%99%D7%99%D7%9E%D7%99_%D7%A9%D7%99%D7%A8%D7%95%D7%AA_%D7%9C%D7%90%D7%95%D7%9E%D7%99-%D7%90%D7%96%D7%A8%D7%97%D7%99' }, verified: CHECKED,
      elig: { everyone: true, note: 'work' }, tool: 'payslip',
      reason: T('מגיע לכל משוחרר שעובד — דרך טופס 101', 'For every discharged soldier who works — via form 101') },
    { id: 'tax_refund', cat: 'tax', title: T('החזר מס', 'Tax refund'),
      desc: T('אם עבדת ולא נוצלו נקודות הזיכוי, ייתכן שמגיע לך החזר מס על שנים אחורה.', 'If you worked and the credit points were not applied, you may be owed a refund for past years.'),
      source: { name: T('רשות המסים', 'Israel Tax Authority'), url: 'https://www.gov.il/he/departments/israel_tax_authority' }, verified: CHECKED,
      elig: { maybe: 'taxRefund' },
      reason: T('ייתכן שמגיע לך אם עבדת ולא הגשת טופס 101', 'May apply if you worked without filing form 101') },
    { id: 'arnona', cat: 'housing', title: T('פטור מארנונה', 'Arnona exemption'),
      desc: T('פטור מארנונה לחודשים הראשונים אחרי השחרור (עד כ-4 חודשים), על דירה בבעלות או בשכירות. מבקשים ברשות המקומית.', 'Arnona exemption for the first months after discharge (up to ~4 months), on an owned or rented home. Apply at your municipality.'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%A4%D7%98%D7%95%D7%A8_%D7%9E%D7%90%D7%A8%D7%A0%D7%95%D7%A0%D7%94_%D7%9C%D7%97%D7%99%D7%99%D7%9C%D7%99%D7%9D_%D7%91%D7%A9%D7%99%D7%A8%D7%95%D7%AA_%D7%97%D7%95%D7%91%D7%94_%D7%95%D7%97%D7%99%D7%99%D7%9C%D7%99%D7%9D_%D7%9E%D7%A9%D7%95%D7%97%D7%A8%D7%A8%D7%99%D7%9D' }, verified: CHECKED,
      elig: { maybe: 'arnona', living: ['rent', 'own'] },
      reason: T('כי יש לך דירה והשתחררת לאחרונה', 'Because you have a home and were recently discharged') },
    { id: 'public_transport_free', cat: 'transport', title: T('נסיעות חינם בתחבורה ציבורית', 'Free public transport'),
      desc: T('נסיעות חינם בתחבורה הציבורית למשך 12 חודשים מהשחרור. מעדכנים את פרופיל הרב-קו.', 'Free public transport for 12 months from discharge. Update your Rav-Kav profile.'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%A0%D7%A1%D7%99%D7%A2%D7%94_%D7%97%D7%99%D7%A0%D7%9D_%D7%91%D7%AA%D7%97%D7%91%D7%95%D7%A8%D7%94_%D7%A6%D7%99%D7%91%D7%95%D7%A8%D7%99%D7%AA_%D7%9C%D7%97%D7%99%D7%99%D7%9C%D7%99%D7%9D_%D7%9E%D7%A9%D7%95%D7%97%D7%A8%D7%A8%D7%99%D7%9D' }, verified: CHECKED,
      elig: { withinYears: 1 },
      reason: T('תקף ל-12 חודשים מהשחרור', 'Valid for 12 months from discharge') },
    { id: 'bituach_leumi_exemption', cat: 'health', title: T('פטור מדמי ביטוח לאומי', 'National Insurance exemption'),
      desc: T('מי שעוד לא עובד פטור מתשלום דמי ביטוח לאומי בחודשים הראשונים אחרי השחרור.', 'If you are not yet working, you are exempt from National Insurance payments in the first months after discharge.'),
      source: { name: T('ביטוח לאומי', 'Bituach Leumi'), url: 'https://www.btl.gov.il/Insurance/National%20Insurance/Pages/%D7%9E%D7%99%20%D7%A4%D7%98%D7%95%D7%A8%20%D7%9E%D7%AA%D7%A9%D7%9C%D7%95%D7%9D%20%D7%93%D7%9E%D7%99%20%D7%91%D7%99%D7%98%D7%95%D7%97%20%D7%9C%D7%90%D7%95%D7%9E%D7%99.aspx' }, verified: CHECKED,
      elig: { maybe: 'niExemption' },
      reason: T('כי עדיין אינך עובד, בחודשים הראשונים אחרי השחרור', 'Because you are not yet working, in the first months after discharge') },
    { id: 'unemployment', cat: 'work', title: T('דמי אבטלה', 'Unemployment benefit'),
      desc: T('מי שסיים שירות ומחפש עבודה עשוי להיות זכאי לדמי אבטלה דרך לשכת התעסוקה. יש כללים על תקופת אכשרה ועבודה מועדפת.', 'Those who finished service and are job-seeking may be eligible for unemployment via the Employment Service. Rules on qualifying period and preferred work apply.'),
      source: { name: T('ביטוח לאומי', 'Bituach Leumi'), url: 'https://www.btl.gov.il/benefits/Unemployment/Pages/default.aspx' }, verified: CHECKED,
      elig: { maybe: 'employmentServiceStep' },
      reason: T('כי סימנת חיפוש עבודה', 'Because you marked that you are job-seeking') },
    { id: 'preferred_work', cat: 'work', title: T('מענק עבודה מועדפת', 'Preferred-work grant'),
      desc: T('מי שעובד 6 חודשים מלאים (כ-150 ימי עבודה) בענף מאושר, בתוך 24 חודשים מהשחרור, זכאי למענק. חלון התביעה עד 42 חודשים.', 'Working 6 full months (~150 workdays) in an approved sector, within 24 months of discharge, earns a grant. Claim window up to 42 months.'),
      source: { name: T('ביטוח לאומי', 'Bituach Leumi'), url: 'https://www.btl.gov.il/benefits/Demobilized_Soldier/Pages/default.aspx' }, verified: CHECKED,
      elig: { serviceType: ['combat', 'support', 'other'], note: 'work' }, tool: 'total',
      reason: T('בתנאי שתעבוד בענף מאושר — שווה לבדוק', 'If you work in an approved sector — worth checking') },
    { id: 'hatzdaa', cat: 'support', title: T('אבחון תעסוקתי והכוונה', 'Career assessment & guidance'),
      desc: T('ליווי והכוונה תעסוקתית חינם למשוחררים, כולל אבחון ותוכנית אישית, דרך האגף ומרכזי הצעירים.', 'Free career guidance and assessment for discharged soldiers, including a personal plan, via the Fund and youth centers.'),
      source: { name: T('האגף לחיילים משוחררים ומילואים', 'Division for Discharged Soldiers and Reserves'), url: HACHVANA }, verified: CHECKED,
      elig: { maybe: 'hatzdaa' },
      reason: T('זמין בשנים הראשונות אחרי השחרור', 'Available in the first years after discharge') },

    // ---- studies: funding ----
    { id: 'mimadim', cat: 'study', title: T('ממדים ללימודים', 'Mimadim (Uniform to Studies)'),
      desc: T('מכסה עד כ-85% משכר הלימוד בכל שנה, ובשנה האחרונה השלמה לכ-100%. ממאי 2026 אפשר לשלב עם מיל-GO.', 'Covers up to ~85% of tuition each year, topped up to ~100% in the final year. Since May 2026 combinable with Mil-GO.'),
      source: { name: T('האגף לחיילים משוחררים ומילואים', 'Division for Discharged Soldiers and Reserves'), url: HACHVANA + 'MainEducation/HachvanaScholarship/Pages/UniformToStudies.aspx' }, verified: CHECKED,
      timing: T('פעם בשנה באזור האישי (תשפ"ז: 8.11.2026 – 31.8.2027)', 'Once a year in the personal area (2026-27: 8 Nov 2026 – 31 Aug 2027)'),
      elig: { maybe: 'mimadim', study: true },
      reason: T('לוחמים עם תעודת כבוד-זהב, או תעודת כבוד וגם: בודדים, עולים, ערבים/דרוזים/צ\'רקסים או תשמ"ש. לא למסיימי שירות לאומי.', 'Combat soldiers with a gold honour certificate, or an honour certificate plus: lone soldiers, olim, Arab/Druze/Circassian or Tashmash. Not for national-service graduates.') },
    { id: 'milgo', cat: 'study', title: T('מיל-GO (המל"ג)', 'Mil-GO (CHE)'),
      desc: T('מלגה לפי מצב סוציו-אקונומי בארבע מדרגות: 5,000 / 7,500 / 10,000 / 12,480 ₪, לתואר ראשון ולמכינות.', 'Need-based grant in four tiers: 5,000 / 7,500 / 10,000 / 12,480 ₪, for a bachelor degree or mechina.'),
      source: { name: T('המל"ג / משרד החינוך', 'CHE / Ministry of Education'), url: 'https://che.org.il/scholarships/milgo/' }, verified: CHECKED,
      elig: { study: true, needBased: true },
      reason: T('לפי מצב סוציו-אקונומי — שווה לבדוק בזמן הלימודים', 'By socio-economic status — worth checking if you study') },

    // ---- scholarships (migrated, verified 27 Nov) ----
    { id: 'yiud44', cat: 'scholarship', title: T('ייעוד 44, לומדים בפריפריה', 'Yiud 44, studying in the periphery'),
      desc: T('סיוע ללימודים במוסד שנמצא באזור עדיפות לאומית (לפי מיקום המוסד, לא מקום המגורים). בלי התנדבות.', 'Aid for studying at an institution in a national-priority area (by the institution\'s location, not where you live). No volunteering.'),
      source: { name: T('כל זכות (מידע האגף)', 'Kol Zchut (Division info)'), url: HACHVANA + 'MainEducation/HachvanaScholarship/Pages/Perypheria44.aspx' }, verified: CHECKED,
      elig: { study: true, localityDependent: true },
      reason: T('אם המוסד שבו תלמד נמצא באזור עדיפות — שווה לבדוק', 'If your institution is in a priority area — worth checking') },
    { id: 'yiud45', cat: 'scholarship', title: T('ייעוד 45, תושבי פריפריה', 'Yiud 45, periphery residents'),
      desc: T('סיוע במימון שנה א\' לתואר למי שגר באזור סיוע.', 'Help funding the first year of a degree for those living in a support area.'),
      source: { name: T('כל זכות (מידע האגף)', 'Kol Zchut (Division info)'), url: 'https://www.kolzchut.org.il/he/%D7%9E%D7%99%D7%9E%D7%95%D7%9F_%D7%95%D7%A1%D7%99%D7%95%D7%A2_%D7%91%D7%9C%D7%99%D7%9E%D7%95%D7%93%D7%99%D7%9D' }, verified: CHECKED,
      elig: { periphery: true, study: true },
      reason: T('כי סימנת שאתה גר באזור עדיפות לאומית', 'Because you marked that you live in a national-priority area') },
    { id: 'yiud46', cat: 'scholarship', title: T('ייעוד 46, בוגרי מכינה מהפריפריה', 'Yiud 46, mechina graduates from the periphery'),
      desc: T('עד 50% משכר הלימוד (מקסימום כ-6,008.5 ₪ בתשפ"ו) לשלוש שנים, נכנס לפיקדון. דורש מכינה במימון האגף וכתובת באזור עדיפות 5 מתוך 6 השנים שלפני הלימודים.', 'Up to 50% of tuition (max ~6,008.5₪ in 5786) for three years, into the deposit. Needs a fund-funded mechina and a priority-area address for 5 of the 6 years before studies.'),
      source: { name: T('האגף לחיילים משוחררים ומילואים', 'Division for Discharged Soldiers and Reserves'), url: HACHVANA + 'MainEducation/HachvanaScholarship/Pages/Perypheria46.aspx' }, verified: CHECKED,
      elig: { periphery: true, study: true },
      reason: T('לבוגרי מכינה מאזור עדיפות — אם זה המצב אצלך, שווה לבדוק', 'For mechina graduates from a priority area — if that\'s you, worth checking') },
    { id: 'impact', cat: 'scholarship', title: T('IMPACT! (ידידי צה"ל)', 'IMPACT! (FIDF)'),
      desc: T('מלגה לכל שנת לימוד ועוד ליווי, עם כ-130 שעות התנדבות בשנה.', 'A scholarship for each study year plus mentoring, with ~130 volunteer hours a year.'),
      source: { name: 'FIDF IMPACT!', url: 'https://fidfimpact.org/%D7%90%D7%95%D7%93%D7%95%D7%AA/' }, verified: CHECKED,
      timing: T('בדרך כלל 1 במרץ – 31 במאי', 'Usually 1 March – 31 May'),
      elig: { maybe: 'impact', serviceType: ['combat', 'support'], study: true, needBased: true },
      reason: T('ללוחמים ותומכי לחימה לפי מצב סוציו-אקונומי', 'For combat and combat-support by socio-economic need') },
    { id: 'heseg', cat: 'scholarship', title: T('קרן הישג (HESEG)', 'HESEG Foundation'),
      desc: T('מלגת שכר לימוד וקיום לאורך כל התואר.', 'Tuition and living support for the whole degree.'),
      source: { name: T('קרן הישג', 'HESEG'), url: 'https://www.heseg.com' }, verified: CHECKED,
      timing: T('בדרך כלל 1 במרץ – סוף יוני', 'Usually 1 March – end of June'),
      elig: { groups: ['lone'], study: true, withinYears: 2 },
      reason: T('לחיילים בודדים, בדרך כלל עד שנתיים מהשחרור', 'For lone soldiers, usually within 2 years of discharge') },
    { id: 'degree_credit_points', cat: 'tax', title: T('נקודות זיכוי במס אחרי תואר', 'Tax credit points after a degree'),
      desc: T('מי שסיים תואר ראשון בישראל זכאי לנקודות זיכוי ממס הכנסה בשנים שאחרי סיום הלימודים (תעודת מקצוע כמו הנדסאי מזכה גם היא — בוחרים אחת). מבקשים דרך טופס 101 אצל המעסיק או טופס 119.', 'Finishing a bachelor\'s degree in Israel gives income-tax credit points in the years after you finish (a vocational certificate like practical engineer also qualifies — you pick one). Claim via Form 101 at work or Form 119.'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/נקודות_זיכוי_ממס_הכנסה_בגין_תואר_ראשון' }, verified: '2026-12-01',
      elig: { study: true }, tool: 'taxcalc',
      reason: T('למי שלומד לתואר — כסף ששווה לזכור כשמתחילים לעבוד', 'If you\'re studying for a degree — money to remember once you start working') },
    { id: 'dira_behanaha', cat: 'housing', title: T('דירה בהנחה (משרד הבינוי)', 'Discounted-apartment program (Ministry of Construction)'),
      desc: T('הגרלות לדירות במחיר מופחת למי שאין לו דירה — במסלולים מחיר למשתכן, מחיר מטרה, מחיר מופחת ודירה להשכיר. רוכשים בפריפריה עשויים לקבל גם מענק, ומשרתי מילואים פעילים קיבלו עדיפות בהגרלות האחרונות.', 'Lotteries for reduced-price apartments for people without a home — buyer-price, target-price, reduced-price and rent tracks. Periphery buyers may also get a grant, and active reservists were given priority in recent lotteries.'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%9E%D7%97%D7%99%D7%A8_%D7%9E%D7%98%D7%A8%D7%94' }, verified: '2026-12-01',
      elig: { localityDependent: true },
      reason: T('אם דירה משלך על הפרק — שווה להירשם להגרלות', 'If you\'re thinking about your own place — worth registering for the lotteries') },
    { id: 'reservist_land_discount', cat: 'housing', title: T('הנחה למילואימניקים ברכישת קרקע', 'Land-purchase discount for reservists'),
      desc: T('חיילי מילואים זכאים להנחה חד־פעמית ברכישת קרקע למגורים מרשות מקרקעי ישראל, בהתאם לתנאים (לפי כל זכות — עד 150,000 ₪).', 'Reservists are entitled to a one-time discount when buying residential land from the Israel Land Authority, subject to conditions (per Kol Zchut — up to ₪150,000).'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/הנחה_לחייל_מילואים_ברכישת_קרקע_למגורים' }, verified: '2026-12-01',
      elig: { reservist: true },
      reason: T('למשרתי מילואים ששוקלים לבנות או לקנות — הנחה משמעותית', 'If you serve in the reserves and are thinking of building or buying — a significant discount') },
    { id: 'gov_student_loan', cat: 'study', title: T('הלוואות ממשלתיות לסטודנטים', 'Government student loans'),
      desc: T('משרד החינוך מעמיד הלוואות ללימודים אקדמיים בתנאים נוחים, חלקן עם מרכיב מענק. מגישים אונליין.', 'The Ministry of Education offers favorable student loans for academic studies, some with a grant component. Apply online.'),
      source: { name: T('משרד החינוך', 'Ministry of Education'), url: 'https://students.education.gov.il/towards-academic-studies/loan' }, verified: '2026-12-01',
      elig: { study: true },
      reason: T('למי שלומד וצריך מימון נוח — מסלול ממשלתי', 'If you\'re studying and need affordable funding — a government track') },
    { id: 'keren_or', cat: 'scholarship', title: T('קרן אור', 'Keren Or'),
      desc: T('תוכנית ללימודי תואר ראשון לצעירים מרקע כלכלי וחברתי קשה, כולל ליווי ומלגה. לרוב דור ראשון להשכלה גבוהה.', 'A first-degree program for young people from a difficult economic and social background, with mentoring and a scholarship. Usually first-generation to higher education.'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%A1%D7%99%D7%95%D7%A2_%D7%9C%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D' }, verified: null,
      elig: { needBased: true, study: true },
      reason: T('לדור ראשון להשכלה מרקע קשה — ליווי ומלגה', 'If you\'re first-gen to higher education from a hard background — mentoring and a scholarship') },
    { id: 'ogen', cat: 'money', title: T('עוגן — אשראי חברתי וליווי פיננסי', 'Ogen — social credit & financial coaching'),
      desc: T('קבוצה פיננסית־חברתית ללא כוונת רווח שמנגישה הלוואות בתנאים הוגנים (כולל ללא ריבית) וליווי פיננסי ליחידים, משקי בית ועסקים קטנים — גם למי שהבנקים מסרבים לו.', 'A nonprofit financial-social group providing fair-terms loans (including interest-free) and financial coaching to individuals, households and small businesses — including people banks turn away.'),
      source: { name: T('קבוצת עוגן', 'Ogen Group'), url: 'https://www.ogen.org' }, verified: '2026-12-01',
      elig: { everyone: true }, tool: 'budgetplan',
      reason: T('אם צריך הלוואה הוגנת או ליווי כספי — חלופה לבנקים', 'If you need a fair loan or money coaching — an alternative to the banks') },
    { id: 'psifas', cat: 'course', title: T('קרן פסיפס ישראלי', 'Psifas Israeli Foundation'),
      desc: T('סיוע לרכישת מקצוע לצורך פרנסה — מימון הכשרות וקורסים מקצועיים לאנשים במצוקה כלכלית.', 'Help acquiring a profession for a livelihood — funding vocational training and courses for people in financial hardship.'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%A1%D7%99%D7%95%D7%A2_%D7%9C%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D' }, verified: null,
      elig: { needBased: true },
      reason: T('למי שרוצה מקצוע ויש קושי כלכלי — שווה לבדוק', 'If you want a vocation and money is tight — worth checking') },
    { id: 'jewish_agency_sch', cat: 'scholarship', title: T('מלגות הסוכנות היהודית', 'Jewish Agency scholarships'),
      desc: T('יחידת המלגות של הסוכנות היהודית מסייעת לעולים, ללומדים מהפריפריה החברתית־כלכלית, לבוגרי כפרי עליית הנוער ועוד.', 'The Jewish Agency scholarship unit helps new immigrants, students from the socio-economic periphery, Youth Aliyah village graduates and more.'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%A1%D7%99%D7%95%D7%A2_%D7%9C%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D' }, verified: null,
      elig: { needBased: true, study: true },
      reason: T('לעולים ולסטודנטים מהפריפריה — מסלול נוסף', 'If you\'re an immigrant or from the periphery and studying — another track') },
    { id: 'yedidut_toronto', cat: 'scholarship', title: T('ידידות טורונטו — מלגות לחרדים', 'Yedidut Toronto — Haredi scholarships'),
      desc: T('עמותה המסייעת במלגות לסטודנטים חרדים, כדי להרחיב השכלה ותעסוקה בחברה החרדית. חלק מקואליציית קרן קציר.', 'A nonprofit helping with scholarships for Haredi students, to broaden education and employment in the Haredi community. Part of the Katzir coalition.'),
      source: { name: T('ידידות טורונטו / כל זכות', 'Yedidut Toronto / Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%A1%D7%99%D7%95%D7%A2_%D7%9C%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D' }, verified: null,
      elig: { groups: ['haredi'], study: true },
      reason: T('לסטודנטים מהציבור החרדי — עוד מקור מלגות', 'If you\'re Haredi and studying — another scholarship source') },
    { id: 'pais_scholarships', cat: 'scholarship', title: T('מלגות מפעל הפיס להשכלה גבוהה', 'Mifal HaPais higher-education scholarships'),
      desc: T('מלגות שכר לימוד לסטודנטים, לרוב בשיטת matching עם ארגוני מלגות ורשויות, בדרך כלל בתמורה להתנדבות בקהילה. מתפרסמות דרך המוסד והארגונים השותפים.', 'Tuition scholarships for students, usually matched with scholarship organizations and municipalities, generally in return for community volunteering. Published through your institution and partner organizations.'),
      source: { name: T('מפעל הפיס – אתר המלגות', 'Mifal HaPais scholarships site'), url: '' }, verified: null,   // link failed TLS in the 1 Dec check — hidden until a working page is confirmed
      elig: { study: true },
      reason: T('לסטודנטים — אחת מתוכניות המלגות הגדולות בארץ', 'If you\'re studying — one of the country\'s largest scholarship programs') },
    { id: 'gruss', cat: 'scholarship', title: T('קרן גרוס', 'Gruss Foundation'),
      desc: T('עד 10,000 ₪, מהשנה השנייה, אם מומשו לפחות 6,000 ₪ מהפיקדון ואין מימון ממשלתי/ממדים. לפחות 12 שעות לימוד בשבוע, עד 5 שנים מהשחרור.', 'Up to 10,000₪, from the second year, if at least 6,000₪ of the deposit was redeemed and you get no government/Mimadim funding. 12+ study hours a week, within 5 years.'),
      source: { name: T('קרן גרוס', 'Gruss Foundation'), url: 'https://www.gruss.org.il' }, verified: CHECKED,
      elig: { groups: ['lone', 'oleh', 'minority', 'ethiopian', 'haredi'], study: true, withinYears: 5 },
      reason: T('לבודדים, פריפריה, יוצאי אתיופיה, חרדים ובני מיעוטים', 'For lone soldiers, periphery, Ethiopian-Israelis, Haredim and minorities') },
    { id: 'mashpiim', cat: 'scholarship', title: T('משפיעים בלימודים (קרן רוטשילד)', 'Mashpi\'im BaLimudim (Rothschild)'),
      desc: T('מלגת קיום בנוסף למימון שכר הלימוד (12,000 ₪ בתשפ"ז).', 'A living stipend on top of tuition funding (12,000 ₪ in 5787, 2026–27).'),
      source: { name: T('קרן רוטשילד, יחד למען החייל, האגף', 'Rothschild Foundation, Yachad, the Division'), url: HACHVANA + 'MainEducation/HachvanaScholarship/Pages/mashpim.aspx' }, verified: CHECKED,
      timing: T('3.11.2026 – 31.12.2026', '3 Nov – 31 Dec 2026'),
      elig: { maybe: 'mashpiim', study: true },
      reason: T('ללוחמים ותומכי לחימה עם תעודת הצטיינות, ואוכלוסיות מיוחדות', 'For combat/support with an honour badge, and special populations') },
    { id: 'atidim', cat: 'scholarship', title: T('עתידים לתעשייה ולהייטק', 'Atidim for Industry & High-Tech'),
      desc: T('למתחילים שנה א\' בהנדסה, מדעי המחשב והמדעים המדויקים, עם שילוב בתעשייה.', 'For first-year students in engineering, CS and exact sciences, with a path into industry.'),
      source: { name: T('עמותת עתידים', 'Atidim'), url: 'https://atidim.org/program/taasya/' }, verified: CHECKED,
      elig: { periphery: true, study: true },
      reason: T('לפריפריה חברתית/גיאוגרפית, עדיפות לבודדים ומשוחררים', 'For the social/geographic periphery, priority to lone and discharged soldiers') },
    { id: 'heznek', cat: 'scholarship', title: T('הזנק לאקדמיה', 'Hazanek LaAkademya'),
      desc: T('שנים א\' ו-ב\' בלבד (חוץ מרפואה), במוסדות מוכרים, לפריפריה חברתית/גיאוגרפית, אוכלוסיות מגוונות, נפגעי מלחמה ומפונים.', 'First and second year only (except medicine), at recognized institutions, for the social/geographic periphery, diverse populations, war-affected and evacuees.'),
      source: { name: T('עמותת הזנק לעתיד', 'Hazanek LeAtid'), url: 'https://heznek.org/' }, verified: CHECKED,
      timing: T('1.6.2026 – 31.12.2026', '1 Jun – 31 Dec 2026'),
      elig: { periphery: true, study: true },
      reason: T('לפריפריה ולאוכלוסיות מגוונות בשנים א\'–ב\'', 'For the periphery and diverse populations in years 1–2') },
    { id: 'institution_sch', cat: 'scholarship', title: T('מלגות מוסד הלימודים', 'Your institution\'s scholarships'),
      desc: T('בכל אוניברסיטה ומכללה יש מלגות למשוחררים וללוחמים. שואלים בדיקנאט הסטודנטים.', 'Every university and college has scholarships for discharged and combat soldiers. Ask the Dean of Students.'),
      source: { name: '', url: '' }, verified: CHECKED,
      elig: { study: true },
      reason: T('כמעט בכל מוסד יש מלגה למשוחררים — תמיד שווה לשאול', 'Almost every institution has one for discharged soldiers — always worth asking') },

    // ---- courses / training ----
    { id: 'division_courses', cat: 'course', title: T('קורסים מקצועיים של האגף', 'The Fund\'s professional courses'),
      desc: T('האגף ועמותות מפעילים קורסים מקצועיים בהנחה או בחינם למשוחררים — טכנולוגיה, מקצועות טכניים, שיווק ועוד. אפשר גם לממן הכשרה מהפיקדון.', 'The Fund and NGOs run discounted or free professional courses for discharged soldiers — tech, trades, marketing and more. Training can also be funded from the deposit.'),
      source: { name: T('האגף לחיילים משוחררים ומילואים', 'Division for Discharged Soldiers and Reserves'), url: HACHVANA }, verified: CHECKED,
      elig: { everyone: true },
      reason: T('פתוח לכל משוחרר שרוצה להכשיר את עצמו', 'Open to any discharged soldier who wants to train') },
    { id: 'psychometric_prep', cat: 'course', title: T('מימון הכנה לפסיכומטרי', 'Funded psychometric prep'),
      desc: T('אפשר לממן קורס הכנה לפסיכומטרי מהפיקדון האישי.', 'A psychometric prep course can be funded from your personal deposit.'),
      source: { name: T('האגף לחיילים משוחררים ומילואים', 'Division for Discharged Soldiers and Reserves'), url: HACHVANA }, verified: CHECKED,
      elig: { everyone: true, study: true }, tool: 'psychometric',
      reason: T('ממומן מהפיקדון — אם לימודים על הפרק', 'Funded from the deposit — if you\'re aiming for studies') },

    // ---- lone soldier / local ----
    { id: 'lone_extra', cat: 'housing', title: T('זכויות חייל בודד אחרי השחרור', 'Lone-soldier post-discharge rights'),
      desc: T('לחיילים בודדים יש זכויות מורחבות גם אחרי השחרור — סיוע בדיור ובשכירות, ליווי, וחלון זמן ארוך יותר למימוש זכויות.', 'Lone soldiers have extended rights after discharge — housing and rent assistance, guidance, and a longer window to use benefits.'),
      source: { name: T('האגף לחיילים משוחררים ומילואים', 'Division for Discharged Soldiers and Reserves'), url: HACHVANA }, verified: CHECKED,
      elig: { groups: ['lone'] },
      reason: T('כי סימנת שהיית חייל בודד', 'Because you marked that you were a lone soldier') },
    { id: 'lone_rent', cat: 'housing', title: T('סיוע בשכר דירה לחייל בודד', 'Rent assistance for lone soldiers'),
      desc: T('חיילים בודדים משוחררים ששוכרים דירה: עד 1,200 ₪ לחודש למשך 12 חודשים (עד 14,400 ₪), מנובמבר 2026, בשני תשלומים של עד 7,200 ₪. מגישים באזור האישי באתר האגף.', 'Discharged lone soldiers who rent: up to 1,200 ₪ a month for 12 months (up to 14,400 ₪), from November 2026, in two payments of up to 7,200 ₪. Apply in the personal area on the Division\'s site.'),
      source: { name: T('האגף לחיילים משוחררים ומילואים', 'Division for Discharged Soldiers and Reserves'), url: HACHVANA + 'ExtraBenefits/SingleSolders/Pages/Rent.aspx' }, verified: CHECKED,
      elig: { maybe: 'loneRent' },
      reason: T('כי סימנת שירות כבודד/ה ודירה בשכירות', 'Because you are a lone soldier who rents') },
    { id: 'municipal', cat: 'local', title: T('הטבות העירייה ומרכז הצעירים', 'Municipality & youth-center benefits'),
      desc: T('הרבה רשויות מקומיות נותנות לצעירים תושבי המקום מלגות, הנחות וקורסים. מרכז הצעירים עוזר להגיש ולמצוא מה שמגיע במקום מגוריך.', 'Many local authorities give young residents scholarships, discounts and courses. The youth center helps you apply and find what\'s available where you live.'),
      source: { name: '', url: '' }, verified: CHECKED,
      elig: { everyone: true, localityDependent: true }, tool: 'contacts',
      reason: T('תלוי ביישוב שלך — מרכז הצעירים המקומי יודע מה יש', 'Depends on your locality — your local youth center knows what\'s there') },

    // ---- expansion (researched + sourced, Dec 2026) ----
    { id: 'handsai_funding', cat: 'study', title: T('מימון לימודי הנדסאי / טכנאי', 'Funding for practical-engineer / technician studies'),
      desc: T('האגף מממן 90% משכר הלימוד בלימודי הנדסאים וטכנאים, במכללות שמה"ט מכיר ולפי הקריטריונים שלו – לחיילים משוחררים ולמסיימי שירות לאומי-אזרחי עד 5 שנים מסיום השירות (בודדים ומשרתי מילואים פעילים: עד 10). את היתרה אפשר לממן מהפיקדון.', 'The Division funds 90% of tuition for practical-engineer and technician studies at MAHAT-recognised colleges, by its criteria – for discharged soldiers and national-service graduates up to 5 years from the end of service (lone soldiers and active reservists: up to 10). The rest can come from the deposit.'),
      source: { name: T('האגף לחיילים משוחררים ומילואים', 'Division for Discharged Soldiers and Reserves'), url: HACHVANA + 'MainEducation/PracticalEngineer/Pages/PracticalEngScholarship.aspx' }, verified: CHECKED,
      elig: { everyone: true, study: true }, tool: 'studypaths',
      reason: T('פתוח לכל משוחרר שלומד הנדסאי/טכנאי', 'Open to any discharged soldier studying practical engineering/technician') },
    { id: 'mechina_funding', cat: 'study', title: T('מימון מכינה קדם-אקדמית', 'Pre-academic mechina funding'),
      desc: T('סיוע במימון לימודים במכינה קדם-אקדמית לחיילים משוחררים ולמסיימי שירות לאומי-אזרחי.', 'Help funding pre-academic mechina studies for discharged soldiers and national-service graduates.'),
      source: { name: T('האגף לחיילים משוחררים / כל זכות', 'The Division / Kol Zchut'), url: HACHVANA }, verified: CHECKED,
      elig: { everyone: true, study: true }, tool: 'studypaths',
      reason: T('למי שצריך מכינה לפני תואר', 'For those who need a mechina before a degree') },
    { id: 'psychometric_lone', cat: 'course', title: T('החזר קורס פסיכומטרי לחייל בודד', 'Psychometric-course refund for lone soldiers'),
      desc: T('החזר של עד 1,500 ₪ עבור קורס הכנה לפסיכומטרי במכון מוכר על ידי משרד הביטחון. עד 5 שנים מסיום שירות חובה, דרך האזור האישי.', 'A refund of up to 1,500₪ for a psychometric prep course at a Defense-Ministry-recognized institute. Within 5 years of mandatory service, via the personal area.'),
      source: { name: T('כל זכות / האגף', 'Kol Zchut / the Division'), url: 'https://www.kolzchut.org.il/he/%D7%9E%D7%99%D7%9E%D7%95%D7%9F_%D7%A7%D7%95%D7%A8%D7%A1_%D7%94%D7%9B%D7%A0%D7%94_%D7%9C%D7%9E%D7%91%D7%97%D7%9F_%D7%94%D7%A4%D7%A1%D7%99%D7%9B%D7%95%D7%9E%D7%98%D7%A8%D7%99_%D7%9C%D7%97%D7%99%D7%99%D7%9C%D7%99%D7%9D_%D7%9E%D7%A9%D7%95%D7%97%D7%A8%D7%A8%D7%99%D7%9D' }, verified: CHECKED,
      elig: { groups: ['lone'], withinYears: 5 }, tool: 'psychometric',
      reason: T('כי היית חייל בודד — החזר עד 1,500 ₪, עד 5 שנים מהשחרור', 'Because you were a lone soldier — up to 1,500₪, within 5 years of discharge') },
    { id: 'hitech_training', cat: 'course', title: T('הכשרות הייטק בסבסוד האגף', 'Subsidized hi-tech training'),
      desc: T('האגף מסבסד הכשרות למגוון תפקידים בהייטק, כמסלול כניסה מהיר לתעשייה.', 'The Fund subsidizes training for a range of hi-tech roles, as a fast route into the industry.'),
      source: { name: T('האגף לחיילים משוחררים ומילואים', 'Division for Discharged Soldiers and Reserves'), url: HACHVANA }, verified: CHECKED,
      elig: { everyone: true },
      reason: T('פתוח למשוחררים שמכוונים להייטק', 'Open to discharged soldiers aiming for hi-tech') },
    { id: 'behatzdaa_club', cat: 'local', title: T('מועדון "בהצדעה" וכרטיס הטבות', 'BeHatzda\'a benefits club & card'),
      desc: T('מועדון הטבות חינמי (דרך כרטיס אשראי max ייעודי, ללא דמי כרטיס) עם הנחות בתרבות, פנאי, תיירות, צרכנות ושירותים פיננסיים. החברות ללא תשלום, והזכאות נמשכת עד 3 שנים מהשחרור.', 'A free benefits club (via a dedicated max credit card, no card fees) with discounts in culture, leisure, tourism, consumer and financial services. Free membership, eligibility for up to 3 years from discharge.'),
      source: { name: T('האגף לחיילים משוחררים / כל זכות', 'The Division / Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%9E%D7%95%D7%A2%D7%93%D7%95%D7%9F_%D7%91%D7%94%D7%A6%D7%93%D7%A2%D7%94' }, verified: CHECKED,
      elig: { withinYears: 3 },
      reason: T('למשתחררים בכבוד, עד 3 שנים מהשחרור', 'For honorably discharged, up to 3 years from discharge') },
    { id: 'housing_ministry_rent', cat: 'housing', title: T('סיוע שכר דירה ממשרד הבינוי', 'Rent assistance from the Ministry of Construction'),
      desc: T('משרד הבינוי והשיכון נותן סיוע בשכר דירה ליחידים מעוטי הכנסה (עד כ-95% משכר הדירה, בכפוף לתנאים ולקריטריונים ליישוב). חיילים בודדים ועולים עשויים לקבל תוספת.', 'The Ministry of Construction gives rent assistance to low-income singles (up to ~95% of the rent, subject to conditions and per-locality criteria). Lone soldiers and new immigrants may get an addition.'),
      source: { name: T('משרד הבינוי / כל זכות', 'Ministry of Construction / Kol Zchut'), url: 'https://www.gov.il/he/service/rental_assistance_for_singles' }, verified: CHECKED,
      elig: { needBased: true, living: ['rent'] },
      reason: T('לשוכרי דירה בעלי הכנסה נמוכה — שווה לבדוק', 'If you rent and are low-income — worth checking') },
    { id: 'security_discounts', cat: 'local', title: T('הנחות לכוחות הביטחון', 'Security-forces discounts'),
      desc: T('עסקים רבים (תרבות, פנאי, ספורט, מסעדות, אטרקציות) מציעים הנחות למשרתים ומשוחררים. מחפשים "הטבה לכוחות הביטחון" או דרך מועדון בהצדעה.', 'Many businesses (culture, leisure, sport, restaurants, attractions) offer discounts for serving and discharged soldiers. Look for "security-forces benefit" or go through the BeHatzda\'a club.'),
      source: { name: T('בהצדעה / כל זכות', 'BeHatzda\'a / Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%9E%D7%95%D7%A2%D7%93%D7%95%D7%9F_%D7%91%D7%94%D7%A6%D7%93%D7%A2%D7%94' }, verified: CHECKED,
      elig: { reservist: true },
      reason: T('הנחות רחבות שזמינות למשוחררים ברחבי הארץ', 'Broad discounts available to discharged soldiers nationwide') },
    { id: 'perach', cat: 'scholarship', title: T('מלגת פר"ח', 'Perach scholarship'),
      desc: T('מלגה בשווי של כ-7,000–10,000 ₪ תמורת חונכות לימודית או רגשית לילדים ובני נוער. לא תלויה בסוג השירות.', 'A scholarship of about 7,000–10,000₪ in exchange for academic or emotional mentoring of children and youth. Not tied to service type.'),
      source: { name: T('פרויקט פר"ח', 'Perach Project'), url: 'https://www.perach.org.il' }, verified: CHECKED,
      elig: { study: true },
      reason: T('פתוח לסטודנטים שמוכנים לחנוך — לא תלוי בסוג השירות', 'Open to students willing to mentor — not tied to service type') },
    { id: 'tene', cat: 'scholarship', title: T('מלגת טנא (מל"ג / אלומה)', 'Tene scholarship (CHE / Aluma)'),
      desc: T('סיוע כלכלי לסטודנטים בוגרי החינוך החרדי, מיסודה של המל"ג ובהפעלת עמותת אלומה.', 'Financial aid for students who are graduates of Haredi education, founded by the CHE and run by the Aluma NGO.'),
      source: { name: T('מל"ג / עמותת אלומה', 'CHE / Aluma'), url: 'https://www.aluma.org.il' }, verified: CHECKED,
      elig: { groups: ['haredi'], study: true },
      reason: T('לבוגרי החינוך החרדי', 'For graduates of Haredi education') },
    { id: 'reservist_job_return', cat: 'work', title: T('חוק החזרה לעבודה (מילואים)', 'Return-to-work law (reserves)'),
      desc: T('חוק חיילים משוחררים (החזרה לעבודה) מגן על זכותך לחזור לעבודה אחרי שירות מילואים ומפני פיטורים בשל השירות.', 'The discharged-soldiers (return to work) law protects your right to return to your job after reserve duty and from dismissal because of the service.'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%96%D7%9B%D7%95%D7%99%D7%95%D7%AA_%D7%97%D7%99%D7%99%D7%9C%D7%99%D7%9D_%D7%9E%D7%A9%D7%95%D7%97%D7%A8%D7%A8%D7%99%D7%9D_%D7%95%D7%9E%D7%A1%D7%99%D7%99%D7%9E%D7%99_%D7%A9%D7%99%D7%A8%D7%95%D7%AA_%D7%9C%D7%90%D7%95%D7%9E%D7%99-%D7%90%D7%96%D7%A8%D7%97%D7%99' }, verified: CHECKED,
      elig: { reservist: true },
      reason: T('כי סימנת שירות מילואים', 'Because you serve in the reserves') },
    { id: 'housing_assistance', cat: 'housing', title: T('סיוע בדיור למשוחררים', 'Housing assistance for discharged soldiers'),
      desc: T('האגף ומרכזי הצעירים מסייעים בדיור — מידע, הכוונה ובמקרים מסוימים סיוע כספי, בעיקר לבודדים ולתושבי הפריפריה.', 'The Fund and youth centers help with housing — information, guidance and, in some cases, financial aid, mainly for lone soldiers and periphery residents.'),
      source: { name: T('האגף לחיילים משוחררים ומילואים', 'Division for Discharged Soldiers and Reserves'), url: HACHVANA }, verified: CHECKED,
      elig: { localityDependent: true }, tool: 'apartment',
      reason: T('שווה לבדוק מול מרכז הצעירים באזורך', 'Worth checking with your local youth center') },
    { id: 'youth_center', cat: 'support', title: T('מרכז הצעירים באזור מגוריך', 'Your local youth center'),
      desc: T('מרכזי הצעירים נותנים ליווי וייעוץ חינם בבחירת לימודים, תעסוקה וזכויות, ועוזרים להגיש בקשות ולמצוא הטבות מקומיות.', 'Youth centers give free guidance on studies, employment and rights, and help you apply and find local benefits.'),
      source: { name: T('האגף לחיילים משוחררים ומילואים', 'Division for Discharged Soldiers and Reserves'), url: HACHVANA }, verified: CHECKED,
      elig: { everyone: true, localityDependent: true }, tool: 'contacts',
      reason: T('ליווי חינם בכל יישוב — נקודת פתיחה טובה', 'Free guidance in every locality — a good starting point') },
    { id: 'legal_aid', cat: 'support', title: T('סיוע משפטי בזכויות משוחררים', 'Legal aid on discharged-soldier rights'),
      desc: T('אפשר לקבל סיוע משפטי בנוגע לזכויות חיילים משוחררים — למשל אם זכות נדחתה או לא מומשה כראוי.', 'Legal aid is available regarding discharged-soldier rights — for example if a right was denied or not properly honored.'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%96%D7%9B%D7%95%D7%99%D7%95%D7%AA_%D7%97%D7%99%D7%99%D7%9C%D7%99%D7%9D_%D7%9E%D7%A9%D7%95%D7%97%D7%A8%D7%A8%D7%99%D7%9D_%D7%95%D7%9E%D7%A1%D7%99%D7%99%D7%9E%D7%99_%D7%A9%D7%99%D7%A8%D7%95%D7%AA_%D7%9C%D7%90%D7%95%D7%9E%D7%99-%D7%90%D7%96%D7%A8%D7%97%D7%99' }, verified: CHECKED,
      elig: { everyone: true },
      reason: T('זמין לכל משוחרר שנתקל בבעיה במימוש זכות', 'For any discharged soldier facing a problem realizing a right') },
    { id: 'hitech_placement', cat: 'work', title: T('תוכניות השמה בהייטק (רשות החדשנות והאגף)', 'Hi-tech placement programs (Innovation Authority & the Fund)'),
      desc: T('רשות החדשנות, האגף ומשרד העבודה מפעילים תוכניות הכשרה והשמה בהייטק למשוחררים ולאנשי מילואים — כולל מסלולי "הזנק להייטק" והטמעת AI — כדרך כניסה למשרה ראשונה בתעשייה.', 'The Innovation Authority, the Division and the Ministry of Labor run hi-tech training and placement programs for discharged soldiers and reservists — including "Heznek LeHi-tech" tracks and AI onboarding — as a route to a first industry job.'),
      source: { name: T('רשות החדשנות', 'Israel Innovation Authority'), url: 'https://innovationisrael.org.il/' }, verified: CHECKED,
      elig: { everyone: true },
      reason: T('מסלול כניסה להייטק למשוחררים ולמילואים', 'An entry route to hi-tech for discharged soldiers and reservists') },
    { id: 'kemach', cat: 'course', title: T('קרן קמ"ח — קידום מקצועי חרדי', 'Kemach Fund — Haredi career advancement'),
      desc: T('קרן קמ"ח מסייעת לחרדים בלימודים אקדמיים, הכשרות מקצועיות והשתלבות בתעסוקה, כולל מסלולי הייטק בפריסה ארצית.', 'The Kemach Fund helps Haredim with academic studies, professional training and employment, including nationwide hi-tech tracks.'),
      source: { name: T('קרן קמ"ח', 'Kemach Fund'), url: 'https://www.keren-kemach.org' }, verified: CHECKED,
      elig: { groups: ['haredi'] },
      reason: T('לציבור החרדי', 'If you are from the Haredi community') },
    { id: 'arab_hitech', cat: 'course', title: T('הכשרות הייטק לחברה הערבית והבדואית', 'Hi-tech training for Arab & Bedouin society'),
      desc: T('תוכניות ייעודיות (כמו סיראג\' ומסלולי רשות החדשנות) להכשרה והשתלבות של צעירים מהחברה הערבית והבדואית בתעשיית ההייטק.', 'Dedicated programs (such as Siraj and Innovation Authority tracks) to train and integrate young people from Arab and Bedouin society into the hi-tech industry.'),
      source: { name: T('רשות החדשנות', 'Israel Innovation Authority'), url: 'https://innovationisrael.org.il/' }, verified: CHECKED,
      elig: { groups: ['minority'] },
      reason: T('לבני ולבנות החברה הערבית והבדואית', 'If you are from Arab/Bedouin society') },
    { id: 'olim_benefits', cat: 'local', title: T('הטבות לעולים חדשים', 'New-immigrant benefits'),
      desc: T('עולים חדשים זכאים להטבות נוספות דרך משרד העלייה והקליטה (אולפן, סיוע בשכר דירה, הטבות לימודים ועוד), בנוסף לזכויות המשוחרר.', 'New immigrants are entitled to extra benefits through the Ministry of Aliyah and Integration (ulpan, rent assistance, study benefits and more), on top of discharged-soldier rights.'),
      source: { name: T('משרד העלייה והקליטה', 'Ministry of Aliyah and Integration'), url: 'https://www.gov.il/he/departments/moia' }, verified: CHECKED,
      elig: { groups: ['oleh'] },
      reason: T('כי סימנת שאתה עולה חדש', 'Because you marked that you are a new immigrant') },

    // ---- scholarships, deep wave (researched Dec 2026) ----
    { id: 'katzir', cat: 'scholarship', title: T('קרן קציר (מיסודה של קרן רש"י)', 'Katzir Fund (founded by the Rashi Foundation)'),
      desc: T('מלגה לסטודנטים מהפריפריה ומרקע סוציו-אקונומי מאתגר — לפי פרסומים כ-20,000 ₪ לתואר ראשון, עם סכומים גבוהים יותר לתארים מתקדמים.', 'A scholarship for periphery students and those from a challenging socio-economic background — per reports about 20,000₪ for a bachelor, more for advanced degrees.'),
      source: { name: T('קרן רש"י', 'Rashi Foundation'), url: 'https://rashi.org.il/programs/katzir-scholarships/' }, verified: CHECKED,
      elig: { study: true, needBased: true },
      reason: T('לפי מצב סוציו-אקונומי ופריפריה — שווה לבדוק', 'By socio-economic status and periphery — worth checking') },
    { id: 'naamat', cat: 'scholarship', title: T('מלגות נעמ"ת', 'Na\'amat scholarships'),
      desc: T('תנועת נעמ"ת מעניקה מלגות לסטודנטיות הזקוקות לסיוע כלכלי, לעיתים בתמורה לפעילות חברתית.', 'The Na\'amat movement gives scholarships to women students who need financial help, sometimes in exchange for community activity.'),
      source: { name: T('נעמ"ת', 'Na\'amat'), url: 'https://www.naamat.org.il' }, verified: CHECKED,
      elig: { study: true, needBased: true },
      reason: T('לסטודנטיות שזקוקות לסיוע כלכלי', 'For women students who need financial support') },
    { id: 'ethiopian_scholarships', cat: 'scholarship', title: T('מלגות לסטודנטים יוצאי אתיופיה', 'Scholarships for Ethiopian-Israeli students'),
      desc: T('מלגות קיום ושכר לימוד לסטודנטים יוצאי אתיופיה, בין היתר דרך קרן חנן עינור וארגון צפון אמריקה למען יהודי אתיופיה.', 'Living and tuition scholarships for Ethiopian-Israeli students, including through the Hanan Einor Fund and the North American Conference on Ethiopian Jewry.'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%A1%D7%99%D7%95%D7%A2_%D7%9C%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D' }, verified: CHECKED,
      elig: { groups: ['ethiopian'], study: true },
      reason: T('כי סימנת שאתה יוצא אתיופיה', 'Because you marked that you are Ethiopian-Israeli') },
    { id: 'arab_scholarships', cat: 'scholarship', title: T('מלגות לסטודנטים מהחברה הערבית', 'Scholarships for Arab-society students'),
      desc: T('מלגות ותוכניות הנגשת השכלה גבוהה לסטודנטים ערבים (כמו תוכנית רואד וקרן ויסאם לדו-קיום).', 'Scholarships and higher-education access programs for Arab students (such as the Ruad program and the Wisam coexistence fund).'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%A1%D7%99%D7%95%D7%A2_%D7%9C%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D' }, verified: CHECKED,
      elig: { groups: ['minority'], study: true },
      reason: T('כי סימנת שאתה בן החברה הערבית', 'Because you marked that you are from Arab society') },
    { id: 'knesset_chair', cat: 'scholarship', title: T('קרן יו"ר הכנסת למלגות', 'Knesset Speaker\'s scholarship fund'),
      desc: T('מלגות המחולקות על בסיס סוציו-אקונומי לסטודנטים מכל הארץ.', 'Scholarships distributed on a socio-economic basis to students across the country.'),
      source: { name: T('קרן יו"ר הכנסת', 'Knesset Speaker\'s Fund'), url: '' }, verified: CHECKED,
      elig: { study: true, needBased: true },
      reason: T('לפי מצב סוציו-אקונומי', 'By socio-economic status') },
    { id: 'herev_barzel_sch', cat: 'scholarship', title: T('מלגות "חרבות ברזל"', '"Swords of Iron" scholarships'),
      desc: T('מוסדות רבים וקרנות מציעים מלגות ייעודיות בעקבות המלחמה — למשרתי מילואים, מפונים, נפגעי המלחמה וסטודנטים שנפגעו. כדאי לבדוק בדיקנאט הסטודנטים של המוסד (וגם באגודת הסטודנטים).', 'Many institutions and funds offer dedicated post-war scholarships — for reservists, evacuees, war-affected people and affected students. Check your institution\'s Dean of Students.'),
      source: { name: '', url: '' }, verified: CHECKED,
      elig: { study: true },
      reason: T('במיוחד אם שירתת מילואים או נפגעת מהמלחמה — שווה לבדוק', 'Especially if you served in reserves or were affected by the war — worth checking') },
    { id: 'culture_america_israel', cat: 'scholarship', title: T('קרן התרבות אמריקה-ישראל (ע"ש שרת)', 'America-Israel Cultural Foundation (Sharett)'),
      desc: T('מלגות לסטודנטים מצטיינים באמנויות — מוזיקה, מחול, תיאטרון, קולנוע, אמנות חזותית ואדריכלות.', 'Scholarships for outstanding arts students — music, dance, theater, film, visual art and architecture.'),
      source: { name: T('קרן התרבות אמריקה-ישראל', 'AICF'), url: '' }, verified: null,   // site returned 521 (down) on 1 Dec — link hidden until it works again
      elig: { study: true },
      reason: T('לסטודנטים בתחום אמנותי', 'If you study an arts field') },
    { id: 'moshal', cat: 'scholarship', title: T('תוכנית מושל', 'Moshal Program'),
      desc: T('מלגה וליווי לסטודנטים מרקע כלכלי מאתגר, כולל הכנה לקריירה והשמה.', 'A scholarship and mentoring for students from a challenging economic background, including career prep and placement.'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%A1%D7%99%D7%95%D7%A2_%D7%9C%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D' }, verified: CHECKED,
      elig: { study: true, needBased: true },
      reason: T('לפי מצב סוציו-אקונומי', 'By socio-economic status') },
    { id: 'yated_sch', cat: 'scholarship', title: T('מלגות יתד (בתמורה להתנדבות)', 'Yated scholarships (for volunteering)'),
      desc: T('מלגות המוענקות בתמורה לשעות התנדבות בקהילה, פתוחות למגוון סטודנטים.', 'Scholarships given in exchange for community volunteer hours, open to a wide range of students.'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%9E%D7%9C%D7%92%D7%95%D7%AA_%D7%A1%D7%99%D7%95%D7%A2_%D7%9C%D7%A1%D7%98%D7%95%D7%93%D7%A0%D7%98%D7%99%D7%9D' }, verified: CHECKED,
      elig: { study: true },
      reason: T('למי שמוכנים להתנדב בקהילה', 'If you\'re willing to volunteer in the community') },
    { id: 'origin_funds', cat: 'scholarship', title: T('מלגות לפי מוצא', 'Scholarships by origin'),
      desc: T('קרנות ייעודיות לפי מוצא — יוצאי בוכרה, הולנד, איראן, ספרד, בעלי אזרחות קנדית ועוד. מחפשים בלוח המלגות לפי המוצא שלך.', 'Dedicated funds by origin — of Bukharan, Dutch, Iranian, Spanish origin, Canadian citizens and more. Search the scholarship board by your origin.'),
      source: { name: T('לימודים בישראל', 'Limudim BeYisrael'), url: 'https://www.study.co.il' }, verified: CHECKED,
      elig: { study: true },
      reason: T('אם המוצא המשפחתי שלך מזכה — שווה לחפש', 'If your family origin qualifies — worth searching') },
    { id: 'field_funds', cat: 'scholarship', title: T('מלגות לפי תחום לימוד', 'Scholarships by field of study'),
      desc: T('קרנות ייעודיות לפי תחום — רפואה, חשבונאות (לשכת רו"ח), חקלאות (קרן אדמה), הנדסה ועוד. מחפשים בלוח לפי החוג שלך.', 'Dedicated funds by field — medicine, accounting (CPA Institute), agriculture (Adama Fund), engineering and more. Search the board by your major.'),
      source: { name: T('לימודים בישראל', 'Limudim BeYisrael'), url: 'https://www.study.co.il' }, verified: CHECKED,
      elig: { study: true },
      reason: T('לפי התחום שתבחר ללמוד', 'By the field you choose to study') },
    { id: 'scholarship_board', cat: 'scholarship', title: T('לוח המלגות הארצי', 'National scholarship board'),
      desc: T('לוחות מלגות מרוכזים (כמו "לימודים בישראל") מרכזים מעל 1,000 מלגות שאפשר לסנן לפי רקע, תחום ומקום. נקודת פתיחה טובה למצוא עוד מלגות מעבר לרשימה הזו.', 'Aggregated scholarship boards (such as "Limudim BeYisrael") list over 1,000 scholarships filterable by background, field and place. A good starting point to find more beyond this list.'),
      source: { name: T('לימודים בישראל', 'Limudim BeYisrael'), url: 'https://www.study.co.il' }, verified: CHECKED,
      elig: { study: true },
      reason: T('כדי למצוא עוד עשרות מלגות שמתאימות לך אישית', 'To find dozens more scholarships that fit you personally') },

    // ---- driving, reserves, employment programs (researched Dec 2026) ----
    { id: 'driving_lessons_fund', cat: 'course', title: T('לימודי נהיגה במימון האגף', 'Driving lessons funded by the Fund'),
      desc: T('הקרן והיחידה להכוונת חיילים משוחררים מממנת לימודי נהיגה (תיאוריה ושיעורים מעשיים) לזכאים, כחלק מההכשרה לאזרחות.', 'The Fund finances driving lessons (theory and practical) for eligible discharged soldiers, as part of the transition to civilian life.'),
      source: { name: T('האגף לחיילים משוחררים ומילואים', 'Division for Discharged Soldiers and Reserves'), url: HACHVANA }, verified: CHECKED,
      elig: { everyone: true },
      reason: T('הטבה לזכאי האגף — שווה לבדוק את התנאים', 'A Fund benefit — worth checking the conditions') },
    { id: 'vehicle_fee_discount', cat: 'transport', title: T('הנחה באגרת רכב ורישיון נהיגה (מילואים)', 'Vehicle & license fee discount (reserves)'),
      desc: T('משרתי מילואים פעילים זכאים להנחה באגרת הרישוי השנתית של הרכב ובחידוש רישיון נהיגה (חידוש בעלות סמלית), לפי מספר ימי המילואים. הזכאות ל-3 שנים.', 'Active reservists get a discount on the annual vehicle licence fee and on driver\'s-license renewal (symbolic cost), by number of reserve days. Valid for 3 years.'),
      source: { name: T('משרד התחבורה / כל זכות', 'Ministry of Transport / Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%94%D7%A0%D7%97%D7%94_%D7%9C%D7%97%D7%99%D7%99%D7%9C%D7%99_%D7%9E%D7%99%D7%9C%D7%95%D7%90%D7%99%D7%9D_%D7%91%D7%90%D7%92%D7%A8%D7%AA_%D7%A8%D7%99%D7%A9%D7%95%D7%99_%D7%A8%D7%9B%D7%91_%D7%A9%D7%A0%D7%AA%D7%99%D7%AA_%28%D7%98%D7%A1%D7%98%29' }, verified: CHECKED,
      elig: { reservist: true },
      reason: T('כי סימנת שירות מילואים פעיל', 'Because you are an active reservist') },
    { id: 'miluim_personal_grant', cat: 'money', title: T('מענק הוצאות אישיות למילואים 2026', 'Reserves personal-expenses grant 2026'),
      desc: T('מי ששירת במילואים 40 ימים לפחות בשנת 2026 (בכל סוג צו) זכאי למענק הוצאות אישיות, שמשולם יומית מהיום ה-41 לחשבון הבנק המעודכן בצה"ל. ימי צו 8 מ-7.10.23 ועד 31.12.25 נספרים ל-40 הימים.', 'Those who served at least 40 reserve days in 2026 (any order type) get a personal-expenses grant, paid daily from day 41 to the bank account on file. Order-8 days from 7 Oct 2023 to 31 Dec 2025 count toward the 40.'),
      source: { name: T('אתר המילואים של צה"ל / כל זכות', 'IDF Reserves site / Kol Zchut'), url: 'https://www.miluim.idf.il/' }, verified: CHECKED,
      elig: { reservist: true },
      reason: T('אם שירת 40+ ימי מילואים ב-2026', 'If you served 40+ reserve days in 2026') },
    { id: 'miluim_2026_package', cat: 'money', title: T('מתווה הטבות מילואים 2026', 'Reserves benefits package 2026'),
      desc: T('הממשלה אישרה חבילת הוקרה נרחבת למשרתי מילואים לשנת 2026 (כ-6.2 מיליארד ₪): מענקים, ארנק דיגיטלי, סבסוד לימודים וטיפולים נפשיים, עם תעדוף למערך הלוחם ורף ימי זכאות מופחת.', 'The government approved a broad 2026 recognition package for reservists (~6.2 billion₪): grants, a digital wallet, study subsidies and mental-health treatments, prioritizing combat and lowering the eligibility-days threshold.'),
      source: { name: T('משרד הביטחון / האוצר', 'Ministry of Defense / Finance'), url: 'https://www.miluim.idf.il/' }, verified: CHECKED,
      elig: { reservist: true },
      reason: T('למשרתי מילואים — כדאי לבדוק מה מגיע במתווה', 'If you\'re a reservist — check what the package gives you') },
    { id: 'afikim', cat: 'work', title: T('תוכנית אפיקים (ג\'וינט-תבת)', 'Afikim program (JDC-TEVET)'),
      desc: T('ליווי אישי לרווקים בגילאי 18–25 לקראת רכישת מקצוע והשתלבות בתעסוקה איכותית, כולל סיוע בהכשרה וסדנאות. כשנה וחצי, בפריסה ארצית.', 'Personal mentoring for singles aged 18–25 toward acquiring a profession and quality employment, including training help and workshops. About 18 months, nationwide.'),
      source: { name: T('ג\'וינט ישראל - תבת', 'JDC Israel - TEVET'), url: '' }, verified: CHECKED,
      elig: { needBased: true },
      reason: T('לצעירים 18–25 שבונים כיוון תעסוקתי', 'For young people 18–25 building a career direction') },
    { id: 'yated_program', cat: 'support', title: T('תוכנית יתד (לצעירים)', 'Yated program (for young people)'),
      desc: T('תוכנית לאומית חינמית לצעירים 18–25 — ליווי אישי בתחומי השכלה, תעסוקה, דיור ובריאות רגשית. פתוחה לכל הארץ.', 'A free national program for young people 18–25 — personal mentoring in education, employment, housing and emotional wellbeing. Available nationwide.'),
      source: { name: T('משרד הרווחה / ג\'וינט', 'Ministry of Welfare / JDC'), url: '' }, verified: CHECKED,
      elig: { needBased: true },
      reason: T('ליווי חינם לצעירים שצריכים נקודת אחיזה', 'Free mentoring for young people who need a foothold') },

    // ---- health & emotional ----
    { id: 'health_fund_return', cat: 'health', title: T('חזרה לקופת חולים', 'Return to a health fund'),
      desc: T('אחרי שחרור חוזרים להיות אזרחים מבוטחים — ברוב המקרים אוטומטית לקופה שהיית בה לפני הצבא. אם משהו לא מעודכן, בודקים בביטוח לאומי. אפשר לעבור קופה פעם בשנה.', 'After discharge you return to civilian insurance — in most cases automatically to the fund you were in before the army. If something is off, check at Bituach Leumi. You can switch funds once a year.'),
      source: { name: T('האגף לחיילים משוחררים', 'Division for Discharged Soldiers'), url: 'https://www.hachvana.mod.gov.il/Benefits/migufey/Pages/kupot.aspx' }, verified: CHECKED,
      elig: { everyone: true },
      reason: T('מגיע לכל משוחרר', 'For every discharged soldier') },
    { id: 'mental_health_reservists', cat: 'health', title: T('טיפול נפשי מסובסד למילואים', 'Subsidized mental-health care for reservists'),
      desc: T('במסגרת מתווה המילואים 2026 ניתן סבסוד לטיפולים נפשיים למשרתי מילואים ולנפגעי המלחמה. גם קרן רוטשילד והאגף מרחיבים מענה נפשי.', 'The 2026 reserves package subsidizes mental-health treatment for reservists and war-affected people. The Rothschild Foundation and the Division also expand emotional support.'),
      source: { name: T('משרד הביטחון / כל זכות', 'Ministry of Defense / Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%91%D7%A8%D7%99%D7%90%D7%95%D7%AA_%D7%94%D7%A0%D7%A4%D7%A9' }, verified: CHECKED,
      elig: { reservist: true },
      reason: T('למשרתי מילואים — מענה נפשי מסובסד', 'If you\'re a reservist — subsidized emotional support is available') },
    { id: 'natal', cat: 'support', title: T('נט"ל — תמיכה נפשית בעקבות מלחמה וטרור', 'NATAL — emotional support for war & terror'),
      desc: T('נט"ל מעניקה סיוע נפשי חינמי ואנונימי למושפעים ממלחמה, טרור ושירות צבאי — קו חם, טיפול וקבוצות. קו חם: 1-800-363-363.', 'NATAL gives free, anonymous emotional support to those affected by war, terror and military service — a helpline, therapy and groups. Helpline: 1-800-363-363.'),
      source: { name: T('נט"ל', 'NATAL'), url: 'https://www.natal.org.il' }, verified: CHECKED,
      elig: { everyone: true }, tool: 'contacts',
      reason: T('זמין לכל מי שהשירות או המלחמה משפיעים עליו', 'Available to anyone affected by service or the war') },
    // ---- scholarship / periphery funds (wave: verified 2026-12-01) ----
    { id: 'isef', cat: 'scholarship', title: T('קרן אייסף (ISEF)', 'ISEF Foundation'),
      desc: T('מלגות ותוכנית מנהיגות לסטודנטים מהפריפריה הכלכלית־חברתית שסיימו שירות צבאי או לאומי, עם מצוינות ומעורבות חברתית. כולל ליווי אישי לאורך התואר.', 'Scholarships and a leadership program for students from the socio-economic periphery who completed military or national service, with excellence and social involvement. Includes personal mentoring through the degree.'),
      source: { name: T('קרן אייסף', 'ISEF Foundation'), url: 'https://www.isef.org.il' }, verified: '2026-12-01',
      elig: { periphery: true, needBased: true, study: true },
      reason: T('לבוגרי שירות מהפריפריה — אחת הקרנות המובילות', 'If you\'re from the periphery and finished service — a leading foundation for you') },
    { id: 'paamonim', cat: 'support', title: T('פעמונים — ליווי כלכלי', 'Paamonim — financial coaching'),
      desc: T('עמותה שנותנת ליווי כלכלי אישי חינמי: בניית תקציב מאוזן, תוכנית להחזר חובות לטווח ארוך, וייעוץ קצר (משכנתא, ביטוח). מיועד לכל הציבור, כולל חיילים. הליווי בחינם.', 'A nonprofit giving free personal financial coaching: building a balanced budget, a long-term debt-repayment plan, and short consults (mortgage, insurance). Open to everyone, soldiers included. The mentoring is free.'),
      source: { name: T('פעמונים', 'Paamonim'), url: 'https://www.paamonim.org' }, verified: '2026-12-01',
      elig: { everyone: true }, tool: 'budgetplan',
      reason: T('אם יש חובות או שהחודש לא מסתדר — ליווי חינמי שבאמת עוזר', 'If there are debts or the month doesn\'t add up — free coaching that genuinely helps') },
    { id: 'business_sba', cat: 'work', title: T('הסוכנות לעסקים קטנים (מעו"ף)', 'Small Business Agency (Maof)'),
      desc: T('הסוכנות לעסקים קטנים ובינוניים במשרד הכלכלה מפעילה את רשת מעו"ף: ייעוץ וליווי אישי להקמת עסק, קורסים, והקרן להלוואות בערבות המדינה. שירותי הליווי בסניפים מסובסדים. יש גם מסלולי ליווי למשוחררים ולמשרתי מילואים.', 'The Ministry of Economy\'s Small and Medium Business Agency runs the Maof network: personal guidance to open a business, courses, and the State-Guaranteed Loan Fund. Branch guidance is subsidized. There are also tracks for discharged soldiers and reservists.'),
      source: { name: T('הסוכנות לעסקים קטנים ובינוניים', 'Small & Medium Business Agency'), url: 'https://www.sba.org.il' }, verified: '2026-12-01',
      elig: { everyone: true },
      reason: T('רוצה לפתוח עסק? זו הכתובת הרשמית לליווי ולמימון', 'Want to open a business? This is the official address for guidance and funding') },
    { id: 'deposit_expanded_uses', cat: 'money', title: T('שימושים מורחבים בפיקדון', 'Expanded deposit uses'),
      desc: T('מעבר ל-6 המטרות הראשונות (לימודים, הכשרה, נהיגה, דירה, עסק, נישואין), בתנאים מסוימים אפשר להשתמש בפיקדון גם לשכר דירה ולמחיקת חובות וקנסות, והתקופה לשימוש הוארכה. התנאים משתנים — כדאי לבדוק באזור האישי.', 'Beyond the first six purposes (studies, training, driving, housing, business, marriage), under certain conditions the deposit can also go toward rent and paying debts/fines, and the usage window was extended. Conditions vary — check your personal area.'),
      source: { name: T('כל זכות', 'Kol Zchut'), url: 'https://www.kolzchut.org.il/he/%D7%A4%D7%99%D7%A7%D7%93%D7%95%D7%9F_%D7%90%D7%99%D7%A9%D7%99_%D7%9C%D7%97%D7%99%D7%99%D7%9C%D7%99%D7%9D_%D7%9E%D7%A9%D7%95%D7%97%D7%A8%D7%A8%D7%99%D7%9D' }, verified: '2026-12-01',
      elig: { everyone: true }, tool: 'deposit',
      reason: T('אם יש לך חובות או שכר דירה — ייתכן שהפיקדון יכול לעזור, שווה לבדוק', 'If you have debts or rent — the deposit may help; worth checking') },
  ];

  // --- matcher ---
  function anyGroup(p, list) {
    if (!p || !p.groups) return null; // unknown
    var known = false, hit = false;
    (list || []).forEach(function (g) { if (p.groups[g] === true) hit = true; });
    // "known" = the person disclosed group info at all
    known = p.groups.none === true || Object.keys(p.groups).some(function (k) { return p.groups[k] === true; });
    if (hit) return true;
    if (p.groups.undisclosed === true || !known) return null; // not disclosed → pending
    return false;
  }

  function matchOne(e, p, d) {
    var el = e.elig || {}, reasons = [], pending = false;
    var reasonText = e.reason || null;
    // 1) authoritative derived().maybe flag wins when present
    if (el.maybe) {
      var mk = el.maybe;
      var val = mk === 'grantByLength' ? (d && d.grantEligibleByLength) : (d && d.maybe ? d.maybe[mk] : undefined);
      if (val === true) return { status: 'fit', reason: reasonText };
      if (val === false) {
        // not indicated by the profile — hide unless it's broadly checkable
        if (el.everyone) return { status: 'check', reason: reasonText };
        return { status: 'no' };
      }
      // unknown → check
      return { status: 'check', reason: reasonText };
    }
    if (el.everyone) {
      // universally applicable; locality/need notes just add a "check" hint but it still shows
      return { status: 'fit', reason: reasonText };
    }
    // 2) structured tags
    var hardFail = false, positive = false;
    if (el.serviceType && p && p.service) {
      var st = p.service.type;
      if (st) { if (el.serviceType.indexOf(st) >= 0) positive = true; else hardFail = true; }
      else pending = true;
    }
    if (el.certificate && p && p.service) {
      var ct = p.service.certificate;
      if (ct && ct !== 'unknown') { if (el.certificate.indexOf(ct) >= 0) positive = true; else hardFail = true; }
      else pending = true;
    }
    if (el.groups) {
      var g = anyGroup(p, el.groups);
      if (g === true) positive = true; else if (g === false) hardFail = true; else pending = true;
    }
    if (el.periphery) {
      var pa = p && p.home ? p.home.priorityArea : null;
      if (pa === true) positive = true; else if (pa === false) hardFail = true; else pending = true;
    }
    if (el.reservist) {
      var rv = d && d.reserveActive;
      if (rv === true) positive = true; else pending = true;
    }
    if (typeof el.withinYears === 'number') {
      var mo = d ? d.monthsSinceDischarge : null;
      if (mo != null) { if (mo <= el.withinYears * 12) positive = true; else hardFail = true; }
      else pending = true;
    }
    if (el.living && p && p.living) {
      if (p.living.type) { if (el.living.indexOf(p.living.type) >= 0) positive = true; else hardFail = true; }
      else pending = true;
    }
    // soft tags that can't be auto-decided → force a "check", never a hard fail
    if (el.needBased || el.localityDependent) pending = true;

    if (hardFail) return { status: 'no' };
    if (positive && !pending) return { status: 'fit', reason: reasonText };
    if (positive || pending) return { status: 'check', reason: reasonText };
    return { status: 'check', reason: reasonText };
  }

  // which benefit categories matter for each goal the person chose — used to
  // order matches so goal-relevant help comes first (goals <-> benefits sync).
  var GOAL_CATS = {
    study: ['scholarship', 'study', 'course'], bagrut_psy: ['study', 'scholarship', 'course'],
    job: ['work', 'course'], fast_money: ['money', 'work'], big_trip: ['money', 'tax'],
    business: ['work', 'money'], driving: ['money'], own_place: ['housing', 'money'],
    money_order: ['money', 'tax', 'support'], marriage: ['money', 'housing'],
    rest: ['support', 'health'], unsure: ['work', 'study', 'support']
  };
  function goalBoost(e, p) {
    var goals = (p && p.goals && p.goals.selected) || [];
    if (!goals.length) return 0;
    var cats = {};
    goals.forEach(function (g) { (GOAL_CATS[g] || []).forEach(function (c) { cats[c] = true; }); });
    return cats[e.cat] ? 1 : 0;
  }
  function match() {
    var p = null, d = {};
    try { p = root.TCProfile ? root.TCProfile.get() : null; } catch (e) {}
    try { d = root.TCProfile ? root.TCProfile.derived() : {}; } catch (e) {}
    var fits = [], check = [];
    ITEMS.forEach(function (e) {
      var r = matchOne(e, p, d);
      if (r.status === 'fit') fits.push({ item: e, reason: r.reason, boost: goalBoost(e, p) });
      else if (r.status === 'check') check.push({ item: e, reason: r.reason, boost: goalBoost(e, p) });
    });
    // stable sort: goal-relevant benefits first, order otherwise preserved.
    var byBoost = function (a, b) { return b.boost - a.boost; };
    fits = fits.map(function (x, i) { x._i = i; return x; }).sort(function (a, b) { return byBoost(a, b) || a._i - b._i; });
    check = check.map(function (x, i) { x._i = i; return x; }).sort(function (a, b) { return byBoost(a, b) || a._i - b._i; });
    return { fits: fits, check: check, total: ITEMS.length };
  }

  function byCategory() {
    var map = {};
    ITEMS.forEach(function (e) { (map[e.cat] = map[e.cat] || []).push(e); });
    return map;
  }

  root.TCBenefits = {
    items: function () { return ITEMS.slice(); },
    categories: CATS,
    match: match,
    byCategory: byCategory,
    checkedDate: CHECKED
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
