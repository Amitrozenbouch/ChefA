import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { getCurrentUser } from "@/lib/auth";
import type { Chef } from "@/lib/types";

export const metadata: Metadata = { title: "החשיפה שלך – Chefa", robots: { index: false } };

type Props = { searchParams: Promise<{ period?: string; chef?: string }> };

type Period = "week" | "month" | "all";
type Numbers = {
  card_views: number;
  profile_views: number;
  saves: number;
  shares: number;
  whatsapp: number;
  phone: number;
  instagram: number;
  /** Distinct people who contacted through any channel. */
  contacts: number;
};
type Stats = Record<Period, Numbers> & { joined: string };

const PERIODS: { id: Period; label: string }[] = [
  { id: "week", label: "השבוע" },
  { id: "month", label: "החודש" },
  { id: "all", label: "מההצטרפות" },
];

const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : null);

/**
 * "Your exposure" (PRODUCT.md §4.6): how many people saw the chef, opened the profile, saved, shared and contacted,
 * by channel and period, plus tips to improve the profile. An admin can open any chef with ?chef=<id>.
 */
export default async function StatsPage({ searchParams }: Props) {
  const params = await searchParams;
  const period: Period = params.period === "month" || params.period === "all" ? params.period : "week";

  const { supabase, user, profile } = await getCurrentUser();
  if (!user) redirect("/login?next=/me/stats");

  const asAdmin = profile?.role === "admin" && params.chef;
  const chefQuery = supabase.from("chefs").select("*");
  const { data: chef } = await (asAdmin ? chefQuery.eq("id", params.chef as string) : chefQuery.eq("owner_id", user.id)).maybeSingle<Chef>();

  if (!chef || chef.status !== "approved") {
    return (
      <>
        <AppHeader />
        <main className="mx-auto flex max-w-md flex-col gap-4 px-4 py-6 text-center">
          <h1 className="text-2xl font-extrabold">החשיפה שלך</h1>
          <p className="text-ink/70">הנתונים יתחילו להיאסף ברגע שהפרופיל יאושר ויעלה לפיד.</p>
          <Link href="/me" className="font-semibold text-brand">
            חזרה לאזור האישי
          </Link>
        </main>
      </>
    );
  }

  const [{ data: stats, error }, { count: photoCount }] = await Promise.all([
    supabase.rpc("chef_stats", { p_chef_id: chef.id }),
    supabase.from("chef_photos").select("id", { count: "exact", head: true }).eq("chef_id", chef.id).eq("status", "approved").neq("kind", "menu"),
  ]);
  const n = (stats as Stats | null)?.[period];
  const contacts = n?.contacts ?? 0;
  const tips = n ? buildTips(chef, photoCount ?? 0, n, contacts) : [];
  const q = (p: Period) => `/me/stats?period=${p}${asAdmin ? `&chef=${chef.id}` : ""}`;

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
        <div>
          <h1 className="text-2xl font-extrabold">החשיפה שלך</h1>
          {asAdmin && <p className="text-sm text-ink/70">{chef.display_name} (צפייה כאדמין)</p>}
        </div>

        <nav aria-label="תקופה" className="flex gap-2">
          {PERIODS.map((p) => (
            <Link
              key={p.id}
              href={q(p.id)}
              aria-current={p.id === period ? "page" : undefined}
              className={`min-h-11 rounded-full px-4 py-2.5 text-sm font-semibold ${
                p.id === period ? "bg-ink text-white" : "bg-white ring-1 ring-ink/15"
              }`}
            >
              {p.label}
            </Link>
          ))}
        </nav>

        {!n || error ? (
          <p className="rounded-2xl bg-white p-5 text-ink/70 ring-1 ring-ink/5">לא הצלחנו לטעון את הנתונים. נסו לרענן.</p>
        ) : (
          <>
            <section className="rounded-3xl bg-espresso p-5 text-cream">
              <p className="text-sm opacity-80">אנשים שפנו אליך</p>
              <p className="text-5xl font-extrabold">{contacts}</p>
              <ul className="mt-3 flex gap-4 text-sm">
                <li>וואטסאפ {n.whatsapp}</li>
                <li>שיחה {n.phone}</li>
                <li>אינסטגרם {n.instagram}</li>
              </ul>
            </section>

            <section className="grid grid-cols-2 gap-3">
              <Stat label="אנשים ראו את הכרטיס שלך בפיד" value={n.card_views} />
              <Stat
                label="אנשים נכנסו לפרופיל"
                value={n.profile_views}
                note={percent(n.profile_views, n.card_views) !== null ? `${percent(n.profile_views, n.card_views)}% ממי שראה את הכרטיס` : undefined}
              />
              <Stat label="אנשים שמרו אותך במועדפים" value={n.saves} />
              <Stat label="אנשים שיתפו את הפרופיל" value={n.shares} />
            </section>

            {percent(contacts, n.profile_views) !== null && (
              <p className="text-sm text-ink/70">
                {percent(contacts, n.profile_views)}% ממי שנכנס לפרופיל פנה אליך.
              </p>
            )}

            {tips.length > 0 && (
              <section className="flex flex-col gap-2 rounded-3xl bg-white p-5 ring-1 ring-ink/5">
                <h2 className="text-lg font-bold">איך להגיע ליותר לקוחות</h2>
                <ul className="flex list-disc flex-col gap-2 ps-5">
                  {tips.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
                {!asAdmin && (
                  <Link href="/join?edit=1" className="mt-1 font-semibold text-brand">
                    לעריכת הפרופיל
                  </Link>
                )}
              </section>
            )}
          </>
        )}

        <p className="text-xs text-ink/60">
          כל המספרים הם אנשים שונים: מי שנכנס כמה פעמים נספר פעם אחת. צפייה בכרטיס נספרת כשהכרטיס מופיע על המסך לפחות שנייה.
          לא נספרים: את/ה עצמך (גם מכל מכשיר שנכנסת ממנו לאזור האישי), הצוות של Chefa ורובוטים.
        </p>
        <Link href={asAdmin ? `/admin/chefs/${chef.id}` : "/me"} className="font-semibold text-brand">
          חזרה
        </Link>
      </main>
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-white p-4 ring-1 ring-ink/5">
      <span className="text-3xl font-extrabold">{value}</span>
      <span className="text-sm text-ink/70">{label}</span>
      {note && <span className="text-xs text-ink/60">{note}</span>}
    </div>
  );
}

