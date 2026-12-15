"use client";

import Link from "next/link";

/** Shown when a page fails to load. "Try again" re-renders the page without a full reload. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-bold">משהו השתבש</h1>
      <p className="text-ink/70">הדף לא נטען. נסו שוב, ואם זה חוזר, חזרו לדף הבית.</p>
      <div className="flex gap-3">
        <button type="button" onClick={reset} className="rounded-full bg-brand px-6 py-3 font-semibold text-white">
          לנסות שוב
        </button>
        <Link href="/" className="rounded-full px-6 py-3 font-semibold ring-1 ring-ink/15">
          לדף הבית
        </Link>
      </div>
    </main>
  );
}
