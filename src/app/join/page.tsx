import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { getCurrentUser } from "@/lib/auth";
import { photoUrl } from "@/lib/photos";
import type { Chef, ChefPhoto } from "@/lib/types";
import { draftFromChef, firstIncompleteStep } from "./draft";
import { SentScreen, SignupWizard } from "./SignupWizard";

export const metadata: Metadata = { title: "הצטרפות כשף – Chefa" };

/**
 * Chef signup. Guests see the intro and log in; a signed-in user gets the 7-step form, which continues
 * from their saved draft. A profile waiting for review shows the "sent" screen; an approved one links to it.
 */
export default async function JoinPage() {
  const { supabase, user, profile } = await getCurrentUser();
  if (!user) return <Intro />;

  const { data: chef } = await supabase.from("chefs").select("*").eq("owner_id", user.id).maybeSingle<Chef>();

  if (chef?.status === "pending") return <SentScreen />;
  if (chef?.status === "approved") return <Approved slug={chef.slug} />;

  let rows: ChefPhoto[] = [];
  if (chef) {
    const { data } = await supabase
      .from("chef_photos")
      .select("id, chef_id, storage_path, kind, position, status")
      .eq("chef_id", chef.id)
      .order("position");
    rows = (data ?? []) as ChefPhoto[];
  }

  const photos = rows.map((p) => ({
    id: p.id,
    storage_path: p.storage_path,
    kind: p.kind,
    position: p.position,
    url: photoUrl(p.storage_path),
  }));
  const draft = draftFromChef(chef, profile?.full_name ?? "");
  const step = chef ? firstIncompleteStep(draft, photos.some((p) => p.kind === "main")) : 1;

  return (
    <SignupWizard
      userId={user.id}
      initialDraft={draft}
      initialChefId={chef?.id ?? null}
      initialPhotos={photos}
      initialStep={chef?.status === "changes_requested" ? 1 : step}
      resubmit={chef?.status === "changes_requested"}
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
        <p className="text-ink/70">עריכה של פרופיל מאושר תתאפשר בקרוב.</p>
        {slug && (
          <Link href={`/chef/${slug}`} className="rounded-full bg-brand px-6 py-3 font-semibold text-white">
            לצפייה בפרופיל
          </Link>
        )}
      </main>
    </>
  );
}
