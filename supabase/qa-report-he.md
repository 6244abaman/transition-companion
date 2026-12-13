# דוח בדיקות (QA) — העברת מאגרי מומנטום v10 ל-Supabase

תאריך: 2026-12-13 · פרויקט: jkkkcaygeorrpyuvvujj · כתובת: https://jkkkcaygeorrpyuvvujj.supabase.co

## סיכום בשורה אחת
כל הבדיקות עברו: 13,568 רשומות ב-27 טבלאות, כולן נקראו בחזרה דרך ה-REST עם המפתח הציבורי והושוו לקובצי המקור — 0 חסרות, 0 עודפות, 0 הבדלים.

## 1. לפני הטעינה: האם נטענה הגרסה העדכנית (v10)
- מקור הנתונים: maagarim-v10/existing, maagarim-v10/new, maagarim-v10/professions. אלה קובצי v10 המלאים אחרי המיזוג (build_v10.py בנה אותם מ-v9 + מודולי v10), לא קובצי דלתא.
- נבדק מול קובצי v9 (תיקיית stage): בכל קטלוג כל ה-ids של v9 קיימים ב-v10 (0 רשומות שאבדו), והתוספות תואמות ל-README-v10 (הטבות +13, מלגות +5, שאלות נפוצות +2, מועדים +1, זכויות עובדים +3, טיול גדול +1, הכרה צבאית +1).
- אין ids כפולים בשום טבלה (כולל מעסיקים מ-5 חלקים ותוכניות תואר מ-4 חלקים), ואין רשומה בלי id.
- כל רשומה שאין לה קישור מקור או תאריך אימות סומנה needs_check=true, והסיבה נשמרה בעמודה qa_flags (no_source_url / no_verified_date). לא הומצא שום קישור או תאריך.

## 2. ספירות: מקור מול מסד הנתונים (נקרא דרך REST עם המפתח הציבורי)
| טבלה | במקור | ב-DB (REST) | דפים של 1000 | חסרות | עודפות | הבדלי data | הבדלי עמודות |
|---|---|---|---|---|---|---|---|
| benefits | 272 | 272 | 1 | 0 | 0 | 0 | 0 |
| scholarships | 374 | 374 | 1 | 0 | 0 | 0 | 0 |
| contacts | 190 | 190 | 1 | 0 | 0 | 0 | 0 |
| courses | 439 | 439 | 1 | 0 | 0 | 0 | 0 |
| professions | 123 | 123 | 1 | 0 | 0 | 0 | 0 |
| kb_topics | 113 | 113 | 1 | 0 | 0 | 0 | 0 |
| kb_faq | 131 | 131 | 1 | 0 | 0 | 0 | 0 |
| kb_glossary | 133 | 133 | 1 | 0 | 0 | 0 | 0 |
| kb_guides | 5 | 5 | 1 | 0 | 0 | 0 | 0 |
| benefits_updates | 57 | 57 | 1 | 0 | 0 | 0 | 0 |
| deadlines | 51 | 51 | 1 | 0 | 0 | 0 | 0 |
| worker_rights | 24 | 24 | 1 | 0 | 0 | 0 | 0 |
| big_trip | 14 | 14 | 1 | 0 | 0 | 0 | 0 |
| military_recognition | 22 | 22 | 1 | 0 | 0 | 0 | 0 |
| employers | 6590 | 6590 | 7 | 0 | 0 | 0 | 0 |
| degree_institutions | 61 | 61 | 1 | 0 | 0 | 0 | 0 |
| degree_programs | 2346 | 2346 | 3 | 0 | 0 | 0 | 0 |
| preferred_work | 570 | 570 | 1 | 0 | 0 | 0 | 0 |
| volunteering | 113 | 113 | 1 | 0 | 0 | 0 | 0 |
| entrepreneurship | 43 | 43 | 1 | 0 | 0 | 0 | 0 |
| cost_of_living | 26 | 26 | 1 | 0 | 0 | 0 | 0 |
| mentoring | 85 | 85 | 1 | 0 | 0 | 0 | 0 |
| localities | 1349 | 1349 | 2 | 0 | 0 | 0 | 0 |
| mil_civil_roles | 203 | 203 | 1 | 0 | 0 | 0 | 0 |
| mil_civil_ranks | 17 | 17 | 1 | 0 | 0 | 0 | 0 |
| mil_civil_courses | 63 | 63 | 1 | 0 | 0 | 0 | 0 |
| mil_civil_jargon | 154 | 154 | 1 | 0 | 0 | 0 | 0 |
| catalog_meta | 29 | 29 | 1 | 0 | 0 | 0 | — |
| catalogs | 28 | 28 | 1 | — | — | — | — |

