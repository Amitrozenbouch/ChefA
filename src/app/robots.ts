import type { MetadataRoute } from "next";
import { IS_STAGING } from "@/lib/env";

/** Search engines: the feed, chef profiles and the legal pages; never the private areas. */
export default function robots(): MetadataRoute.Robots {
  if (IS_STAGING) return { rules: { userAgent: "*", disallow: "/" } }; // the test site is never indexed
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/me", "/join", "/answer", "/api", "/auth", "/login", "/account-deleted"] },
    ...(base ? { sitemap: `${base}/sitemap.xml` } : {}),
  };
}
