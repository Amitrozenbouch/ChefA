"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";

export type FavoriteResult = { ok: true; saved: boolean } | { ok: false; login: boolean };

/**
 * Save or unsave a chef for the signed-in customer. A new save is also counted for the chef's stats
 * (once per person a day, through record_event; the chef saving themself isn't counted).
 */
export async function toggleFavorite(chefId: string, save: boolean): Promise<FavoriteResult> {
  const { supabase, user } = await getCurrentUser();
  if (!user) return { ok: false, login: true };

  if (save) {
    const { error } = await supabase.from("favorites").upsert({ customer_id: user.id, chef_id: chefId }, { ignoreDuplicates: true });
    if (error) return { ok: false, login: false };
    await supabase.rpc("record_event", { p_chef_id: chefId, p_event: "save", p_session: null });
  } else {
    const { error } = await supabase.from("favorites").delete().eq("customer_id", user.id).eq("chef_id", chefId);
    if (error) return { ok: false, login: false };
  }

  revalidatePath("/me/favorites");
  return { ok: true, saved: save };
}
