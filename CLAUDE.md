# CLAUDE.md – הוראות עבודה בפרויקט Chefa

המסמך הזה מתאר **איך** בונים. **מה** בונים מופיע ב-`docs/PRODUCT.md`, וסדר העבודה ב-`docs/ROADMAP.md`. קוראים את שניהם לפני שמתחילים שלב.

## הסטאק

| שכבה | כלי |
|---|---|
| מסכים | Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 4 |
| נתונים, כניסה, קבצים | Supabase (Postgres + RLS, Auth, Storage) – אתר חי: פרויקט `chefa`, ref `skbcuoazqarovjiprxxs`. אתר בדיקות: פרויקט `chefa-staging`, ref `ijhmqjueqycrhbsaoslo`. שניהם בפרנקפורט (`eu-central-1`) |
| אתר בדיקות | הענף `staging` ב-GitHub עולה ל-https://chef-a-git-staging-amit-rozenbouch.vercel.app, עם מסד הבדיקות. פירוט ב-`docs/ENVIRONMENTS.md` |
| אירוח | Vercel – פרויקט `chef-a` (אזור השרת fra1, ליד Supabase), מחובר ל-`Amitrozenbouch/ChefA`, כל push ל-`main` עולה לאוויר |
| כניסה עם גוגל | Google Cloud – פרויקט `chefa-517810`, לקוח OAuth "Chefa Web (Supabase)". אדמין: rozenbouch16@gmail.com |
| שרת | Server Actions / Route Handlers ב-Next.js; Supabase Edge Functions ו-Cron להודעות ומשימות מתוזמנות |

## מבנה התיקיות

```
src/app/            דפים ו-Route Handlers (App Router)
src/components/     רכיבי UI משותפים
src/lib/supabase/   client.ts (דפדפן) ו-server.ts (שרת)
supabase/migrations/ כל שינוי במסד נתונים, קובץ SQL לכל שינוי
docs/               PRODUCT.md, ROADMAP.md, phases/
```

## חוקים קבועים

### עברית ומימין לשמאל
- `<html lang="he" dir="rtl">` כבר מוגדר. לא מגדירים `dir` מחדש ברכיבים.
- משתמשים **רק** במחלקות לוגיות: `ms-`/`me-`, `ps-`/`pe-`, `start-`/`end-`, `text-start`/`text-end`, `rounded-s-`/`rounded-e-`. לא `ml-`/`mr-`/`left-`/`right-`/`text-left`.
- אייקונים של כיוון (חצים, "הבא") מתהפכים: `rtl:rotate-180`.
- מספרי טלפון, כתובות אימייל וקישורים בתוך טקסט עברי עוטפים ב-`<bdi>` או `dir="ltr"`.
- כל הטקסט שמוצג למשתמש בעברית.

### עיצוב
- צבעים רק מהטוקנים שב-`src/app/globals.css`: `brand`, `brand-dark`, `brand-light`, `ink`, `cream`, `sand`, `mist`, `espresso`, `cocoa` (פלטה ירוקה מ-17.12). לא כותבים קודי צבע ישירות במחלקות.
- פונט Heebo, מוגדר ב-`layout.tsx`.
- קודם כל טלפון: בונים ל-375px ומרחיבים משם.
- העיצוב הנוכחי: "Chefa – עיצוב מסכים" https://claude.ai/artifact/HJvVLtWUh6kqsy612einTN (עמוד "עיצוב סופי · סגנון טינדר") – בונים לפיו. הקנבס הישן: https://claude.ai/artifact/BJzyHw5mJ5hrELQ61jn1Xe

