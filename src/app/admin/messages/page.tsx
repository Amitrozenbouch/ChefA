import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "../guard";

export const metadata: Metadata = { title: "הודעות – Chefa", robots: { index: false } };

type Row = {
  id: string;
  template: string;
  channel: string;
  status: string;
  to_phone: string | null;
  body: string | null;
  error: string | null;
  reply: string | null;
  created_at: string;
  sent_at: string | null;
  chefs: { display_name: string | null } | null;
};

const TEMPLATES: Record<string, string> = {
  chef_approved: "פרופיל אושר",
  chef_changes_requested: "פרופיל הוחזר לתיקון",
  chef_edit_approved: "עריכה אושרה",
  chef_edit_changes_requested: "עריכה הוחזרה לתיקון",
  meal_closed: "נסגרה ארוחה?",
};

const STATUSES: Record<string, string> = {
  queued: "בתור",
  simulated: "ניסיון (לא נשלח באמת)",
  sent: "נשלח",
  delivered: "נמסר",
  failed: "נכשל",
  replied: "נענה",
  skipped: "דולג",
};

const ERRORS: Record<string, string> = { "no consent": "השף לא הסכים לקבל הודעות", "no phone": "אין מספר טלפון" };

const time = (iso: string | null) => (iso ? new Date(iso).toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short" }) : "");

/** Every system message: what was queued, what happened to it, and the answers to "did a meal close?". */
export default async function AdminMessagesPage() {
  const { supabase } = await requireAdmin("/admin/messages");
  const { data } = await supabase
    .from("messages")
    .select("id, template, channel, status, to_phone, body, error, reply, created_at, sent_at, chefs(display_name)")
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = (data ?? []) as unknown as Row[];

  const asked = rows.filter((r) => r.template === "meal_closed");
  const yes = asked.filter((r) => r.reply === "yes").length;
  const no = asked.filter((r) => r.reply === "no").length;

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">הודעות מערכת</h1>
        <Link href="/admin" className="text-sm font-semibold text-brand">
          לתור האישורים
        </Link>
      </div>

      <p className="text-ink/70">
        &quot;נסגרה ארוחה?&quot;: נשאלו {asked.length} · ענו כן {yes} · ענו לא {no} · לא ענו {asked.length - yes - no}
        <br />
        כל עוד לא חובר ספק הודעות, ההודעות מסומנות &quot;ניסיון&quot;: הטקסט נבנה ונשמר, אבל לא נשלח.
      </p>

      {rows.length === 0 ? (
        <p className="rounded-2xl bg-white p-5 text-ink/70 ring-1 ring-ink/5">עוד אין הודעות.</p>
      ) : (
        <table className="w-full overflow-hidden rounded-2xl bg-white text-sm ring-1 ring-ink/5">
          <thead className="bg-ink/5">
            <tr>
              <th className="p-3 text-start">מתי</th>
              <th className="p-3 text-start">שף</th>
              <th className="p-3 text-start">הודעה</th>
              <th className="p-3 text-start">ערוץ</th>
              <th className="p-3 text-start">מצב</th>
              <th className="p-3 text-start">טקסט</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-ink/5 align-top">
                <td className="p-3 whitespace-nowrap">{time(r.created_at)}</td>
                <td className="p-3">{r.chefs?.display_name ?? ""}</td>
                <td className="p-3">{TEMPLATES[r.template] ?? r.template}</td>
                <td className="p-3">{r.channel === "whatsapp" ? "וואטסאפ" : r.channel === "sms" ? "SMS" : r.channel}</td>
                <td className="p-3">
                  {STATUSES[r.status] ?? r.status}
                  {r.reply && <div className="font-semibold">תשובה: {r.reply === "yes" ? "כן" : "לא"}</div>}
                  {r.error && <div className="text-xs text-ink/60">{ERRORS[r.error] ?? r.error}</div>}
                </td>
                <td className="p-3 text-xs text-ink/70">{r.body}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
