import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { AppHeader } from "@/components/AppHeader";
import { getCurrentUser } from "@/lib/auth";
import { OPTION_GROUPS, optionLabel } from "@/lib/options";

export const metadata: Metadata = { title: "העדפות טעם – Chefa", robots: { index: false } };

type Props = { searchParams: Promise<{ saved?: string }> };

const GROUPS = [
  { title: "סוגי ארוחות", ids: OPTION_GROUPS.meal },
  { title: "מטבחים", ids: OPTION_GROUPS.cuisine },
];

async function savePreferences(formData: FormData) {
  "use server";
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login?next=/me/preferences");
  const allowed = [...OPTION_GROUPS.meal, ...OPTION_GROUPS.cuisine];
  const food_tags = [...new Set(formData.getAll("food").map(String).filter((t) => allowed.includes(t)))];
  await supabase.from("customer_preferences").upsert({ customer_id: user.id, food_tags });
  revalidatePath("/");
  redirect("/me/preferences?saved=1");
}

/** Taste preferences: the feed shows matching chefs first (nobody is hidden). Optional, like the whole customer account. */
export default async function PreferencesPage({ searchParams }: Props) {
  const { saved } = await searchParams;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login?next=/me/preferences");

  const { data } = await supabase
    .from("customer_preferences")
    .select("food_tags")
    .eq("customer_id", user.id)
    .maybeSingle<{ food_tags: string[] }>();
  const chosen = new Set(data?.food_tags ?? []);

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
        <div>
          <h1 className="text-2xl font-extrabold">העדפות טעם</h1>
          <p className="mt-1 text-ink/70">מה בא לך? שפים שמתאימים יופיעו ראשונים בפיד. אף שף לא מוסתר.</p>
        </div>

        {saved && (
          <p role="status" className="rounded-2xl bg-white p-3 ring-1 ring-ink/10">
            נשמר. הפיד מסודר עכשיו לפי הטעם שלך.
          </p>
        )}

        <form action={savePreferences} className="flex flex-col gap-5">
          {GROUPS.map((g) => (
            <fieldset key={g.title} className="flex flex-col gap-2">
              <legend className="mb-2 font-bold">{g.title}</legend>
              <div className="flex flex-wrap gap-2">
                {g.ids.map((id) => (
                  <label
                    key={id}
                    className="flex min-h-11 cursor-pointer items-center rounded-full border border-ink/20 bg-white px-4 text-sm font-medium has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-white"
                  >
                    <input type="checkbox" name="food" value={id} defaultChecked={chosen.has(id)} className="sr-only" />
                    {optionLabel(id)}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <button type="submit" className="min-h-12 rounded-full bg-brand font-bold text-white">
            שמירה
          </button>
        </form>

        <Link href="/me" className="font-semibold text-brand">
          חזרה לאזור האישי
        </Link>
      </main>
    </>
  );
}
