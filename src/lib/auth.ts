import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/** The signed-in user and their profile row, or nulls for a guest (or when Supabase is unreachable). */
export async function getCurrentUser() {
  const supabase = await createClient();
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { supabase, user: null, profile: null };

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, role, full_name, phone")
      .eq("id", user.id)
      .maybeSingle<Profile>();

    return { supabase, user, profile };
  } catch {
    return { supabase, user: null, profile: null };
  }
}
