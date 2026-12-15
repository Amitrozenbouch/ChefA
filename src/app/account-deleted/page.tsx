import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "החשבון נמחק – Chefa", robots: { index: false } };

export default function AccountDeletedPage() {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-bold">החשבון נמחק</h1>
      <p className="text-ink/70">החשבון וכל הפרטים שקשורים אליו נמחקו מ-Chefa.</p>
      <Link href="/" className="rounded-full bg-brand px-6 py-3 font-semibold text-white">
        לדף הבית
      </Link>
    </main>
  );
}