## 3. השוואה שדה-שדה
- לא רק מדגם: **כל** הרשומות נקראו בחזרה, ובכל אחת עמודת data (הרשומה המקורית המלאה) הושוותה לרשומת המקור, וגם כל העמודות המקודמות (title_he, title_en, category, region, tags, tag_list, elig, related_ids, source_url, verified, needs_check ועמודות ייחודיות לטבלה). תוצאה: 0 הבדלים.
- בדיקת שחזור: מכל טבלה + catalog_meta שוחזרו כל 28 קובצי המקור (כולל חלקי מעסיקים ותוכניות) והושוו לקבצים המקוריים: 28 מתוך 28 זהים לגמרי. כלומר אפשר לשחזר כל קובץ JSON מהמסד בלי לאבד כלום.
- מדגם ids שנבדקו (5 אקראיים לכל טבלה, seed=13) נשמר ב-qa-results.json.

## 4. אבטחה והרשאות (RLS)
- RLS פעיל על כל 29 הטבלאות החדשות, לכל אחת מדיניות אחת public_read (SELECT בלבד ל-anon ול-authenticated). אין הרשאות INSERT/UPDATE/DELETE ל-anon (נבדק ב-has_table_privilege).
- ניסיון הוספה עם המפתח הציבורי: HTTP 401 permission denied. עדכון: HTTP 401. מחיקה: HTTP 401. הוספה עם המפתח החדש (publishable): HTTP 401. שום שורת בדיקה לא נשארה במסד.
- בודק האבטחה של Supabase (Security Advisor) לא מצא שום בעיה בטבלאות החדשות. האזהרות שהוא כן מציג שייכות לטבלאות/פונקציות שהיו בפרויקט קודם (trips, user_trips וכו׳) — לא נגעתי בהן.

## 5. קשרים בין טבלאות (שלמות)
- מפתחות זרים (FK) אמיתיים, 0 הפניות שבורות: degree_programs.institution_id→degree_institutions (2,346), employers.locality_id→localities (5,752), employers.preferred_work_sector_id→preferred_work (6,469), courses.profession_id→professions (395).
- הפניות במערכים (לא FK, נבדקו, 0 שבורות): localities.local_scholarship_ids→scholarships (1,242), localities.local_benefit_ids→benefits (1,596), localities.youth_center_id→contacts (159), courses.also_profession_ids→professions (14), mil_civil_roles.profession_ids→professions (70), benefits_updates.affects_ids (59), contacts.handles_ids (316), kb_faq.tool_links (91).
- related_ids: כל ההפניות נמצאות באחת הטבלאות, חוץ מ-25 הפניות בטבלת cost_of_living לערך "housing", שאינו id של רשומה בשום טבלה (נראה כמו שם נושא ולא id). זה כך בקובץ המקור; לא שיניתי.

## 6. תגיות
- כל התגיות נבדקו מול הרשימה הסגורה ב-tags.v10.json (שמורה במסד ב-catalog_meta, key=tags).
- חריגה בטבלה benefits: studyStage:accepted ×2, studyStage:not_yet ×1, studyStage:applied ×1 — הקבוצה studyStage לא מופיעה ברשימה הסגורה. זה מגיע מקובץ המקור; לא שיניתי. כדאי להחליט אם להוסיף את studyStage לרשימה או להסיר אותה מהרשומות.
- חריגה בטבלה kb_topics: studyStage:accepted ×2, studyStage:not_yet ×1, studyStage:applied ×1 — הקבוצה studyStage לא מופיעה ברשימה הסגורה. זה מגיע מקובץ המקור; לא שיניתי. כדאי להחליט אם להוסיף את studyStage לרשימה או להסיר אותה מהרשומות.
- כל שאר התגיות בכל הטבלאות תקינות.

