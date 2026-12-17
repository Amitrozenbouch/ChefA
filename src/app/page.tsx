import Link from "next/link";
import { cookies } from "next/headers";
import { BottomNav } from "@/components/BottomNav";
import { ChefCard, type FeedChef } from "@/components/ChefCard";
import { getCurrentUser } from "@/lib/auth";
import { PUBLIC_CHEF_COLUMNS } from "@/lib/chefFields";
import { OPTION_GROUPS, optionLabel } from "@/lib/options";
import { collagePhotos, photoUrl } from "@/lib/photos";
import type { ChefCategory } from "@/lib/types";
import { FeedFilter } from "./FeedFilter";
import { Intro, LegalLinks } from "./Intro";

type Props = { searchParams: Promise<{ type?: string; food?: string; fav?: string }> };

const TABS: { type: ChefCategory | undefined; label: string }[] = [
  { type: undefined, label: "בשבילך" },
  { type: "private_chef", label: "שפים פרטיים" },
  { type: "catering", label: "קייטרינג" },
];

const FOOD_FILTERS = [...OPTION_GROUPS.meal, ...OPTION_GROUPS.cuisine];
const FEED_LIMIT = 60;

function href(type: string | undefined, foods: string[]) {
  const q = new URLSearchParams();
  if (type) q.set("type", type);
  if (foods.length) q.set("food", foods.join(","));
  const s = q.toString();
  return s ? `/?${s}` : "/";
}

/**
 * The feed (design L2): dark, one big card per chef, tabs for "for you" / private chefs / catering, and an optional
 * filter by food type only (PRODUCT.md §5.6), several types at once. Guests see everything; the login screen never
 * pops up by itself. On the very first visit the opening screen (L1) comes first.
 */
export default async function FeedPage({ searchParams }: Props) {
  const params = await searchParams;
  const type = params.type === "private_chef" || params.type === "catering" ? params.type : undefined;
  const foods = (params.food ?? "").split(",").filter((f) => FOOD_FILTERS.includes(f));

  const { supabase, user } = await getCurrentUser();
  const firstVisit = !params.type && !params.food && !params.fav && !user && !(await cookies()).get("chefa_intro");

  let query = supabase
    .from("chefs")
    .select(`${PUBLIC_CHEF_COLUMNS}, chef_photos(storage_path, kind, position, status)`)
    .eq("status", "approved")
    .eq("chef_photos.status", "approved") // the chef's own pending photos stay out of the feed even for them
    .order("approved_at", { ascending: false })
    .limit(FEED_LIMIT);
  if (type) query = query.eq("category", type);
  if (foods.length) query = query.overlaps("food_tags", foods);
  const { data, error } = await query;
  let chefs = (data ?? []) as unknown as FeedChef[];

  if (firstVisit) {
    const photos = chefs.flatMap((c) => collagePhotos(c.chef_photos ?? []).slice(0, 2)).slice(0, 12).map((p) => photoUrl(p.storage_path));
    return <Intro photos={photos} />;
  }

  // Signed-in customer: their favorites (for the hearts) and taste preferences. Preferences reorder the feed,
  // they never hide anyone – chefs matching more of the customer's tastes come first.
  let saved = new Set<string>();
  if (user) {
    const [{ data: favs }, { data: prefs }] = await Promise.all([
      supabase.from("favorites").select("chef_id").eq("customer_id", user.id),
      supabase.from("customer_preferences").select("food_tags").eq("customer_id", user.id).maybeSingle<{ food_tags: string[] }>(),
    ]);
    saved = new Set(((favs ?? []) as { chef_id: string }[]).map((f) => f.chef_id));
    const tastes = new Set(prefs?.food_tags ?? []);
    if (tastes.size > 0) {
      const score = (c: FeedChef) => c.food_tags.filter((t) => tastes.has(t)).length;
      chefs = chefs.map((c, i) => ({ c, i, s: score(c) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.c);
    }
  }

  return (
    <div data-dark-page className="mx-auto min-h-dvh max-w-md bg-espresso text-white">
      <header className="sticky top-0 z-30 flex items-center gap-2.5 bg-gradient-to-b from-espresso from-70% to-transparent px-4 pt-4 pb-3.5">
        <Link href="/" className="text-[26px] font-extrabold tracking-tight" aria-label="Chefa – לפיד">
          Chef<span className="text-brand-light">a</span>
        </Link>
        <span className="flex-1" />
        <FeedFilter options={FOOD_FILTERS.map((id) => ({ id, label: optionLabel(id) }))} selected={foods} type={type} />
      </header>

      <main className="pb-28">
        <nav aria-label="קטגוריה" className="flex gap-1.5 px-4 pb-3">
          {TABS.map((t) => {
            const on = t.type === type;
            return (
              <Link
                key={t.label}
                href={href(t.type, foods)}
                aria-current={on ? "page" : undefined}
                className={`flex h-[38px] items-center rounded-full px-4 text-[15px] font-extrabold ${on ? "bg-white/14 text-white" : "text-white/55"}`}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col gap-3.5">
          {chefs.map((chef, i) => (
            <ChefCard key={chef.id} chef={chef} saved={saved.has(chef.id)} loggedIn={!!user} priority={i === 0} />
          ))}
        </div>

        {chefs.length === 0 && (
          <div className="mx-5 my-5 flex flex-col items-center gap-2.5 rounded-[30px] bg-cocoa px-6 py-10 text-center">
            <p className="text-xl font-bold">{error ? "לא הצלחנו לטעון את השפים" : foods.length || type ? "עוד אין שפים בסוג הזה" : "עוד אין שפים בפיד"}</p>
            <p className="text-[14.5px] text-mist">{error ? "נסו לרענן בעוד רגע." : "נסו סוג אחר. שפים חדשים מצטרפים כל שבוע."}</p>
            {(foods.length > 0 || type) && (
              <Link href="/" className="mt-1.5 flex h-[46px] items-center rounded-full bg-white px-5.5 font-bold text-ink">
                הצגת כל השפים
              </Link>
            )}
          </div>
        )}

        <Link
          href="/join"
          className="mx-3 mt-4 block rounded-3xl border border-dashed border-white/25 p-4.5 text-center text-[14.5px] text-white"
        >
          <b className="text-brand-light">שף או קייטרינג?</b> מצטרפים ל-Chefa בחינם
        </Link>
        <LegalLinks />
      </main>

      <BottomNav active="feed" loggedIn={!!user} />
    </div>
  );
}