/** Simple, rule-based tips: what's missing from the profile first, then what the numbers suggest. */
function buildTips(chef: Chef, photos: number, n: Numbers, contacts: number): string[] {
  const tips: string[] = [];
  if (photos < 4) tips.push("העלו לפחות 4 תמונות, כדי שהקולאז' בפיד יהיה מלא ומושך.");
  if (!chef.bio) tips.push("כתבו כמה מילים עליכם. לקוחות רוצים להכיר את מי שיבשל להם.");
  if (chef.food_tags.length < 2) tips.push("הוסיפו עוד סוגי ארוחות ומטבחים, כדי להופיע ביותר סינונים בפיד.");
  if (chef.occasions.length === 0) tips.push("סמנו לאילו אירועים אתם מתאימים במיוחד.");
  if (chef.usual_days.length === 0) tips.push("סמנו באילו ימים אתם בדרך כלל פנויים.");
  if (!chef.instagram) tips.push("הוסיפו אינסטגרם. הרבה לקוחות רוצים לראות עוד עבודות לפני שהם פונים.");
  if (n.card_views >= 20 && (percent(n.profile_views, n.card_views) ?? 100) < 10)
    tips.push("הרבה רואים את הכרטיס אבל מעטים נכנסים. נסו תמונה ראשית חזקה יותר או פריסת קולאז' אחרת.");
  if (n.profile_views >= 10 && (percent(contacts, n.profile_views) ?? 100) < 5)
    tips.push("נכנסים לפרופיל אבל לא פונים. כדאי להוסיף פרטים על הסגנון ועל הניסיון שלכם.");
  return tips;
}
