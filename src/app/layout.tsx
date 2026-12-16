import type { Metadata, Viewport } from "next";
import { Heebo } from "next/font/google";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { SiteFooter } from "@/components/SiteFooter";
import { StagingBanner } from "@/components/StagingBanner";
import { IS_STAGING } from "@/lib/env";

const heebo = Heebo({
  subsets: ["hebrew", "latin"],
  variable: "--font-heebo",
  display: "swap",
});

/** The site's public address, for absolute links in WhatsApp previews. Set NEXT_PUBLIC_SITE_URL once there is a domain. */
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Chefa – שפים פרטיים וקייטרינג",
  description: "מוצאים שף פרטי או קייטרינג לאירוע הבא, ופונים אליו ישירות.",
  ...(IS_STAGING ? { robots: { index: false, follow: false } } : {}),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FAF7F2",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" className={heebo.variable}>
      <body className="min-h-dvh">
        <StagingBanner />
        {children}
        <SiteFooter />
        {!IS_STAGING && <Analytics />}
      </body>
    </html>
  );
}
