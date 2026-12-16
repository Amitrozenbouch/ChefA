import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { getCurrentUser } from "@/lib/auth";
import { IS_STAGING } from "@/lib/env";
import { signInWithTestUser } from "./actions";
import { GoogleLoginButton } from "./GoogleLoginButton";

type Props = { searchParams: Promise<{ next?: string; error?: string }> };

/** Only internal paths are allowed as a post-login destination. */
function safeNext(next: string | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/me";
}

export default async function LoginPage({ searchParams }: Props) {
  const { next, error } = await searchParams;
  const destination = safeNext(next);

  const { user } = await getCurrentUser();
  if (user) redirect(destination);

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-6 px-6 py-10 text-center">
        <h1 className="text-3xl font-extrabold">כניסה ל-Chefa</h1>
        <p className="text-ink/70">
          שפים וחברות קייטרינג נכנסים כדי לבנות פרופיל. לקוחות יכולים לגלול ולפנות לשפים גם בלי להירשם.
        </p>
        {error && (
          <p role="alert" className="rounded-2xl bg-white p-3 text-brand ring-1 ring-brand/30">
            הכניסה לא הצליחה. נסו שוב.
          </p>
        )}
        <GoogleLoginButton next={destination} />
        {IS_STAGING && (
          <form action={signInWithTestUser} className="flex flex-col gap-3 rounded-3xl bg-white p-5 text-start ring-1 ring-ink/10">
            <h2 className="font-bold">כניסה כמשתמש בדיקה</h2>
            <input type="hidden" name="next" value={destination} />
            <label className="flex flex-col gap-1 text-sm font-semibold">
              משתמש
              <select name="email" className="rounded-xl border border-ink/15 px-3 py-2 font-normal">
                <option value="admin@chefa-test.example">אדמין</option>
                <option value="chef@chefa-test.example">שף מאושר</option>
                <option value="newchef@chefa-test.example">שף חדש (בלי פרופיל)</option>
                <option value="customer@chefa-test.example">לקוח</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              סיסמה
              <input name="password" type="password" required autoComplete="current-password" dir="ltr" className="rounded-xl border border-ink/15 px-3 py-2 font-normal" />
            </label>
            <button className="min-h-11 rounded-full bg-ink font-semibold text-white">כניסה</button>
          </form>
        )}
        <p className="text-sm text-ink/60">כניסה עם מספר טלפון תתווסף בקרוב.</p>
        <p className="text-xs text-ink/60">
          בכניסה את/ה מאשר/ת את{" "}
          <Link href="/terms" className="underline">
            תנאי השימוש
          </Link>{" "}
          ואת{" "}
          <Link href="/privacy" className="underline">
            מדיניות הפרטיות
          </Link>
          .
        </p>
      </main>
    </>
  );
}
