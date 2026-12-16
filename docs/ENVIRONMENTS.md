# שתי סביבות: אתר חי ואתר בדיקות

עודכן: 16 בדצמבר 2026

| | אתר חי | אתר בדיקות |
|---|---|---|
| כתובת | https://chef-a.vercel.app | https://chef-a-git-staging-amit-rozenbouch.vercel.app |
| ענף ב-GitHub | `main` | `staging` |
| מסד (Supabase) | `chefa` (`skbcuoazqarovjiprxxs`) | `chefa-staging` (`ijhmqjueqycrhbsaoslo`) |
| משתמשים | אמיתיים | משתמשי בדיקה, ואפשר לפתוח עוד |
| הודעות וואטסאפ / SMS | אמיתיות אחרי החיבור | תמיד במצב ניסיון: אין סודות של ספקים במסד הבדיקות |
| מנועי חיפוש, מדידה | פתוח למנועי חיפוש, Vercel Analytics פועל | חסום למנועי חיפוש, בלי מדידה |
| סימון | – | פס "אתר בדיקות" בראש כל עמוד |

## איך האתר יודע איפה הוא
ב-Vercel יש משתני סביבה שחלים רק על הענף `staging`:
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (של מסד הבדיקות), `NEXT_PUBLIC_APP_ENV=staging`, `NEXT_PUBLIC_SITE_URL`.
בקוד: `src/lib/env.ts` (`IS_STAGING`).

## משתמשי בדיקה (רק באתר הבדיקות)
| משתמש | אימייל | מה יש לו |
|---|---|---|
| אדמין | admin@chefa-test.example | תור אישורים, הודעות, מחיקת שפי דוגמה |
| שף מאושר | chef@chefa-test.example | פרופיל `test-chef` מאושר, יומן, סטטיסטיקה |
| שף חדש | newchef@chefa-test.example | בלי פרופיל – לבדוק הרשמה מההתחלה |
| לקוח | customer@chefa-test.example | מועדפים והעדפות |

הסיסמה המשותפת נמסרה לבעלים בצ'אט ולא נשמרת בקוד. במסך הכניסה של אתר הבדיקות יש טופס "כניסה כמשתמש בדיקה"; באתר החי הוא לא מופיע, והפעולה שלו נחסמת בשרת.
אפשר גם להיכנס עם גוגל לאתר הבדיקות, אחרי שמגדירים את גוגל גם במסד הבדיקות (למטה).

## הכתובת של כל מסד
כל מסד שומר את הכתובת שלו ב-Vault (`project_url`). פעולות שקוראות לפונקציות השרת (שליחת הודעות, ייבוא יומנים) משתמשות ב-`public.edge_function_url(...)`, ולכן אותו migration עובד בשני המסדים.
במסד חדש מגדירים פעם אחת:
`select vault.create_secret('https://<ref>.supabase.co', 'project_url', 'Base URL of this project');`

## סדר עבודה
1. כותבים קוד על `staging`, דוחפים, ואתר הבדיקות מתעדכן.
2. migration חדש: קודם על `chefa-staging`, ואחר כך על `chefa`.
3. Edge Function חדשה או מעודכנת: מעלים לשני הפרויקטים.
4. בודקים באתר הבדיקות, ואז ממזגים ל-`main`.

## כניסה עם גוגל לאתר הבדיקות (רשות, הבעלים)
1. Google Cloud → APIs & Services → Credentials → הלקוח "Chefa Web (Supabase)" → Authorized redirect URIs → מוסיפים `https://ijhmqjueqycrhbsaoslo.supabase.co/auth/v1/callback`.
2. Supabase → פרויקט `chefa-staging` → Authentication → Sign In / Providers → Google → מפעילים ומדביקים את אותו Client ID ו-Client Secret.
3. Supabase → `chefa-staging` → Authentication → URL Configuration: Site URL = כתובת אתר הבדיקות, ובשדה Redirect URLs מוסיפים `https://chef-a-git-staging-amit-rozenbouch.vercel.app/**`.

## לשים לב
- מסד חינמי שלא נעשה בו שימוש שבוע נכנס להשהיה. מפעילים אותו מחדש בדשבורד של Supabase.
- האתר הבדיקות מוגן ב-Vercel כמו האתר החי: נכנסים עם חשבון Vercel או עם קישור שיתוף.
- הפרויקט הריק הישן "Amitrozenbouch's Project" (הודו) הושהה כדי לפנות מקום. אפשר למחוק אותו מהדשבורד.
