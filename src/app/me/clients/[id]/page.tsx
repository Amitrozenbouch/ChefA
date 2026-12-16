import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { BOOKING_COLUMNS, BOOKING_STATUS_LABELS, type Booking, bookingName, bookingWhen, shekels } from "@/lib/bookings";
import { deleteClient, saveClient } from "../../bookings/actions";
import { loadChef, NOTES } from "../../bookings/load";

export const metadata: Metadata = { title: "לקוח – Chefa", robots: { index: false } };

/** One client: details, edit, and every booking with them. */
export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ note?: string }> }) {
  const { id } = await params;
  const { note } = await searchParams;
  const { supabase, chefId, clients } = await loadChef(`/me/clients/${id}`);
  const client = clients.find((c) => c.id === id);
  if (!client) notFound();

  const { data } = await supabase
    .from("bookings")
    .select(BOOKING_COLUMNS)
    .eq("chef_id", chefId)
    .eq("client_id", id)
    .order("starts_at", { ascending: false, nullsFirst: true })
    .limit(500);
  const history = (data ?? []) as Booking[];
  const doneTotal = history.filter((b) => b.status === "done" && b.price != null).reduce((sum, b) => sum + Number(b.price), 0);
  const field = "rounded-xl border border-ink/15 bg-white px-3 py-2 font-normal";

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">{client.name}</h1>
          <Link href="/me/clients" className="shrink-0 text-sm font-semibold text-brand">
            לכל הלקוחות
          </Link>
        </div>
        {note && NOTES[note] && (
          <p role="status" className="rounded-2xl bg-white p-3 text-sm font-medium ring-1 ring-ink/5">{NOTES[note]}</p>
        )}

        <section className="flex flex-col gap-2 rounded-3xl bg-white p-4 ring-1 ring-ink/5">
          {client.phone && (
            <div className="flex gap-2">
              <a href={`tel:${client.phone}`} className="flex min-h-11 flex-1 items-center justify-center rounded-full font-semibold ring-1 ring-ink/15">
                שיחה
              </a>
              <a
                href={`https://wa.me/${client.phone.replace(/\D/g, "").replace(/^0/, "972")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 flex-1 items-center justify-center rounded-full font-semibold ring-1 ring-ink/15"
              >
                וואטסאפ
              </a>
            </div>
          )}
          {client.notes && <p className="whitespace-pre-line text-sm">{client.notes}</p>}
          <p className="text-sm text-ink/70">
            {history.length} הזמנות{doneTotal > 0 ? ` · ${shekels(doneTotal)} בהזמנות שבוצעו` : ""}
          </p>
          <Link href={`/me/bookings/new?client=${client.id}`} className="flex min-h-11 items-center justify-center rounded-full bg-brand font-semibold text-white">
            הזמנה חדשה ללקוח
          </Link>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">היסטוריה</h2>
          {history.length === 0 ? (
            <p className="text-ink/70">עוד אין הזמנות.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {history.map((b) => (
                <li key={b.id}>
                  <Link href={`/me/bookings/${b.id}`} className="flex flex-col gap-1 rounded-2xl bg-white p-3 ring-1 ring-ink/5">
                    <span className="flex justify-between gap-2">
                      <span className="font-semibold">{bookingName(b, client)}</span>
                      <span className="shrink-0 text-xs font-semibold text-ink/70">{BOOKING_STATUS_LABELS[b.status]}</span>
                    </span>
                    <span className="text-sm text-ink/70">
                      {bookingWhen(b)}
                      {b.price != null ? ` · ${shekels(b.price)}` : ""}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <details>
          <summary className="cursor-pointer font-semibold text-brand">עריכת פרטי הלקוח</summary>
          <form action={saveClient} className="mt-3 flex flex-col gap-3 rounded-3xl bg-white p-4 ring-1 ring-ink/5">
            <input type="hidden" name="id" value={client.id} />
            <label className="flex flex-col gap-1 text-sm font-semibold">
              שם
              <input name="name" required maxLength={80} defaultValue={client.name} className={field} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              טלפון
              <input name="phone" type="tel" dir="ltr" maxLength={30} defaultValue={client.phone ?? ""} className={`${field} text-end`} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              הערות
              <textarea name="notes" rows={3} maxLength={2000} defaultValue={client.notes ?? ""} className={field} />
            </label>
            <button className="min-h-11 rounded-full bg-brand font-semibold text-white">שמירה</button>
          </form>
        </details>

        <details>
          <summary className="cursor-pointer text-sm font-semibold text-ink/70">מחיקת הלקוח</summary>
          <form action={deleteClient} className="mt-2 flex flex-col gap-2">
            <input type="hidden" name="id" value={client.id} />
            <p className="text-sm text-ink/80">הפרטים של הלקוח יימחקו לצמיתות. ההזמנות שלו יישארו, בלי שם לקוח.</p>
            <button className="min-h-11 rounded-full bg-espresso font-semibold text-cream">מחיקה לצמיתות</button>
          </form>
        </details>
      </main>
    </>
  );
}
