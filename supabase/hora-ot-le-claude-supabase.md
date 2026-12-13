# הוראות ל-Claude: מעבר האתר לקריאת המאגרים מ-Supabase (מומנטום v10)

ענף עבודה: **feature/supabase-catalogs-2026-12-13** (לעולם לא complete/continuity-and-followup). לא לשנות את האתר החי לפני שלאבי מאשר.

## 0. מה כבר נעשה
- כל המאגרים של v10 נטענו למסד Postgres ב-Supabase: 13,568 רשומות ב-27 טבלאות קטלוג, ועוד catalog_meta ו-catalogs. נבדק: 0 חסרות, 0 הבדלים (ראה qa-report-he.md).
- הגישה מהאתר: קריאה בלבד. RLS פעיל, ואין שום הרשאת כתיבה למפתח הציבורי.
- בכל טבלה עמודת data מחזיקה את הרשומה המקורית בדיוק כמו בקובץ ה-JSON. לכן אפשר להעביר את ה-data לקוד הקיים (מנוע ההתאמה, למשל match() ב-benefits-registry.js) בלי לשנות אותו.

## 1. פרטי חיבור (ציבוריים, מותר לשים בקוד)
```js
export const SUPABASE_URL = 'https://jkkkcaygeorrpyuvvujj.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_3GNnkXYQGeqyRS7HtX5-KQ_I2dEQuJu'; // publishable key (מומלץ)
```
מפתח anon הישן (גם ציבורי, רק לתאימות; עדיף ה-publishable): `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impra2tjYXlnZW9ycnB5dXZ2dWpqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA1MjA2MzEsImV4cCI6MjEwNjA5NjYzMX0.A4xo2cFw-LLS8nW1njWFoNoHQ0BAtPrjteIhuwkAN5Q`

אסור בתכלית: מפתח service_role או secret, או טוקן גישה אישי — לא בקוד ולא ב-repo. האתר צריך רק את המפתח הציבורי.

## 2. מבנה אחיד של כל טבלת קטלוג
| עמודה | סוג | מה זה |
|---|---|---|
| id | text | המזהה המקורי (lower_snake, לא משתנה) |
| sort_order | integer | הסדר המקורי בקובץ (1..n). זה סדר ברירת המחדל: order=sort_order.asc |
| title_he | text | כותרת/שם בעברית (מ-title/name/q/term) |
| title_en | text | כותרת באנגלית (null אם אין במקור) |
| category | text | cat/category/group/section/kind/type/family מהמקור |
| region | text[] | אזורים (מ-region או tags.region) |
| tags | jsonb | אובייקט התגיות המקורי {fields:[],goals:[],...} |
| tag_list | text[] | אותן תגיות שטוחות "קבוצה:ערך", למשל needs:money (לסינון קל) |
| elig | jsonb | אובייקט הזכאות המקורי |
| related_ids | text[] | ids קשורים (relatedIds) |
| source_url | text | קישור המקור הראשון |
| verified | date | תאריך אימות (YYYY-MM-DD) |
| needs_check | boolean | true = לבדוק את הרשומה (או שחסר מקור/תאריך) |
| field_needs_check | text[] | שדות בודדים שמסומנים לבדיקה |
| qa_flags | text[] | no_source_url / no_verified_date |
| source_file | text | שם קובץ ה-JSON המקורי |
| data | jsonb | **הרשומה המקורית המלאה**, בדיוק כמו בקובץ |
| loaded_at | timestamptz | מתי נטען |

