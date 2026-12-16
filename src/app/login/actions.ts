"use server";

import { redirect } from "next/navigation";
import { IS_STAGING } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** Test site only: sign in as one of the test users with email and password. Refused on the real site. */
export async function signInWithTestUser(formData: FormData) {
  if (!IS_STAGING) redirect("/login");
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/me");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect(`/login?error=1&next=${encodeURIComponent(next)}`);
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/me");
}
