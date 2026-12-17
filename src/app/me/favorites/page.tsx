import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BottomNav } from "@/components/BottomNav";
import { chefMeta, type FeedChef } from "@/components/ChefCard";
import { CheckIcon, HeartIcon } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";
import { PUBLIC_CHEF_COLUMNS } from "@/lib/chefFields";
import { ageFromBirthYear } from "@/lib/options";
import { collagePhotos, photoUrl } from "@/lib/photos";

export const metadata: Metadata = { title: "המועדפים שלי – Chefa", robots: { index: false } };

type Props = { searchParams: Promise<{ type?: string }> };

const TABS = [
  { type: undefined, label: "הכול" },
  { type: "private_chef", label: "שפים פרטיים" },
  { type: "catering", label: "קייטרינג" },
] as const;

/** The customer's saved chefs (design L6), newest save first. A chef who is no longer approved drops out by itself (RLS). */
export default async function FavoritesPage({ searchParams }: Props) {
  const { type: rawType } = await searchParams;
  const type = rawType === "private_chef" || rawType === "catering" ? rawType : undefined;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login?next=/me/favorites");

  const { data: favs } = await supabase
    .from("favorites")
    .select("chef_id, created_at")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false });
  const ids = ((favs ?? []) as { chef_id: string }[]).map((f) => f.chef_id);

  let chefs: FeedChef[] = [];
  if (ids.length > 0) {
    const { data } = await supabase
      .from("chefs")
      .select(`${PUBLIC_CHEF_COLUMNS}, chef_photos(storage_path, kind, position, status)`)
      .in("id", ids)
      .eq("status", "approved")
      .eq("chef_photos.status", "approved");
    const byId = new Map(((data ?? []) as unknown as FeedChef[]).map((c) => [c.id, c]));
    chefs = ids.map((id) => byId.get(id)).filter((c): c is FeedChef => !!c);
  }
  const shown = type ? chefs.filter((c) => c.category === type) : chefs;

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <header className="px-5 pt-10 pb-1.5">
        <h1 className="text-[30px] leading-tight font-extrabold tracking-tight">המועדפים</h1>
        <p className="text-sm text-ink/65">
          {chefs.length === 1 ? "שף אחד שמרתם" : `${chefs.length} שפים שמרתם`} · נשמרים בחשבון שלכם
        </p>
      </header>

      {chefs.length > 0 && (
        <nav aria-label="סינון" className="flex gap-2 px-5 py-2.5">
          {TABS.map((t) => {
            const on = t.type === type;
            return (
              <Link
                key={t.label}
                href={t.type ? `/me/favorites?type=${t.type}` : "/me/favorites"}
                aria-current={on ? "page" : undefined}
                className={`inline-flex h-[34px] items-center gap-1.5 rounded-full border-[1.5px] px-3.5 text-[13.5px] font-semibold ${
                  on ? "border-ink bg-ink text-white" : "border-sand bg-white"
                }`}
              >
                {on && <CheckIcon className="size-3.5" />}
                {t.label}
              </Link>
            );
          })}
        </nav>
      )}

      <main className="px-5 pt-1.5 pb-28">
        {chefs.length === 0 ? (
          <div className="mt-4 flex flex-col items-center gap-2 rounded-[30px] bg-white p-8 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-sand text-brand">
              <HeartIcon className="size-7" />
            </span>
            <p className="mt-1 text-lg font-bold">עוד לא שמרתם שפים</p>
            <p className="text-ink/65">לוחצים על הלב בכרטיס או בפרופיל, והשף נשמר כאן.</p>
            <Link href="/" className="mt-3 flex h-12 items-center rounded-full bg-brand px-6 font-bold text-white">
              לפיד
            </Link>
          </div>
        ) : shown.length === 0 ? (
          <p className="mt-4 text-center text-ink/65">אין כאן שפים מהסוג הזה.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3">
            {shown.map((chef) => {
              const photo = collagePhotos(chef.chef_photos ?? [])[0];
              const age = chef.category === "catering" ? null : ageFromBirthYear(chef.birth_year);
              return (
                <li key={chef.id}>
                  <Link href={`/chef/${chef.slug}`} className="relative block h-[230px] overflow-hidden rounded-[22px] bg-cocoa">
                    {photo && <Image src={photoUrl(photo.storage_path)} alt="" fill sizes="(max-width: 640px) 50vw, 220px" className="object-cover" />}
                    <span aria-hidden="true" className="absolute top-2.5 end-2.5 flex size-9 items-center justify-center rounded-full bg-white text-brand">
                      <HeartIcon className="size-[18px]" filled />
                    </span>
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-espresso/85 to-transparent px-3 pt-10 pb-3 text-white">
                      <b className="block truncate text-base font-extrabold">
                        {chef.display_name}
                        {age !== null && `, ${age}`}
                      </b>
                      <span className="block truncate text-[12.5px] text-white/85">{chefMeta({ ...chef, guests_min: null, guests_max: null })}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <BottomNav active="favorites" loggedIn tone="light" />
    </div>
  );
}
