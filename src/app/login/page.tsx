import Link from "next/link";
import { redirect } from "next/navigation";
import { HeartIcon } from "@/components/icons";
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

  const forFavorites = destination.startsWith("/me/favorites") || destination.includes("fav=");
  const forChefs = destination.startsWith("/join");

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-6 pt-8 pb-10">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-[26px] font-extrabold tracking-tight" aria-label="Chefa – לפיד">
          Chef<span className="text-brand">a</span>
        </Link>
        <Link href="/" className="text-sm font-semibold text-ink/65">
          אולי אחר כך
        </Link>
      </div>

      <div className="mt-8 flex flex-col items-center gap-3 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-gradient-to-br from-brand-dark to-brand text-white">
          <HeartIcon className="size-7" filled />
        </span>
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">
          {forChefs ? "מצטרפים ל-Chefa" : forFavorites ? "שומרים לכם את השפים שאהבתם" : "כניסה ל-Chefa"}
        </h1>
        <p className="leading-relaxed text-ink/70">
          {forChefs
            ? "נכנסים עם גוגל, ובונים פרופיל בשלושה שלבים קצרים."
            : "כניסה של שנייה, והמועדפים מחכים לכם בכל מכשיר. אפשר לגלול ולפנות לשפים גם בלי להירשם."}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-2xl bg-white p-3 text-center font-semibold text-brand">
          הכניסה לא הצליחה. נסו שוב.
        </p>
      )}
      <GoogleLoginButton next={destination} />

      {IS_STAGING && (
        <form action={signInWithTestUser} className="flex flex-col gap-3 rounded-3xl bg-white p-5 text-start">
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

      <p className="text-center text-xs text-ink/60">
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
  );
}
