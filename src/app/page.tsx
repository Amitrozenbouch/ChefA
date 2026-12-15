import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { ChefCard } from "@/components/ChefCard";
import { createClient } from "@/lib/supabase/server";
import { PUBLIC_CHEF_COLUMNS } from "@/lib/chefFields";
import type { Chef } from "@/lib/types";

/** Feed – skeleton for phase 1: lists approved chefs from the database. The real feed is phase 4. */
export default async function FeedPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("chefs")
    .select(PUBLIC_CHEF_COLUMNS)
    .eq("status", "approved")
    .order("approved_at", { ascending: false })
    .limit(20);

  const chefs = (data ?? []) as Chef[];

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-5">
        {chefs.map((chef) => (
          <ChefCard key={chef.id} chef={chef} />
        ))}

        {chefs.length === 0 && (
          <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-ink/5">
            <p className="text-lg font-semibold">{error ? "לא הצלחנו לטעון את השפים" : "עוד אין שפים בפיד"}</p>
            <p className="mt-2 text-ink/70">{error ? "נסו לרענן בעוד רגע." : "השפים הראשונים בדרך."}</p>
          </div>
        )}

        <Link
          href="/join"
          className="mt-2 rounded-full border border-brand px-6 py-3 text-center font-semibold text-brand"
        >
          שף או קייטרינג? הצטרפו ל-Chefa
        </Link>
      </main>
    </>
  );
}
