"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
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
