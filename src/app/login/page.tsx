import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { getCurrentUser } from "@/lib/auth";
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
