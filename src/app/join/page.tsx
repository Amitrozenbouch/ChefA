import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { getCurrentUser } from "@/lib/auth";

/** Chef signup entry – skeleton. The 7-step signup form is built in phase 2. */
export default async function JoinPage() {
  const { user } = await getCurrentUser();

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-6 px-6 py-10">
        <h1 className="text-3xl font-extrabold">הצטרפות ל-Chefa</h1>
        <p className="text-lg leading-relaxed text-ink/80">
          שפים פרטיים וחברות קייטרינג בונים כאן פרופיל עם תמונות, סיפור ודרכי יצירת קשר. אחרי אישור של הצוות, הפרופיל
          עולה לפיד ולקוחות פונים אליכם ישירות. ללא עמלות.
        </p>
        <ol className="flex flex-col gap-3 text-ink/80">
          <li>1. נכנסים עם חשבון גוגל</li>
          <li>2. ממלאים פרטים ומעלים תמונות מהטלפון</li>
          <li>3. רואים תצוגה מקדימה ושולחים לאישור</li>
        </ol>
        {user ? (
          <p className="rounded-2xl bg-white p-4 text-center ring-1 ring-ink/5">טופס ההרשמה ייפתח כאן בקרוב.</p>
        ) : (
          <Link href="/login?next=/join" className="rounded-full bg-brand px-6 py-3 text-center font-semibold text-white">
            כניסה והתחלה
          </Link>
        )}
      </main>
    </>
  );
}
