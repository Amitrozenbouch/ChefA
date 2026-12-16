import { IS_STAGING } from "@/lib/env";

/** A strip on every page of the test site, so it's never mistaken for the real one. */
export function StagingBanner() {
  if (!IS_STAGING) return null;
  return (
    <div role="note" className="bg-espresso px-4 py-1.5 text-center text-xs font-semibold text-brand-light">
      אתר בדיקות · הנתונים כאן לא אמיתיים ולא מופיעים באתר החי
    </div>
  );
}
