import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORY_LABELS } from "@/lib/options";
import type { ChefCategory, ListingStatus } from "@/lib/types";
import { deleteDemoChefs } from "./actions";
import { requireAdmin } from "./guard";

export const metadata: Metadata = { title: "אדמין – Chefa", robots: { index: false } };

type Props = { searchParams: Promise<{ done?: string; demo?: string }> };

type Row = {
  id: string;
  display_name: string | null;
  category: ChefCategory;
  status: ListingStatus;
  edit_status: ListingStatus | null;
  submitted_at: string | null;
  edit_submitted_at: string | null;
  edit: { display_name?: string } | null;
};

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short" }) : "");

/** Admin queue (desktop first): new profiles and edits of approved profiles, oldest first. */
export default async function AdminPage({ searchParams }: Props) {
  const { done, demo } = await searchParams;
  const { supabase } = await requireAdmin();

  const { data } = await supabase
    .from("chefs")
    .select("id, display_name, category, status, edit_status, submitted_at, edit_submitted_at, edit")
    .or("status.eq.pending,edit_status.eq.pending,status.eq.changes_requested,edit_status.eq.changes_requested")
    .eq("is_demo", false);
  const rows = (data ?? []) as Row[];

  const newOnes = rows.filter((r) => r.status === "pending").sort((a, b) => (a.submitted_at ?? "").localeCompare(b.submitted_at ?? ""));
  const edits = rows
    .filter((r) => r.edit_status === "pending")
    .sort((a, b) => (a.edit_submitted_at ?? "").localeCompare(b.edit_submitted_at ?? ""));
  const waiting = rows.filter((r) => r.status === "changes_requested" || r.edit_status === "changes_requested");

  const { count: approvedCount } = await supabase
    .from("chefs")
    .select("id", { count: "exact", head: true })
    .eq("status", "approved")
    .eq("is_demo", false);

  const { count: demoCount } = await supabase.from("chefs").select("id", { count: "exact", head: true }).eq("is_demo", true);

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">תור אישורים</h1>
        <div className="flex gap-4">
          <Link href="/admin/messages" className="text-sm font-semibold text-brand">
            הודעות מערכת
          </Link>
          <Link href="/me" className="text-sm font-semibold text-brand">
            לאזור האישי
          </Link>
        </div>
      </div>

      {done && (
        <p role="status" className="rounded-2xl bg-white p-4 ring-1 ring-ink/10">
          {done === "approved" ? "הפרופיל אושר ועלה לאוויר." : "ההערות נשלחו לשף."}
        </p>
      )}

      <p className="text-ink/70">
        {newOnes.length} פרופילים חדשים · {edits.length} עריכות · {waiting.length} מחכים לתיקון מצד השף · {approvedCount ?? 0} שפים
        מאושרים
      </p>

      <Queue title="פרופילים חדשים" rows={newOnes} when={(r) => date(r.submitted_at)} empty="אין פרופילים חדשים שממתינים." />
      <Queue
        title="עריכות לפרופילים מאושרים"
        rows={edits}
        when={(r) => date(r.edit_submitted_at)}
        empty="אין עריכות שממתינות."
      />
      {waiting.length > 0 && (
        <Queue title="מחכים לתיקון מצד השף" rows={waiting} when={() => ""} empty="" />
      )}

      <section className="flex flex-col gap-3 rounded-2xl bg-white p-5 ring-1 ring-ink/5">
        <h2 className="text-xl font-bold">שפי דוגמה</h2>
        {demo === "deleted" && <p role="status">שפי הדוגמה נמחקו.</p>}
        {demo === "confirm" && <p role="alert" className="text-brand">כדי למחוק, כתבו בשדה את המילה מחיקה.</p>}
        {demo === "failed" && <p role="alert" className="text-brand">המחיקה לא הצליחה.</p>}
        {(demoCount ?? 0) > 0 ? (
          <form action={deleteDemoChefs} className="flex flex-wrap items-end gap-3">
            <p className="w-full text-sm text-ink/70">
              באתר יש {demoCount} שפי דוגמה. מוחקים אותם ביום ההשקה. המחיקה סופית.
            </p>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              כדי לאשר, כתבו: מחיקה
              <input name="confirm" autoComplete="off" required className="rounded-xl border border-ink/15 px-3 py-2 font-normal" />
            </label>
            <button className="rounded-xl bg-espresso px-4 py-2 font-semibold text-cream">מחיקת שפי הדוגמה</button>
          </form>
        ) : (
          <p className="text-sm text-ink/70">אין שפי דוגמה באתר.</p>
        )}
      </section>
    </main>
  );
}

function Queue({ title, rows, when, empty }: { title: string; rows: Row[]; when: (r: Row) => string; empty: string }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-bold">{title}</h2>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-white p-5 text-ink/70 ring-1 ring-ink/5">{empty}</p>
      ) : (
        <table className="w-full overflow-hidden rounded-2xl bg-white ring-1 ring-ink/5">
          <thead className="bg-ink/5">
            <tr>
              <th className="p-3 text-start">שם</th>
              <th className="p-3 text-start">סוג</th>
              <th className="p-3 text-start">נשלח</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-ink/5">
                <td className="p-3">{r.edit?.display_name ?? r.display_name ?? "ללא שם"}</td>
                <td className="p-3">{CATEGORY_LABELS[r.category]}</td>
                <td className="p-3">{when(r)}</td>
                <td className="p-3 text-end">
                  <Link href={`/admin/chefs/${r.id}`} className="font-semibold text-brand">
                    לבדיקה
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
