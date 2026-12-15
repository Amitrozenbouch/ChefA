import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ChefCard, type FeedChef } from "@/components/ChefCard";
import { getCurrentUser } from "@/lib/auth";
import { PUBLIC_CHEF_COLUMNS } from "@/lib/chefFields";

export const metadata: Metadata = { title: "המועדפים שלי – Chefa", robots: { index: false } };

/** The customer's saved chefs, newest save first. A chef who is no longer approved drops out by itself (RLS). */
export default async function FavoritesPage() {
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

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
        <h1 className="text-2xl font-extrabold">המועדפים שלי</h1>
        {chefs.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-ink/5">
            <p className="font-semibold">עוד לא שמרת שפים</p>
            <p className="mt-2 text-ink/70">לוחצים על הלב בכרטיס או בפרופיל, והשף נשמר כאן.</p>
            <Link href="/" className="mt-4 inline-block font-semibold text-brand">
              לפיד
            </Link>
          </div>
        ) : (
          chefs.map((chef) => <ChefCard key={chef.id} chef={chef} saved loggedIn returnTo="/me/favorites" />)
        )}
      </main>
    </>
  );
}
