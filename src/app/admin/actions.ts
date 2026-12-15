"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "./guard";

/** Approve a new profile (or an edit of an approved one), or send it back with notes. */
export async function reviewChef(formData: FormData) {
  const chefId = String(formData.get("chef_id") ?? "");
  const decision = formData.get("decision") === "approved" ? "approved" : "changes_requested";
  const notes = String(formData.get("notes") ?? "").trim();
  const back = `/admin/chefs/${chefId}`;

  const { supabase } = await requireAdmin(back);
  if (decision === "changes_requested" && !notes) redirect(`${back}?error=notes`);

  const { error } = await supabase.rpc("admin_review_chef", {
    p_chef_id: chefId,
    p_decision: decision,
    p_notes: notes || null,
  });
  if (error) redirect(`${back}?error=${error.message.includes("nothing to review") ? "stale" : "failed"}`);

  revalidatePath("/admin");
  revalidatePath("/");
  redirect(`/admin?done=${decision}`);
}

/** Flag one photo for the chef to replace, or take the flag back. */
export async function setPhotoFlag(formData: FormData) {
  const chefId = String(formData.get("chef_id") ?? "");
  const photoId = String(formData.get("photo_id") ?? "");
  const flag = formData.get("flag") === "1";
  const notes = String(formData.get("notes") ?? "").trim();
  const back = `/admin/chefs/${chefId}`;

  const { supabase } = await requireAdmin(back);
  const { error } = await supabase.rpc("admin_set_photo_flag", {
    p_photo_id: photoId,
    p_flag: flag,
    p_notes: notes || null,
  });
  if (error) redirect(`${back}?error=failed`);

  revalidatePath(back);
  redirect(back);
}

/** Send a connection test (WhatsApp, or SMS if WhatsApp isn't connected) to the number typed in /admin/messages. */
export async function sendTestMessage(formData: FormData) {
  const phone = String(formData.get("phone") ?? "").trim();
  const { supabase } = await requireAdmin("/admin/messages");
  const { error } = await supabase.rpc("admin_send_test_message", { p_phone: phone });
  revalidatePath("/admin/messages");
  redirect(`/admin/messages?test=${error ? (error.message.includes("bad phone") ? "phone" : "failed") : "sent"}`);
}

/** Launch day: delete every demo chef (and, through the DB, their photos rows, stats and favorites). */
export async function deleteDemoChefs(formData: FormData) {
  const { supabase } = await requireAdmin("/admin");
  if (String(formData.get("confirm") ?? "").trim() !== "מחיקה") redirect("/admin?demo=confirm");
  const { error } = await supabase.rpc("admin_delete_demo_chefs");
  revalidatePath("/admin");
  revalidatePath("/");
  redirect(`/admin?demo=${error ? "failed" : "deleted"}`);
}
