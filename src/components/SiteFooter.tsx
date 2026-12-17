import Link from "next/link";

/** Links every page needs: privacy policy and terms. */
export function SiteFooter() {
  return (
    <footer className="site-footer mx-auto flex max-w-5xl justify-center gap-4 px-6 py-6 text-xs text-ink/60">
      <Link href="/privacy">מדיניות פרטיות</Link>
      <span aria-hidden="true">·</span>
      <Link href="/terms">תנאי שימוש</Link>
    </footer>
  );
}