## 3. כל הטבלאות
| טבלה | תיאור | שורות | עמודות נוספות (מעבר למבנה האחיד) | קובץ מקור |
|---|---|---|---|---|
| benefits | זכויות והטבות לחיילים משוחררים (מענקים, הנחות, פטורים) | 272 | amount, deadline | benefits.v10.json |
| scholarships | מלגות ללימודים | 374 | provider_he, url, opens, closes, status | scholarships.v10.json |
| contacts | גורמי קשר: מוקדים, ארגונים וטלפונים | 190 | type, tel, url, handles_ids | contacts.v10.json |
| courses | קורסים והכשרות מקצועיות | 439 | profession_id→professions, also_profession_ids, provider_he, free, kind, status | courses-v10.json |
| professions | מקצועות: תיאור, שכר, דרישות ומסלולים | 123 | isco_code | professions.he-en.json |
| kb_topics | מאגר ידע: נושאים | 113 | — | knowledge-base.v10.json |
| kb_faq | מאגר ידע: שאלות ותשובות | 131 | tool_links | knowledge-base.v10.json |
| kb_glossary | מאגר ידע: מילון מונחים | 133 | related_id | knowledge-base.v10.json |
| kb_guides | מאגר ידע: מדריכים צעד אחר צעד | 5 | — | knowledge-base.v10.json |
| benefits_updates | עדכונים ושינויים בזכויות | 57 | affects_ids, severity, effective_from, effective_to | benefits-updates.v10.json |
| deadlines | לוח מועדים ודדליינים | 51 | opens, closes, event_start, kind | deadlines-calendar.json |
| worker_rights | זכויות עובדים | 24 | — | worker-rights.json |
| big_trip | הטיול הגדול: מידע מעשי | 14 | — | big-trip.json |
| military_recognition | הכרה בשירות הצבאי (נקודות זכות, הכרה מקצועית) | 22 | — | military-recognition.json |
| employers | מעסיקים | 6,590 | sector, city_he, city_en, locality_id→localities, preferred_work_sector_id→preferred_work, careers_url | employers.part1.json, employers.part2.json, employers.part3.json, employers.part4.json, employers.part5.json |
| degree_institutions | מוסדות להשכלה גבוהה | 61 | inst_type, city_he, website, program_count | degrees-institutions.json |
| degree_programs | תוכניות לימוד לתואר | 2,346 | institution_id→degree_institutions, level, degree_type | degrees-programs.part1.json, degrees-programs.part2.json, degrees-programs.part3.json, degrees-programs.part4.json |
| preferred_work | עבודה מועדפת: כללים, ענפים ומקומות | 570 | — | preferred-work.json |
| volunteering | התנדבות | 113 | — | volunteering.json |
| entrepreneurship | יזמות ועסקים | 43 | — | entrepreneurship.json |
| cost_of_living | יוקר מחיה (שכר דירה לפי אזור) | 26 | area_name_he, total_avg | cost-of-living.json |
| mentoring | ליווי, חונכות והכוונה | 85 | — | mentoring.json |
| localities | יישובים: אזור, פריפריה, הטבות ומלגות מקומיות | 1,349 | code, district, authority, periphery_cluster, socio_cluster, youth_center_id, local_benefit_ids, local_scholarship_ids | localities.v10.json |
| mil_civil_roles | מילון צבאי-אזרחי: תפקידים | 203 | profession_ids | mil-civil-dictionary.v10.json |
| mil_civil_ranks | מילון צבאי-אזרחי: דרגות | 17 | — | mil-civil-dictionary.v10.json |
| mil_civil_courses | מילון צבאי-אזרחי: קורסים צבאיים | 63 | — | mil-civil-dictionary.v10.json |
| mil_civil_jargon | מילון צבאי-אזרחי: ז׳רגון | 154 | — | mil-civil-dictionary.v10.json |
| catalog_meta | key → data: רשימת התגיות הסגורה (key=tags) ושדות הכותרת/סיכום/קטגוריות של כל קובץ (key=file:<שם קובץ>) | 29 | key, description_he, data | כל הקבצים |
| catalogs | סקירה של כל הטבלאות: תיאור he/en, מספר שורות, needs_check, תאריך אימות אחרון וראשון, קובצי מקור, קשרים | 28 | — | — |

## 4. איך הכול מתחבר (מודל הנתונים)
מפתחות זרים אמיתיים (אפשר "להטמיע" בשאילתה אחת, ראה סעיף 6):
- degree_programs.institution_id → degree_institutions.id
- employers.locality_id → localities.id
- employers.preferred_work_sector_id → preferred_work.id (ענף בעבודה מועדפת)
- courses.profession_id → professions.id

הפניות במערכים (לפי id, בלי FK; נבדק שכולן תקינות):
- localities.local_scholarship_ids[] → scholarships.id (מלגות של העיר/המועצה)
- localities.local_benefit_ids[] → benefits.id (הנחות ארנונה והטבות מקומיות)
- localities.youth_center_id → contacts.id (מרכז צעירים)
- courses.also_profession_ids[] → professions.id
- mil_civil_roles.profession_ids[] → professions.id (תפקיד צבאי → מקצוע אזרחי)
- benefits_updates.affects_ids[] → ids בטבלאות אחרות (בעיקר benefits)
- contacts.handles_ids[] → ids של הטבות/נושאים שהגורם מטפל בהם
- kb_faq.tool_links[] → ids של כלים/הטבות
- related_ids[] בכל הטבלאות → id בכל טבלה אחרת. כדי לפתור id: לבנות במכשיר מפה id→טבלה מכל הקטלוגים שנטענו.

תגיות: הקשר בין הפרופיל לכל קטלוג (הטבות, מלגות, קורסים, מקצועות, מעסיקים, תוכניות לימוד) הוא דרך tags/tag_list מהרשימה הסגורה ב-catalog_meta (key=tags). מעסיקים מתחברים למקצועות דרך תגיות fields/likes/workplace, ולא דרך id ישיר.

