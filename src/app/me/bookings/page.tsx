import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { getCurrentUser } from "@/lib/auth";
import {
  BOOKING_COLUMNS,
  BOOKING_STATUS_LABELS,
  type Booking,
  type BookingStatus,
  bookingName,
  bookingWhen,
  type ChefClient,
  shekels,
} from "@/lib/bookings";

export const metadata: Metadata = { title: "ההזמנות שלי – Chefa", robots: { index: false } };

const TABS: { key: string; label: string; statuses: BookingStatus[] }[] = [
  { key: "open", label: "פתוחות", statuses: ["inquiry", "quoted", "confirmed"] },
  { key: "done", label: "בוצעו", statuses: ["done"] },
  { key: "cancelled", label: "בוטלו", statuses: ["cancelled"] },
];

const NOTES: Record<string, string> = { deleted: "ההזמנה נמחקה." };

/** The chef's bookings, by status. Only the chef sees this page. */
export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ s?: string; note?: string }> }) {
  const { s, note } = await searchParams;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login?next=/me/bookings");
  const { data: chef } = await supabase.from("chefs").select("id").eq("owner_id", user.id).maybeSingle<{ id: string }>();
  if (!chef) redirect("/join");

  const tab = TABS.find((t) => t.key === s) ?? TABS[0];
  const [{ data: rows }, { data: clientRows }] = await Promise.all([
    supabase
      .from("bookings")
      .select(BOOKING_COLUMNS)
      .eq("chef_id", chef.id)
      .in("status", tab.statuses)
      .order("starts_at", { ascending: tab.key === "open", nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("chef_clients").select("id, name, phone, notes").eq("chef_id", chef.id),
  ]);
  const bookings = (rows ?? []) as Booking[];
  const clients = new Map(((clientRows ?? []) as ChefClient[]).map((c) => [c.id, c]));

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">ההזמנות שלי</h1>
          <Link href="/me" className="text-sm font-semibold text-brand">
            לאזור האישי
          </Link>
        </div>
        <p className="text-sm text-ink/70">רק את/ה רואה את ההזמנות, הלקוחות והסכומים. הזמנה מאושרת עם תאריך נכנסת ליומן, והיום מופיע תפוס בפרופיל.</p>

        {note && NOTES[note] && (
          <p role="status" className="rounded-2xl bg-white p-3 text-sm font-medium ring-1 ring-ink/5">{NOTES[note]}</p>
        )}

        <div className="flex gap-2">
          <Link href="/me/bookings/new" className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-brand font-semibold text-white">
            הזמנה חדשה
          </Link>
          <Link href="/me/clients" className="flex min-h-11 flex-1 items-center justify-center rounded-full font-semibold ring-1 ring-ink/15">
            הלקוחות שלי
          </Link>
        </div>

        <nav aria-label="סינון לפי סטטוס" className="flex gap-2">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={t.key === "open" ? "/me/bookings" : `/me/bookings?s=${t.key}`}
              aria-current={t.key === tab.key ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${t.key === tab.key ? "bg-ink text-white" : "bg-white ring-1 ring-ink/10"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>

        {bookings.length === 0 ? (
          <p className="text-ink/70">{tab.key === "open" ? "אין הזמנות פתוחות. כשלקוח פונה אליך, אפשר לרשום כאן את הפנייה." : "אין כאן הזמנות."}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {bookings.map((b) => {
              const client = b.client_id ? clients.get(b.client_id) : null;
              return (
                <li key={b.id}>
                  <Link href={`/me/bookings/${b.id}`} className="flex flex-col gap-1 rounded-2xl bg-white p-4 ring-1 ring-ink/5">
                    <span className="flex items-start justify-between gap-2">
                      <span className="font-bold">{bookingName(b, client)}</span>
                      <span className="shrink-0 rounded-full bg-cream px-2 py-0.5 text-xs font-semibold">{BOOKING_STATUS_LABELS[b.status]}</span>
                    </span>
                    <span className="text-sm text-ink/70">
                      {bookingWhen(b)}
                      {b.guests ? ` · ${b.guests} אורחים` : ""}
                      {b.price != null ? ` · ${shekels(b.price)}` : ""}
                    </span>
                    {client && b.title && <span className="text-sm text-ink/70">{client.name}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
