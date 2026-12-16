import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import type { ChefClient } from "@/lib/bookings";

/** The signed-in chef and their clients, for the booking and client pages. */
export async function loadChef(next: string) {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  const { data: chef } = await supabase.from("chefs").select("id").eq("owner_id", user.id).maybeSingle<{ id: string }>();
  if (!chef) redirect("/join");
  const { data } = await supabase.from("chef_clients").select("id, name, phone, notes").eq("chef_id", chef.id).order("name").limit(2000);
  return { supabase, chefId: chef.id, clients: (data ?? []) as ChefClient[] };
}

export const NOTES: Record<string, string> = {
  saved: "נשמר.",
  failed: "השמירה לא הצליחה. נסו שוב.",
  missing: "חסר שם.",
};
