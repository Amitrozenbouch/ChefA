import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { BOOKING_COLUMNS, BOOKING_STATUS_LABELS, type Booking, type BookingStatus, bookingName, bookingWhen, shekels } from "@/lib/bookings";
import { ilDate } from "@/lib/calendar";
import { deleteBooking, setBookingStatus } from "../actions";
import { BookingForm } from "../BookingForm";
import { loadChef, NOTES } from "../load";

export const metadata: Metadata = { title: "הזמנה – Chefa", robots: { index: false } };

/** The next step for each status, as one button. */
const NEXT: Partial<Record<BookingStatus, { to: BookingStatus; label: string }>> = {
  inquiry: { to: "quoted", label: "שלחתי הצעת מחיר" },
  quoted: { to: "confirmed", label: "הלקוח אישר" },
  confirmed: { to: "done", label: "האירוע בוצע" },
};

export default async function BookingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ note?: string }> }) {
  const { id } = await params;
  const { note } = await searchParams;
  const { supabase, chefId, clients } = await loadChef(`/me/bookings/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await supabase.from("bookings").select(BOOKING_COLUMNS).eq("id", id).eq("chef_id", chefId).maybeSingle();
  if (!data) notFound();
  const b = data as Booking;
  const client = b.client_id ? clients.find((c) => c.id === b.client_id) : null;
  const next = NEXT[b.status];
  const inCalendar = (b.status === "confirmed" || b.status === "done") && b.starts_at;

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">{bookingName(b, client)}</h1>
          <Link href="/me/bookings" className="shrink-0 text-sm font-semibold text-brand">
            לכל ההזמנות
          </Link>
        </div>
        {note && NOTES[note] && (
          <p role="status" className="rounded-2xl bg-white p-3 text-sm font-medium ring-1 ring-ink/5">{NOTES[note]}</p>
        )}

        <section className="flex flex-col gap-2 rounded-3xl bg-white p-4 ring-1 ring-ink/5">
          <p>
            <span className="rounded-full bg-cream px-2 py-0.5 text-sm font-semibold">{BOOKING_STATUS_LABELS[b.status]}</span>
          </p>
          <p>{bookingWhen(b)}</p>
          {client && (
            <p>
              <Link href={`/me/clients/${client.id}`} className="font-semibold text-brand">{client.name}</Link>
              {client.phone && (
                <>
                  {" · "}
                  <a href={`tel:${client.phone}`} dir="ltr" className="underline">{client.phone}</a>
                </>
              )}
            </p>
          )}
          {(b.guests || b.location) && (
            <p className="text-sm text-ink/70">{[b.guests ? `${b.guests} אורחים` : null, b.location].filter(Boolean).join(" · ")}</p>
          )}
          {b.price != null && <p className="text-sm">הצעת מחיר: {shekels(b.price)}</p>}
          {b.notes && <p className="whitespace-pre-line text-sm">{b.notes}</p>}
          {inCalendar && (
            <Link href={`/me/calendar?m=${ilDate(new Date(b.starts_at!)).slice(0, 7)}&d=${ilDate(new Date(b.starts_at!))}`} className="text-sm font-semibold text-brand">
              ההזמנה ביומן, והיום מופיע תפוס בפרופיל
            </Link>
          )}
          {next && (
            <form action={setBookingStatus} className="mt-2">
              <input type="hidden" name="id" value={b.id} />
              <button name="status" value={next.to} className="min-h-11 w-full rounded-full bg-ink font-semibold text-white">
                {next.label}
              </button>
            </form>
          )}
          {next?.to === "confirmed" && !b.starts_at && <p className="text-xs text-ink/60">כדי שההזמנה תיכנס ליומן, צריך להוסיף לה תאריך.</p>}
        </section>

        <details>
          <summary className="cursor-pointer font-semibold text-brand">עריכת ההזמנה</summary>
          <div className="mt-3">
            <BookingForm booking={b} clients={clients} />
          </div>
        </details>

        <div className="flex flex-col gap-2">
          {b.status !== "cancelled" && b.status !== "done" && (
            <form action={setBookingStatus}>
              <input type="hidden" name="id" value={b.id} />
              <button name="status" value="cancelled" className="min-h-11 w-full rounded-full font-semibold ring-1 ring-ink/15">
                ביטול ההזמנה
              </button>
            </form>
          )}
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-ink/70">מחיקת ההזמנה</summary>
            <form action={deleteBooking} className="mt-2 flex flex-col gap-2">
              <input type="hidden" name="id" value={b.id} />
              <p className="text-sm text-ink/80">המחיקה סופית. ההזמנה תיעלם גם מהיומן ומההיסטוריה של הלקוח.</p>
              <button className="min-h-11 rounded-full bg-espresso font-semibold text-cream">מחיקה לצמיתות</button>
            </form>
          </details>
        </div>
      </main>
    </>
  );
}