## 5. כלל פרטיות (חובה)
- פרופיל החייל/ת (שאלון, סוג שירות, אזור, מטרות וכו׳) נשאר **רק במכשיר** (localStorage/IndexedDB). לא שולחים אותו ל-Supabase, לא שומרים טבלת משתמשים, לא מתחברים (auth).
- גם בבקשות קריאה: לא בונים פילטר מנתוני הפרופיל (למשל tags=cs.{"audience":["lone"]}), כי הבקשה עצמה חושפת את הפרופיל לשרת. מורידים קטלוג שלם (או רק העמודות הנחוצות) ועושים את הסינון במכשיר.
- ההתאמה (מתאים לך / כדאי לבדוק / לא זכאי), המיון לפי רלוונטיות וקיפול "לא זכאי" בתחתית נשארים כמו היום, בצד הלקוח. needs_check=true מוביל ל"כדאי לבדוק" ולא ל"מתאים לך".
- סינון בצד השרת מותר רק לפעולה כללית שהמשתמש בחר במפורש ושלא נגזרת מהפרופיל (למשל מסך "כל המלגות שנסגרות החודש").

## 6. קריאה מהאתר — fetch פשוט (בלי ספריות)
המגבלה: כל בקשה מחזירה לכל היותר 1000 שורות. חובה לעבור בדפים עם order=sort_order.asc ו-limit/offset (או כותרת Range).
```js
const SUPABASE_URL = 'https://jkkkcaygeorrpyuvvujj.supabase.co';
const SUPABASE_KEY = 'sb_publishable_3GNnkXYQGeqyRS7HtX5-KQ_I2dEQuJu';

async function sb(path) {
  const res = await fetch(SUPABASE_URL + '/rest/v1/' + path, { headers: { apikey: SUPABASE_KEY } });
  if (!res.ok) throw new Error('supabase ' + res.status + ' ' + (await res.text()));
  return res.json();
}

// טוען טבלה שלמה בדפים של 1000, בסדר המקורי
export async function loadTable(table, select = '*') {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const page = await sb(table + '?select=' + select + '&order=sort_order.asc&limit=1000&offset=' + offset);
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

// הרשומות בצורה המקורית בדיוק — לתת לקוד הקיים בלי שינוי
export async function loadCatalogRecords(table) {
  return (await loadTable(table, 'data')).map(r => r.data);
}
```