| טבלה | רשומות עם תגיות |
|---|---|
| benefits | 272 / 272 |
| scholarships | 374 / 374 |
| contacts | 0 / 190 |
| courses | 439 / 439 |
| professions | 123 / 123 |
| kb_topics | 71 / 113 |
| kb_faq | 0 / 131 |
| kb_glossary | 0 / 133 |
| kb_guides | 0 / 5 |
| benefits_updates | 57 / 57 |
| deadlines | 51 / 51 |
| worker_rights | 24 / 24 |
| big_trip | 14 / 14 |
| military_recognition | 22 / 22 |
| employers | 6590 / 6590 |
| degree_institutions | 61 / 61 |
| degree_programs | 2346 / 2346 |
| preferred_work | 570 / 570 |
| volunteering | 113 / 113 |
| entrepreneurship | 43 / 43 |
| cost_of_living | 26 / 26 |
| mentoring | 85 / 85 |
| localities | 0 / 1349 |
| mil_civil_roles | 0 / 203 |
| mil_civil_ranks | 0 / 17 |
| mil_civil_courses | 0 / 63 |
| mil_civil_jargon | 0 / 154 |

## 7. סטטיסטיקת חוסרים ו-needs_check
needs_check = הרשומה עצמה מסומנת לבדיקה (needsCheck, elig.needsCheck, מקור שלא נקרא ישירות) או שחסר לה קישור/תאריך. field_needs_check = שמות שדות בודדים שסומנו לבדיקה (למשל costNeedsCheck, documentsNeedsCheck, priority) גם כשהרשומה עצמה בסדר.

| טבלה | רשומות | needs_check | שדה לבדיקה | בלי קישור מקור | בלי תאריך אימות | בלי כותרת באנגלית |
|---|---|---|---|---|---|---|
| benefits | 272 | 44 | 269 | 5 | 2 | 0 |
| scholarships | 374 | 124 | 373 | 5 | 0 | 1 |
| contacts | 190 | 70 | 0 | 6 | 0 | 0 |
| courses | 439 | 325 | 426 | 0 | 0 | 0 |
| professions | 123 | 0 | 123 | 0 | 0 | 0 |
| kb_topics | 113 | 22 | 0 | 22 | 0 | 58 |
| kb_faq | 131 | 6 | 0 | 0 | 0 | 0 |
| kb_glossary | 133 | 26 | 0 | 26 | 22 | 0 |
| kb_guides | 5 | 0 | 0 | 0 | 0 | 0 |
| benefits_updates | 57 | 0 | 0 | 0 | 0 | 0 |
| deadlines | 51 | 14 | 0 | 0 | 0 | 0 |
| worker_rights | 24 | 4 | 0 | 0 | 0 | 0 |
| big_trip | 14 | 6 | 0 | 0 | 0 | 0 |
| military_recognition | 22 | 9 | 0 | 0 | 0 | 0 |
| employers | 6590 | 6589 | 0 | 0 | 0 | 0 |
| degree_institutions | 61 | 61 | 0 | 0 | 0 | 0 |
| degree_programs | 2346 | 2346 | 0 | 0 | 0 | 0 |
| preferred_work | 570 | 567 | 0 | 0 | 0 | 0 |
| volunteering | 113 | 112 | 0 | 0 | 0 | 0 |
| entrepreneurship | 43 | 14 | 0 | 0 | 0 | 0 |
| cost_of_living | 26 | 3 | 0 | 0 | 0 | 0 |
| mentoring | 85 | 78 | 0 | 0 | 0 | 0 |
| localities | 1349 | 25 | 1349 | 25 | 0 | 131 |
| mil_civil_roles | 203 | 153 | 0 | 100 | 0 | 5 |
| mil_civil_ranks | 17 | 17 | 0 | 17 | 17 | 0 |
| mil_civil_courses | 63 | 60 | 0 | 60 | 0 | 0 |
| mil_civil_jargon | 154 | 154 | 0 | 154 | 66 | 1 |

## 8. גודל
- הטבלאות החדשות תופסות 50 MB (כולל אינדקסים). כל מסד הנתונים: 64 MB מתוך 500MB בתוכנית החינמית.

## 9. מה לא נעשה בכוונה
- לא נמחקה ולא שונתה שום טבלה שהייתה בפרויקט קודם. לא נוצר פרויקט חדש.
- לא שונה האתר החי ולא נדחף שום קוד ל-Git.
- לא תוקנו נתונים בקובצי המקור (studyStage, housing, שדות חסרים) — רק סומנו.
