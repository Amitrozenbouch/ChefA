import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

/** Admin pages and actions: the signed-in user must have the admin role. The DB functions check this again. */
export async function requireAdmin(next = "/admin") {
  const { supabase, user, profile } = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (profile?.role !== "admin") redirect("/");
  return { supabase, user };
}