דוגמאות שנבדקו ועובדות (מחזירות 200):
```text
catalogs?select=name,title_he,row_count,last_verified&order=sort_order        ← רשימת כל הטבלאות
catalog_meta?select=data&key=eq.tags                                          ← רשימת התגיות הסגורה
benefits?select=id,title_he&tag_list=cs.{needs:money}                          ← לפי תגית (שטוחה)
benefits?select=id&tags=cs.{"audience":["lone"]}                               ← לפי תגית (אובייקט)
courses?select=id,region&region=ov.{haifa,all}                                 ← לפי אזור (חיתוך)
scholarships?select=id,closes&closes=gte.2026-12-13&order=closes.asc           ← מיון לפי תאריך
benefits?select=id,title_he&title_he=ilike.*מענק*                              ← חיפוש טקסט
courses?select=id,title_he,professions(id,title_he)                            ← הטמעת מקצוע (FK)
degree_programs?select=id,title_he,level,degree_institutions(title_he,city_he) ← תוכנית + מוסד
employers?select=id,title_he,localities(title_he,region),preferred_work(title_he)
employers?select=id  + כותרות  Range: 1000-1999  Prefer: count=exact           ← דף שני + ספירה (Content-Range: 1000-1999/6590)
```
בתוך URL יש לקודד את ערך הפילטר ({ } " : רווחים ועברית) עם encodeURIComponent. וזכור את כלל הפרטיות בסעיף 5: הפילטרים האלה לא נבנים מהפרופיל.

## 7. או עם supabase-js מ-CDN (גרסה נעולה)
```html
<script type="module">
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';
const supabase = createClient('https://jkkkcaygeorrpyuvvujj.supabase.co', 'sb_publishable_3GNnkXYQGeqyRS7HtX5-KQ_I2dEQuJu', { auth: { persistSession: false } });

async function loadAll(table, select = "*") {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(select).order('sort_order').range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}
const programs = await supabase.from('degree_programs').select('id,title_he,degree_institutions(title_he)').range(0, 99);
</script>
```
(גרסת UMD אם צריך script רגיל: https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js — שני הקישורים נבדקו ומחזירים 200.)

## 8. שחזור קובץ JSON מקורי מהמסד (תאימות מלאה לקוד הקיים)
כל קובץ מקור = catalog_meta["file:<שם הקובץ>"].data + מפתח הרשומות שלו = data של השורות עם source_file=<שם הקובץ>, לפי sort_order. נבדק: כל 28 הקבצים משוחזרים זהים לגמרי.

| קובץ | מפתח הרשומות | טבלה |
|---|---|---|
| benefits.v10.json | items | benefits |
| scholarships.v10.json | items | scholarships |
| contacts.v10.json | contacts | contacts |
| courses-v10.json | courses | courses |
| professions.he-en.json | professions | professions |
| knowledge-base.v10.json | topics | kb_topics |
| knowledge-base.v10.json | faq | kb_faq |
| knowledge-base.v10.json | glossary | kb_glossary |
| knowledge-base.v10.json | guides | kb_guides |
| benefits-updates.v10.json | items | benefits_updates |
| deadlines-calendar.json | records | deadlines |
| worker-rights.json | records | worker_rights |
| big-trip.json | records | big_trip |
| military-recognition.json | records | military_recognition |
| employers.part1.json | records | employers |
| employers.part2.json | records | employers |
| employers.part3.json | records | employers |
| employers.part4.json | records | employers |
| employers.part5.json | records | employers |
| degrees-institutions.json | records | degree_institutions |
| degrees-programs.part1.json | records | degree_programs |
| degrees-programs.part2.json | records | degree_programs |
| degrees-programs.part3.json | records | degree_programs |
| degrees-programs.part4.json | records | degree_programs |
| preferred-work.json | records | preferred_work |
| volunteering.json | records | volunteering |
| entrepreneurship.json | records | entrepreneurship |
| cost-of-living.json | records | cost_of_living |
| mentoring.json | records | mentoring |
| localities.v10.json | localities | localities |
| mil-civil-dictionary.v10.json | roles | mil_civil_roles |
| mil-civil-dictionary.v10.json | ranks | mil_civil_ranks |
| mil-civil-dictionary.v10.json | courses | mil_civil_courses |
| mil-civil-dictionary.v10.json | jargon | mil_civil_jargon |
| tags.v10.json | (כל הקובץ) | catalog_meta key=tags |

## 9. אופליין ומטמון (PWA)
- לא מוחקים את קובצי ה-JSON/JS המקומיים. הם נשארים גיבוי לאופליין ולמקרה ש-Supabase לא זמין.
- סדר טעינה: (1) מטמון מקומי אם יש, מיד; (2) ברקע fetch מ-Supabase; (3) אם הצליח, מעדכנים מטמון ומסך; (4) אם נכשל, נשארים עם המטמון או עם הקובץ המקומי.
- מטמון: Cache Storage דרך ה-service worker (stale-while-revalidate לכתובות /rest/v1/), או IndexedDB. לא localStorage לטבלאות גדולות: employers (6,590) ו-degree_programs (2,346) גדולות מהמגבלה שלו.
- בדיקת עדכון זולה: catalogs?select=name,row_count,last_verified,loaded_at. אם loaded_at לא השתנה, לא צריך להוריד שוב.
- בטבלאות הגדולות אפשר לבחור רק עמודות (בלי data) לרשימה, ולהביא data רק למה שנפתח.

## 10. סדר עבודה מומלץ ל-Claude
1. ענף feature/supabase-catalogs-2026-12-13. להוסיף קובץ אחד, למשל data/supabase-client.js, עם הפונקציות מסעיף 6.
2. למצוא ב-repo כל מקום שטוען קטלוג מקובץ סטטי, ולהחליף בטעינה מהמסד עם נפילה לקובץ המקומי (סעיף 9). לא להמציא שמות קבצים: לחפש בקוד.
3. להעביר לקוד הקיים את r.data (הצורה המקורית), כך שמנוע ההתאמה, התגיות והשאלונים (כולל לוחם בודד וישיבות הסדר) לא משתנים.
4. לא לשלוח את הפרופיל, לא להוסיף auth, לא לכתוב למסד מהאתר.
5. לבדוק: אופליין (מצב טיסה) עובד מהמטמון; ספירות במסך תואמות לטבלת catalogs; אין 1000 שורות "חתוכות" (employers צריך 6,590).
6. לא למזג ל-main ולא לפרסם בלי אישור של לאבי.

## 11. נקודות פתוחות בנתונים (לא תוקנו, רק סומנו)
- תגיות studyStage:* ב-benefits (4) וב-kb_topics (4) לא ברשימה הסגורה.
- 25 הפניות "housing" ב-cost_of_living.related_ids לא מצביעות על id.
- רשומות בלי קישור מקור/תאריך מסומנות needs_check=true עם qa_flags (פירוט ב-qa-report-he.md).

## 12. עדכון המאגר בעתיד
הטעינה נעשתה בסקריפט (upsert לפי id, בטוח להרצה חוזרת). עדכון = לבנות v11 ולהריץ שוב את הטעינה; האתר לא צריך שינוי. רשומה שנמחקת מהמקור לא נמחקת אוטומטית מהמסד.
