import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { saveClient } from "../bookings/actions";
import { loadChef } from "../bookings/load";

export const metadata: Metadata = { title: "הלקוחות שלי – Chefa", robots: { index: false } };

const NOTES: Record<string, string> = {
  deleted: "הלקוח נמחק. ההזמנות שלו נשארו, בלי שם לקוח.",
  missing: "חסר שם.",
  failed: "השמירה לא הצליחה. נסו שוב.",
};

/** The chef's private client list. */
export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string; note?: string }> }) {
  const { q, note } = await searchParams;
  const { supabase, chefId, clients } = await loadChef("/me/clients");
  const { data: counts } = await supabase.from("bookings").select("client_id").eq("chef_id", chefId).not("client_id", "is", null).limit(5000);
  const bookingsOf = new Map<string, number>();
  for (const r of (counts ?? []) as { client_id: string }[]) bookingsOf.set(r.client_id, (bookingsOf.get(r.client_id) ?? 0) + 1);

  const query = (q ?? "").trim();
  const digits = query.replace(/\D/g, "");
  const shown = query
    ? clients.filter((c) => c.name.includes(query) || (!!digits && (c.phone ?? "").replace(/\D/g, "").includes(digits)))
    : clients;
  const field = "rounded-xl border border-ink/15 bg-white px-3 py-2 font-normal";

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">הלקוחות שלי</h1>
          <Link href="/me/bookings" className="text-sm font-semibold text-brand">
            להזמנות
          </Link>
        </div>
        <p className="text-sm text-ink/70">רשימה פרטית. רק את/ה רואה אותה.</p>
        {note && NOTES[note] && (
          <p role="status" className="rounded-2xl bg-white p-3 text-sm font-medium ring-1 ring-ink/5">{NOTES[note]}</p>
        )}

        <details open={clients.length === 0}>
          <summary className="cursor-pointer font-semibold text-brand">הוספת לקוח</summary>
          <form action={saveClient} className="mt-3 flex flex-col gap-3 rounded-3xl bg-white p-4 ring-1 ring-ink/5">
            <label className="flex flex-col gap-1 text-sm font-semibold">
              שם
              <input name="name" required maxLength={80} className={field} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              טלפון (לא חובה)
              <input name="phone" type="tel" dir="ltr" maxLength={30} className={`${field} text-end`} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              הערות (לא חובה)
              <textarea name="notes" rows={3} maxLength={2000} placeholder="אלרגיות, מה אהבו בפעם הקודמת" className={field} />
            </label>
            <button className="min-h-11 rounded-full bg-brand font-semibold text-white">הוספה</button>
          </form>
        </details>

        {clients.length > 8 && (
          <form className="flex gap-2" role="search">
            <input name="q" defaultValue={query} placeholder="חיפוש לפי שם או טלפון" aria-label="חיפוש לקוח" className={`${field} min-w-0 flex-1`} />
            <button className="min-h-11 rounded-full px-4 font-semibold ring-1 ring-ink/15">חיפוש</button>
          </form>
        )}

        {shown.length === 0 ? (
          <p className="text-ink/70">{clients.length ? "לא נמצא לקוח." : "עוד אין לקוחות. לקוח נוסף גם כשרושמים הזמנה עם לקוח חדש."}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {shown.map((c) => (
              <li key={c.id}>
                <Link href={`/me/clients/${c.id}`} className="flex items-center justify-between gap-2 rounded-2xl bg-white p-4 ring-1 ring-ink/5">
                  <span className="flex flex-col">
                    <span className="font-bold">{c.name}</span>
                    {c.phone && <bdi dir="ltr" className="text-sm text-ink/70">{c.phone}</bdi>}
                  </span>
                  <span className="text-sm text-ink/70">{bookingsOf.get(c.id) ?? 0} הזמנות</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
