import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { OwnDeviceMarker } from "@/components/Tracking";
import { getCurrentUser } from "@/lib/auth";
import { STATUS_LABELS } from "@/lib/options";
import type { ListingStatus } from "@/lib/types";
import { setMessagingConsent, signOut } from "./actions";

/** Personal area: the chef's profile status, editing, and their stats. */
export default async function MePage() {
  const { supabase, user, profile } = await getCurrentUser();
  if (!user) redirect("/login?next=/me");

  const { data: chef } = await supabase
    .from("chefs")
    .select("id, display_name, slug, status, edit, edit_status")
    .eq("owner_id", user.id)
    .maybeSingle<{
      id: string;
      display_name: string | null;
      slug: string | null;
      status: ListingStatus;
      edit: object | null;
      edit_status: ListingStatus | null;
    }>();

  const name = profile?.full_name ?? user.email ?? "";
  const { data: consentRow } = await supabase
    .from("profiles")
    .select("messaging_consent_at")
    .eq("id", user.id)
    .maybeSingle<{ messaging_consent_at: string | null }>();
  const consent = !!consentRow?.messaging_consent_at;

  return (
    <>
      <AppHeader />
      {chef && <OwnDeviceMarker chefId={chef.id} />}
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
        <h1 className="text-2xl font-extrabold">שלום{name ? `, ${name}` : ""}</h1>

        <section className="rounded-3xl bg-white p-5 ring-1 ring-ink/5">
          <h2 className="text-lg font-bold">הפרופיל שלי ב-Chefa</h2>
          {chef ? (
            <div className="mt-3 flex flex-col gap-2">
              <p>{chef.display_name ?? "פרופיל ללא שם"}</p>
              <p className="text-sm text-ink/70">סטטוס: {STATUS_LABELS[chef.status]}</p>
              {chef.edit_status === "pending" && <p className="text-sm text-ink/70">יש שינויים שממתינים לאישור.</p>}
              {chef.edit_status === "changes_requested" && (
                <p className="text-sm font-medium text-brand">הצוות ביקש תיקונים בשינויים ששלחת.</p>
              )}
              {(chef.status === "draft" || chef.status === "changes_requested") && (
                <Link href="/join" className="mt-1 rounded-full bg-brand px-6 py-3 text-center font-semibold text-white">
                  {chef.status === "draft" ? "המשך בניית הפרופיל" : "תיקון ושליחה מחדש"}
                </Link>
              )}
              {chef.status === "approved" && chef.edit_status !== "pending" && (
                <Link href="/join?edit=1" className="rounded-full px-6 py-3 text-center font-semibold ring-1 ring-ink/15">
                  {chef.edit ? "המשך עריכת הפרופיל" : "עריכת הפרופיל"}
                </Link>
              )}
              {chef.status === "approved" && (
                <Link href="/me/stats" className="rounded-full bg-brand px-6 py-3 text-center font-semibold text-white">
                  החשיפה שלך: צפיות ופניות
                </Link>
              )}
              {chef.status === "approved" && chef.slug && (
                <Link href={`/chef/${chef.slug}`} className="font-semibold text-brand">
                  לצפייה בפרופיל
                </Link>
              )}
            </div>
          ) : (
            <div className="mt-3 flex flex-col gap-3">
              <p className="text-ink/70">עוד לא בנית פרופיל. שפים וחברות קייטרינג נרשמים כאן.</p>
              <Link href="/join" className="rounded-full bg-brand px-6 py-3 text-center font-semibold text-white">
                בניית פרופיל שף
              </Link>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-1 rounded-3xl bg-white p-5 ring-1 ring-ink/5">
          <h2 className="text-lg font-bold">בתור לקוח</h2>
          <Link href="/me/favorites" className="py-2 font-semibold text-brand">
            המועדפים שלי
          </Link>
          <Link href="/me/preferences" className="py-2 font-semibold text-brand">
            העדפות טעם
          </Link>
        </section>

        {profile?.role === "admin" && (
          <Link href="/admin" className="rounded-3xl bg-espresso p-5 font-semibold text-cream">
            מסך אדמין
          </Link>
        )}

        {chef && (
          <form action={setMessagingConsent} className="flex flex-col gap-2 rounded-3xl bg-white p-5 ring-1 ring-ink/5">
            <h2 className="text-lg font-bold">הודעות מ-Chefa</h2>
            <p className="text-sm text-ink/70">
              {consent
                ? "את/ה מקבל/ת הודעות מערכת בוואטסאפ או ב-SMS (אישור פרופיל, הערות, \"נסגרה ארוחה?\")."
                : "כרגע לא נשלחות אליך הודעות מערכת."}
            </p>
            <input type="hidden" name="on" value={consent ? "0" : "1"} />
            <button type="submit" className="min-h-11 rounded-full font-semibold ring-1 ring-ink/15">
              {consent ? "הפסקת ההודעות" : "הפעלת ההודעות"}
            </button>
          </form>
        )}

        <form action={signOut}>
          <button type="submit" className="h-12 w-full rounded-full ring-1 ring-ink/15">
            יציאה
          </button>
        </form>
      </main>
    </>
  );
}
