import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";

/** Top bar shared by all customer and chef screens. The login screen never opens by itself (PRODUCT.md §5.9). */
export async function AppHeader() {
  const { user } = await getCurrentUser();

  return (
    <header className="sticky top-0 z-10 border-b border-ink/10 bg-cream/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-md items-center justify-between px-4">
        <Link href="/" className="text-2xl font-extrabold tracking-tight" aria-label="Chefa – לדף הבית">
          Chef<span className="text-brand">a</span>
        </Link>
        <Link
          href={user ? "/me" : "/login"}
          aria-label={user ? "האזור האישי" : "כניסה"}
          className="flex size-11 items-center justify-center rounded-full text-ink/80 hover:bg-ink/5"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-6"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
          </svg>
        </Link>
      </div>
    </header>
  );
}
