import { createClient } from "@supabase/supabase-js";
import { addDays, ilDate, TZ } from "@/lib/calendar";

/**
 * The chef's calendar as an iCal feed, for Google Calendar's "From URL" (or Apple / Outlook).
 * The token in the link is the only key: anyone holding the link can read it, so /me/calendar can replace it.
 * Holds events made in Chefa and days marked busy by hand (imported Google events are not sent back).
 */
type Row = {
  uid: string | null;
  title: string | null;
  starts_at: string | null;
  ends_at: string | null;
  all_day: boolean | null;
  location: string | null;
  notes: string | null;
  updated_at: string | null;
  chef_name: string | null;
};

const esc = (v: string) => v.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const dateOnly = (d: string) => d.replace(/-/g, "");

/** Lines longer than 75 bytes are folded (RFC 5545), without splitting a Hebrew letter. */
function fold(line: string) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "", size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      size = 0;
    }
    cur += ch;
    size += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const clean = token.replace(/\.ics$/, "");
  if (!/^[a-f0-9]{32,128}$/.test(clean)) return new Response("not found", { status: 404 });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("calendar_feed", { p_token: clean });
  const rows = (data ?? []) as Row[];
  if (error || rows.length === 0) return new Response("not found", { status: 404 });

  const name = rows[0].chef_name ?? "";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Chefa//Chef calendar//HE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(`Chefa – ${name}`)}`,
    `X-WR-TIMEZONE:${TZ}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  const stamp = utc(new Date().toISOString());
  for (const e of rows) {
    if (!e.uid || !e.starts_at || !e.ends_at) continue;
    lines.push("BEGIN:VEVENT", `UID:${e.uid}`, `DTSTAMP:${stamp}`);
    if (e.all_day) {
      const start = ilDate(new Date(e.starts_at));
      let end = ilDate(new Date(e.ends_at));
      if (end <= start) end = addDays(start, 1);
      lines.push(`DTSTART;VALUE=DATE:${dateOnly(start)}`, `DTEND;VALUE=DATE:${dateOnly(end)}`);
    } else {
      lines.push(`DTSTART:${utc(e.starts_at)}`, `DTEND:${utc(e.ends_at)}`);
    }
    lines.push(`SUMMARY:${esc(e.title ?? "")}`);
    if (e.location) lines.push(`LOCATION:${esc(e.location)}`);
    if (e.notes) lines.push(`DESCRIPTION:${esc(e.notes)}`);
    if (e.updated_at) lines.push(`LAST-MODIFIED:${utc(e.updated_at)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");

  return new Response(lines.map(fold).join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="chefa.ics"',
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