### נתונים ואבטחה
- **RLS פעיל על כל טבלה**, עם מדיניות מפורשת לפי טבלת ההרשאות ב-PRODUCT.md §8.
- בצד הלקוח רק `NEXT_PUBLIC_SUPABASE_URL` ו-`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. המפתח הסודי (secret / service_role) לעולם לא בקוד, לא בקובץ שנשמר ב-git ולא במשתנה שמתחיל ב-`NEXT_PUBLIC_`.
- כל שינוי סכמה נשמר כקובץ ב-`supabase/migrations/` באותו commit שבו הוא מופעל.
- שומרים **שנת לידה** של השף (`birth_year`) ולא גיל; הגיל מחושב בתצוגה (השנה פחות שנת הלידה). העמודה `birth_date` הישנה לא בשימוש.
- תמונות ב-Supabase Storage. העלאה רק מהמכשיר (קובץ/מצלמה), אף פעם לא מקישור.

### Next.js 16
- `cookies()`, `headers()` ו-`params` הם async – תמיד `await`.
- רענון סשן של Supabase נעשה ב-`src/proxy.ts` (מה שהיה `middleware.ts` בגרסאות קודמות).
- המשתמש המחובר והפרופיל שלו: `getCurrentUser()` מ-`src/lib/auth.ts`.

### נתונים – מוסכמות
- רשימות בחירה (אזור, סוג ארוחה, מטבח, אירוע, שירות קייטרינג) בטבלה `options`, ואצל השף נשמרים מזהים באנגלית. התוויות בעברית גם ב-`src/lib/options.ts` – כשמוסיפים אפשרות, מעדכנים את שניהם.
- הסטטוס של שף משתנה **רק** דרך הפונקציות `submit_chef_for_review` ו-`admin_review_chef`. לשף אין הרשאת עדכון לעמודה `status`.
- טיפוסי השורות ב-`src/lib/types.ts` (כתובים ידנית, עד שנייצר אותם מ-Supabase).
- שפי דוגמה מסומנים `is_demo = true` ונמחקים לפני ההשקה.

### חוקים עסקיים שהקוד חייב לכבד (PRODUCT.md §5)
אין מחירים בשום מקום · כל פרופיל ופוסט עובר אישור אדמין לפני שהוא מוצג · סעיף ריק לא מוצג · סינון לפי סוג אוכל בלבד · כל לחיצה על כפתור יצירת קשר נספרת · מסך הכניסה ללקוח לא קופץ מעצמו.

## תהליך עבודה
0. **לוח המצב** של הפרויקט: https://claude.ai/artifact/AMibv93x6wDzgjuEjnR2g3 (מסמך ב-Claude). בתחילת שיחה קוראים אותו. בסוף שיחה מעדכנים בו: שורה ביומן העבודה, סטטוס בטבלת השלבים, "איפה אנחנו עומדים עכשיו", החלטות ושאלות פתוחות.
   - בכל רגע יש **שיחת בנייה אחת** שעובדת על הקוד (שיחה לכל שלב). שיחות ניהול, משפטי ושיווק לא משנות קוד.
1. בתחילת שלב: יוצרים `docs/phases/phase-N.md` עם המשימות ותנאי "מוכן כש".
2. **קודם אתר הבדיקות, אחר כך האתר החי** (`docs/ENVIRONMENTS.md`):
   - עובדים על הענף `staging`. שינוי במסד מופעל קודם על `chefa-staging`, ורק אחרי שנבדק – על `chefa`. אותו קובץ migration לשניהם.
   - בקובץ migration לא כותבים כתובת של פרויקט. קריאה לפונקציית שרת נעשית דרך `public.edge_function_url('<name>')`.
   - פונקציית שרת (Edge Function) מעלים לשני הפרויקטים.
   - אחרי שהבעלים בדק באתר הבדיקות (או שהשינוי קטן ונבדק אוטומטית), ממזגים `staging` ל-`main` (`git merge --ff-only`) ודוחפים. כל commit צריך לעבור build.
3. אין גישה ל-npm בסשן הענן, ולכן הבדיקה היא ה-build של Vercel: אחרי כל push בודקים שהפריסה הצליחה (`/api/health` מחזיר `ok: true`) – גם באתר הבדיקות וגם באתר החי.
4. בסוף שלב: מעדכנים את הסטטוס ב-`docs/ROADMAP.md` ואת השאלות הפתוחות ב-`docs/PRODUCT.md`, וגם את המסמכים בפרויקט ב-claude.ai.
