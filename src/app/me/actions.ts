"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { PHOTO_BUCKET } from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

/** Turn system messages (WhatsApp / SMS) on or off for the signed-in user. */
export async function setMessagingConsent(formData: FormData) {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login?next=/me");
  const on = formData.get("on") === "1";
  await supabase.from("profiles").update({ messaging_consent_at: on ? new Date().toISOString() : null }).eq("id", user.id);
  revalidatePath("/me");
}

/**
 * Delete the signed-in user's account for good: the photo files first (only the user's own folder),
 * then the account itself in the DB, which takes the profile, chef page, photos, favorites and stats with it.
 * The user must type the confirmation word; admins can't delete themselves here.
 */
export async function deleteMyAccount(formData: FormData) {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login?next=/me");
  if (String(formData.get("confirm") ?? "").trim() !== "מחיקה") redirect("/me?delete=confirm#delete");

  const bucket = supabase.storage.from(PHOTO_BUCKET);
  for (let round = 0; round < 10; round++) {
    const { data: files } = await bucket.list(user.id, { limit: 100 });
    if (!files?.length) break;
    const { error } = await bucket.remove(files.map((f) => `${user.id}/${f.name}`));
    if (error) redirect("/me?delete=failed#delete");
  }

  const { error } = await supabase.rpc("delete_my_account");
  if (error) redirect(`/me?delete=${error.message.includes("admin") ? "admin" : "failed"}#delete`);

  await supabase.auth.signOut();
  redirect("/account-deleted");
}
