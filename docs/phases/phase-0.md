# שלב 0 – תשתית

התחיל: 9 בדצמבר 2026

## משימות
- [x] מאגר ב-GitHub: `Amitrozenbouch/ChefA`
- [x] שלד Next.js 16 עם Tailwind 4 ו-TypeScript
- [x] צבעים (טוקנים ב-`globals.css`), פונט Heebo, `lang="he" dir="rtl"`
- [x] פרויקט Supabase `chefa` בפרנקפורט, וחיבור דרך `src/lib/supabase`
- [x] בדיקת חיבור: `/api/health`
- [x] `CLAUDE.md`
- [x] `docs/PRODUCT.md` ו-`docs/ROADMAP.md`
- [x] פרויקט ב-Vercel (`chef-a`) מחובר למאגר, עם משתני הסביבה של Supabase, ושרת באזור fra1
- [x] האתר עולה בקישור https://chef-a.vercel.app, ו-`/api/health` מחזיר `ok: true`

## מוכן כש
יש אתר ריק בעברית עם הצבעים והפונט, שעולה לאוויר בקישור מ-Vercel, וכל שינוי ב-GitHub מעדכן אותו לבד.

## החלטות שהתקבלו בשלב
- עובדים בענן: GitHub + Vercel, בלי התקנות במחשב המקומי.
- השם: Chefa.
- Supabase באזור פרנקפורט (`eu-central-1`) – קרוב לישראל, והנתונים נשמרים באירופה.
- משתני סביבה: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
