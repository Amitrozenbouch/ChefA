import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { LEGAL } from "@/lib/legal";

/** Shared frame and text styles for /privacy and /terms. */
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-6 py-8 leading-relaxed">
        <h1 className="text-3xl font-extrabold">{title}</h1>
        <p className="text-sm text-ink/60">עודכן לאחרונה: {LEGAL.updated}</p>
        {LEGAL.draft && (
          <p className="rounded-2xl bg-brand/10 p-3 text-sm font-medium text-brand">
            טיוטה: המסמך עדיין לא נבדק על ידי עורך דין.
          </p>
        )}
        {children}
        <p className="pt-4 text-sm">
          <Link href="/" className="font-semibold text-brand">
            חזרה לאתר
          </Link>
        </p>
      </main>
    </>
  );
}

export const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="pt-4 text-xl font-bold">{children}</h2>;
export const P = ({ children }: { children: React.ReactNode }) => <p className="text-ink/85">{children}</p>;
export const UL = ({ children }: { children: React.ReactNode }) => <ul className="flex list-disc flex-col gap-1.5 ps-5 text-ink/85">{children}</ul>;
export const Mail = ({ address }: { address: string }) =>
  address.includes("@") ? (
    <a href={`mailto:${address}`} dir="ltr" className="font-semibold text-brand">
      {address}
    </a>
  ) : (
    <strong>{address}</strong>
  );
