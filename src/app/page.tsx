import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { ChefCard, type FeedChef } from "@/components/ChefCard";
import { PUBLIC_CHEF_COLUMNS } from "@/lib/chefFields";
import { OPTION_GROUPS, optionLabel } from "@/lib/options";
import { createClient } from "@/lib/supabase/server";
import type { ChefCategory } from "@/lib/types";

type Props = { searchParams: Promise<{ type?: string; food?: string }> };

const TABS: { type: ChefCategory | undefined; label: string }[] = [
  { type: undefined, label: "הכול" },
  { type: "private_chef", label: "שפים פרטיים" },
  { type: "catering", label: "קייטרינג" },
];

const FOOD_FILTERS = [...OPTION_GROUPS.meal, ...OPTION_GROUPS.cuisine];
const FEED_LIMIT = 60;

function href(type: string | undefined, food: string | undefined) {
  const q = new URLSearchParams();
  if (type) q.set("type", type);
  if (food) q.set("food", food);
  const s = q.toString();
  return s ? `/?${s}` : "/";
}

/**
 * The feed: approved chefs with their approved photos. Tabs for private chefs / catering, and an optional filter
 * by food type only (PRODUCT.md §5.6). Guests see everything; the login screen never pops up by itself.
 */
export default async function FeedPage({ searchParams }: Props) {
  const params = await searchParams;
  const type = params.type === "private_chef" || params.type === "catering" ? params.type : undefined;
  const food = params.food && FOOD_FILTERS.includes(params.food) ? params.food : undefined;

  const supabase = await createClient();
  let query = supabase
    .from("chefs")
    .select(`${PUBLIC_CHEF_COLUMNS}, chef_photos(storage_path, kind, position, status)`)
    .eq("status", "approved")
    .eq("chef_photos.status", "approved") // the chef's own pending photos stay out of the feed even for them
    .order("approved_at", { ascending: false })
    .limit(FEED_LIMIT);
  if (type) query = query.eq("category", type);
  if (food) query = query.contains("food_tags", [food]);
  const { data, error } = await query;
  const chefs = (data ?? []) as unknown as FeedChef[];

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-5">
        <nav aria-label="סוג" className="flex gap-2">
          {TABS.map((t) => (
            <Link
              key={t.label}
              href={href(t.type, food)}
              aria-current={t.type === type ? "page" : undefined}
              className={`min-h-11 rounded-full px-4 py-2.5 text-sm font-semibold ${
                t.type === type ? "bg-ink text-white" : "bg-white ring-1 ring-ink/15"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>

        <details className="rounded-2xl bg-white p-3 ring-1 ring-ink/5" open={!!food}>
          <summary className="cursor-pointer font-semibold">
            סינון לפי סוג אוכל{food ? `: ${optionLabel(food)}` : ""}
          </summary>
          <div className="mt-3 flex flex-wrap gap-2">
            {food && (
              <Link href={href(type, undefined)} className="rounded-full px-3 py-2 text-sm font-semibold text-brand">
                ניקוי הסינון
              </Link>
            )}
            {FOOD_FILTERS.map((id) => (
              <Link
                key={id}
                href={href(type, id)}
                aria-current={id === food ? "true" : undefined}
                className={`rounded-full px-3 py-2 text-sm ${id === food ? "bg-ink text-white" : "bg-cream"}`}
              >
                {optionLabel(id)}
              </Link>
            ))}
          </div>
        </details>

        {chefs.map((chef) => (
          <ChefCard key={chef.id} chef={chef} />
        ))}

        {chefs.length === 0 && (
          <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-ink/5">
            <p className="text-lg font-semibold">
              {error ? "לא הצלחנו לטעון את השפים" : food || type ? "אין עדיין שפים שמתאימים לסינון" : "עוד אין שפים בפיד"}
            </p>
            <p className="mt-2 text-ink/70">{error ? "נסו לרענן בעוד רגע." : "השפים הראשונים בדרך."}</p>
          </div>
        )}

        <Link href="/join" className="mt-2 rounded-full border border-brand px-6 py-3 text-center font-semibold text-brand">
          שף או קייטרינג? הצטרפו ל-Chefa
        </Link>
      </main>
    </>
  );
}
