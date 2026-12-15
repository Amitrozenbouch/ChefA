import type { MetadataRoute } from "next";

/** Search engines: the feed, chef profiles and the legal pages; never the private areas. */
export default function robots(): MetadataRoute.Robots {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/me", "/join", "/answer", "/api", "/auth", "/login", "/account-deleted"] },
    ...(base ? { sitemap: `${base}/sitemap.xml` } : {}),
  };
}
