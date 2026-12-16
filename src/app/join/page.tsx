import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { getCurrentUser } from "@/lib/auth";
import { withEdit } from "@/lib/chefFields";
import { photoUrl } from "@/lib/photos";
import type { Chef, ChefPhoto, ChefReview } from "@/lib/types";
import { PREVIEW_STEP, draftFromChef, firstIncompleteStep } from "./draft";
import type { WizardPhoto } from "./PhotosStep";
import { SentScreen, SignupWizard } from "./SignupWizard";

export const metadata: Metadata = { title: "הצטרפות כשף – Chefa" };

type Props = { searchParams: Promise<{ edit?: string }> };

/**
 * Chef signup and profile editing.
 * - guest → intro and login
 * - no profile / draft → the form, continuing from the saved draft
 * - sent for review → "sent" screen
 * - changes requested → the form with the admin's notes
 * - approved → a link to the live profile and "edit"; edits wait for review while the live version stays up
 */
export default async function JoinPage({ searchParams }: Props) {
  const { edit } = await searchParams;
  const { supabase, user, profile } = await getCurrentUser();
  if (!user) return <Intro />;

  const { data: chef } = await supabase.from("chefs").select("*").eq("owner_id", user.id).maybeSingle<Chef>();

  if (chef?.status === "pending") return <SentScreen />;
  if (chef?.status === "approved" && chef.edit_status === "pending") return <SentScreen edit />;
  if (chef?.status === "approved" && !chef.edit && !edit) return <Approved slug={chef.slug} />;

  let photos: WizardPhoto[] = [];
  let notes: string[] = [];
  if (chef) {
    const { data } = await supabase
      .from("chef_photos")
      .select("id, chef_id, storage_path, kind, position, status")
      .eq("chef_id", chef.id)
      .order("position");
    photos = ((data ?? []) as ChefPhoto[]).map((p) => ({
      id: p.id,
      storage_path: p.storage_path,
      kind: p.kind,
      position: p.position,
      url: photoUrl(p.storage_path),
      flagged: p.status === "changes_requested",
      live: p.status === "approved",
    }));

    // Notes from the review that asked for changes (everything since the last time the chef sent the profile).
    const since = chef.status === "changes_requested" ? chef.submitted_at : chef.edit_status === "changes_requested" ? chef.edit_submitted_at : null;
    if (since) {
      const { data: reviews } = await supabase
        .from("chef_reviews")
        .select("id, chef_id, photo_id, decision, notes, created_at")
        .eq("chef_id", chef.id)
        .eq("decision", "changes_requested")
        .gte("created_at", since)
        .order("created_at");
      notes = ((reviews ?? []) as ChefReview[])
        .filter((r) => r.notes)
        .map((r) => (r.photo_id ? `תמונה: ${r.notes}` : (r.notes as string)));
    }
  }

  const mode = chef?.status === "approved" ? "edit" : chef?.status === "changes_requested" ? "resubmit" : "new";
  const { data: consent } = await supabase
    .from("profiles")
    .select("messaging_consent_at")
    .eq("id", user.id)
    .maybeSingle<{ messaging_consent_at: string | null }>();
  // New chefs start with the box ticked (they can untick it); returning chefs see what they chose.
  const draft = draftFromChef(chef ? withEdit(chef) : null, profile?.full_name ?? "", chef ? !!consent?.messaging_consent_at : true);
  const step =
    mode === "edit" ? PREVIEW_STEP : mode === "resubmit" ? 1 : chef ? firstIncompleteStep(draft, photos.some((p) => p.kind === "main")) : 1;

  return (
    <SignupWizard
      userId={user.id}
      initialDraft={draft}
      initialChefId={chef?.id ?? null}
      initialPhotos={photos}
      initialStep={step}
      mode={mode}
      notes={notes}
    />
  );
}

function Intro() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-6 px-6 py-10">
        <h1 className="text-3xl font-extrabold">הצטרפות ל-Chefa</h1>
        <p className="text-lg leading-relaxed text-ink/80">
          שפים פרטיים וחברות קייטרינג בונים כאן פרופיל עם תמונות, סיפור ודרכי יצירת קשר. אחרי אישור של הצוות, הפרופיל
          עולה לפיד ולקוחות פונים אליכם ישירות. ללא עמלות.
        </p>
        <ol className="flex flex-col gap-3 text-ink/80">
          <li>1. נכנסים עם חשבון גוגל</li>
          <li>2. ממלאים פרטים ומעלים תמונות מהטלפון</li>
          <li>3. רואים תצוגה מקדימה ושולחים לאישור</li>
        </ol>
        <Link href="/login?next=/join" className="rounded-full bg-brand px-6 py-3 text-center font-semibold text-white">
          כניסה והתחלה
        </Link>
      </main>
    </>
  );
}

function Approved({ slug }: { slug: string | null }) {
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-4 px-6 py-10 text-center">
        <h1 className="text-2xl font-extrabold">הפרופיל שלך מאושר ובאוויר</h1>
        <p className="text-ink/70">אפשר לערוך אותו. השינויים יעלו לאוויר אחרי אישור של הצוות, ועד אז הפרופיל הנוכחי נשאר.</p>
        {slug && (
          <Link href={`/chef/${slug}`} className="rounded-full bg-brand px-6 py-3 font-semibold text-white">
            לצפייה בפרופיל
          </Link>
        )}
        <Link href="/join?edit=1" className="rounded-full px-6 py-3 font-semibold ring-1 ring-ink/15">
          עריכת הפרופיל
        </Link>
      </main>
    </>
  );
}
