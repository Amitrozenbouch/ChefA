import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";

export const revalidate = 3600;

/** Home, the legal pages and every approved (non-demo) chef profile. Built with the public key, like a guest. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
  ).replace(/\/$/, "");

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { data } = await supabase
    .from("chefs")
    .select("slug, approved_at")
    .eq("status", "approved")
    .eq("is_demo", false)
    .not("slug", "is", null);

  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    ...((data ?? []) as { slug: string; approved_at: string | null }[]).map((c) => ({
      url: `${base}/chef/${c.slug}`,
      lastModified: c.approved_at ?? undefined,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
