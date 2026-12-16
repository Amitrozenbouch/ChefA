// import-calendars – reads each chef's Google Calendar "secret address in iCal format" and stores the events as
// chef_events with source = 'google' (replacing the previous import). Runs every hour from pg_cron, and right away
// when a chef saves a link (body: {"chef_id": "…"}). Only the database can call it (x-cron-secret, checked in Vault).
//
// Handles what Google's iCal export contains: all-day and timed events, TZID time zones, recurring events
// (RRULE: DAILY/WEEKLY/MONTHLY/YEARLY with INTERVAL, COUNT, UNTIL, BYDAY, BYMONTHDAY), EXDATE, moved occurrences
// (RECURRENCE-ID), cancelled and "free" (TRANSP:TRANSPARENT) events. Window: 1 day back to 180 days ahead.
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k)?.trim() || undefined;
const DEFAULT_TZ = "Asia/Jerusalem";
const DAY = 24 * 60 * 60 * 1000;
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_EVENTS = 2000;

type Imported = { uid: string; title: string; start: number; end: number; allDay: boolean; location: string | null };

// ─────────────────────────────────────────────────────────────
// Time zones
// ─────────────────────────────────────────────────────────────
const tzCache = new Map<string, Intl.DateTimeFormat>();
function validTz(tz: string | undefined) {
  if (!tz) return DEFAULT_TZ;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TZ; // e.g. Outlook's Windows names – Chefa is for Israel, so Israel time is the safe guess
  }
}
/** Offset of tz from UTC at the instant t, in ms. */
function tzOffset(t: number, tz: string) {
  let f = tzCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
    tzCache.set(tz, f);
  }
  const p: Record<string, number> = {};
  for (const part of f.formatToParts(new Date(t))) if (part.type !== "literal") p[part.type] = Number(part.value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000;
}
/** Wall-clock time in tz → UTC ms. */
function zoned(y: number, mo: number, d: number, h: number, mi: number, s: number, tz: string) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  const first = guess - tzOffset(guess, tz);
  return guess - tzOffset(first, tz);
}

// ─────────────────────────────────────────────────────────────
// iCal parsing
// ─────────────────────────────────────────────────────────────
type Prop = { params: Record<string, string>; value: string };
type VEvent = Record<string, Prop[]>;

function unfold(text: string) {
  return text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}
function parseLine(line: string): [string, Prop] | null {
  // NAME;PARAM=a;PARAM2="b:c":value
  let i = 0, inQuote = false;
  for (; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') inQuote = !inQuote;
    else if (ch === ":" && !inQuote) break;
  }
  if (i >= line.length) return null;
  const head = line.slice(0, i), value = line.slice(i + 1);
  const [name, ...rawParams] = head.split(";");
  const params: Record<string, string> = {};
  for (const p of rawParams) {
    const eq = p.indexOf("=");
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return [name.toUpperCase(), { params, value }];
}
function events(text: string): VEvent[] {
  const out: VEvent[] = [];
  let cur: VEvent | null = null;
  let depth = 0; // nested components inside VEVENT (VALARM) are skipped
  for (const line of unfold(text)) {
    if (!line) continue;
    if (line === "BEGIN:VEVENT") { cur = {}; depth = 0; continue; }
    if (!cur) continue;
    if (line.startsWith("BEGIN:")) { depth++; continue; }
    if (line.startsWith("END:")) {
      if (depth > 0) { depth--; continue; }
      if (line === "END:VEVENT") { out.push(cur); cur = null; }
      continue;
    }
    if (depth > 0) continue;
    const parsed = parseLine(line);
    if (parsed) (cur[parsed[0]] ??= []).push(parsed[1]);
  }
  return out;
}
const unescape = (v: string) => v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();

type When = { t: number; allDay: boolean; tz: string; wall: [number, number, number, number, number, number] };
/** A DATE or DATE-TIME value. */
function parseWhen(p: Prop): When | null {
  const v = p.value.trim();
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(v);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (p.params.VALUE === "DATE" || m[4] === undefined) {
    return { t: zoned(y, mo, d, 0, 0, 0, DEFAULT_TZ), allDay: true, tz: DEFAULT_TZ, wall: [y, mo, d, 0, 0, 0] };
  }
  const [h, mi, s] = [Number(m[4]), Number(m[5]), Number(m[6])];
  if (m[7] === "Z") {
    // Repeat UTC times in Israel wall time, so weekly events keep their local hour across daylight saving.
    const t = Date.UTC(y, mo - 1, d, h, mi, s);
    const local = new Date(t + tzOffset(t, DEFAULT_TZ));
    return {
      t, allDay: false, tz: DEFAULT_TZ,
      wall: [local.getUTCFullYear(), local.getUTCMonth() + 1, local.getUTCDate(), local.getUTCHours(), local.getUTCMinutes(), local.getUTCSeconds()],
    };
  }
  const tz = validTz(p.params.TZID);
  return { t: zoned(y, mo, d, h, mi, s, tz), allDay: false, tz, wall: [y, mo, d, h, mi, s] };
}
function parseDuration(v: string) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v.trim());
  if (!m) return null;
  const ms = ((Number(m[2] ?? 0) * 7 + Number(m[3] ?? 0)) * 24 * 3600 + Number(m[4] ?? 0) * 3600 + Number(m[5] ?? 0) * 60 + Number(m[6] ?? 0)) * 1000;
  return m[1] === "-" ? -ms : ms;
}

// ─────────────────────────────────────────────────────────────
// Recurrence
// ─────────────────────────────────────────────────────────────
const WEEKDAYS: Record<string, number> = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

/** Start times (UTC ms) of every occurrence that may fall in [from, to). */
function occurrences(start: When, rule: string, from: number, to: number): number[] {
  const r: Record<string, string> = {};
  for (const part of rule.split(";")) {
    const [k, v] = part.split("=");
    if (k && v) r[k.toUpperCase()] = v.toUpperCase();
  }
  const freq = r.FREQ;
  if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(freq)) return [start.t];
  const interval = Math.max(1, Number(r.INTERVAL ?? 1) || 1);
  const count = r.COUNT ? Number(r.COUNT) : Infinity;
  const until = r.UNTIL ? parseWhen({ params: {}, value: r.UNTIL })?.t ?? Infinity : Infinity;
  const byDay = (r.BYDAY ?? "").split(",").filter(Boolean).map((d) => {
    const m = /^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(d);
    return m ? { n: m[1] ? Number(m[1]) : 0, wd: WEEKDAYS[m[2]] } : null;
  }).filter((x): x is { n: number; wd: number } => x !== null);
  const byMonthDay = (r.BYMONTHDAY ?? "").split(",").filter(Boolean).map(Number);

  const [y0, mo0, d0, h, mi, s] = start.wall;
  const out: number[] = [];
  let emitted = 0;
  const at = (y: number, mo: number, d: number) =>
    start.allDay ? zoned(y, mo, d, 0, 0, 0, DEFAULT_TZ) : zoned(y, mo, d, h, mi, s, start.tz);
  /** Days (1-based) of a month that match BYDAY / BYMONTHDAY, or the start's own day. */
  const daysInMonth = (y: number, mo: number) => new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const monthDays = (y: number, mo: number): number[] => {
    const last = daysInMonth(y, mo);
    if (byMonthDay.length) return byMonthDay.map((d) => (d < 0 ? last + d + 1 : d)).filter((d) => d >= 1 && d <= last).sort((a, b) => a - b);
    if (byDay.length) {
      const days: number[] = [];
      for (const { n, wd } of byDay) {
        const matches: number[] = [];
        for (let d = 1; d <= last; d++) if (new Date(Date.UTC(y, mo - 1, d)).getUTCDay() === wd) matches.push(d);
        if (n === 0) days.push(...matches);
        else { const pick = n > 0 ? matches[n - 1] : matches[matches.length + n]; if (pick) days.push(pick); }
      }
      return [...new Set(days)].sort((a, b) => a - b);
    }
    return d0 <= last ? [d0] : [];
  };
  const push = (t: number) => {
    if (t < start.t) return true;
    if (t > until || emitted >= count) return false;
    emitted++;
    if (t >= from && t < to) out.push(t);
    return t < to && out.length < 1000;
  };

  if (freq === "DAILY") {
    for (let i = 0; i < 5000; i++) {
      const dt = new Date(Date.UTC(y0, mo0 - 1, d0 + i * interval));
      if (!push(at(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()))) break;
    }
  } else if (freq === "WEEKLY") {
    const wds = byDay.length ? byDay.map((b) => b.wd).sort((a, b) => a - b) : [new Date(Date.UTC(y0, mo0 - 1, d0)).getUTCDay()];
    const weekStart = d0 - new Date(Date.UTC(y0, mo0 - 1, d0)).getUTCDay(); // Sunday of the first week
    outer: for (let w = 0; w < 2000; w++) {
      for (const wd of wds) {
        const dt = new Date(Date.UTC(y0, mo0 - 1, weekStart + w * 7 * interval + wd));
        if (!push(at(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()))) break outer;
      }
    }
  } else if (freq === "MONTHLY") {
    outer: for (let k = 0; k < 600; k++) {
      const total = mo0 - 1 + k * interval;
      const y = y0 + Math.floor(total / 12), mo = (total % 12) + 1;
      for (const d of monthDays(y, mo)) if (!push(at(y, mo, d))) break outer;
    }
  } else {
    for (let k = 0; k < 100; k++) {
      const y = y0 + k * interval;
      if (d0 > daysInMonth(y, mo0)) continue; // Feb 29
      if (!push(at(y, mo0, d0))) break;
    }
  }
  return out;
}

/** Every busy occurrence of the calendar inside [from, to). */
function expand(text: string, from: number, to: number): Imported[] {
  const all = events(text);
  // Moved/changed single occurrences of a recurring event: skip the original slot.
  const overridden = new Set<string>();
  for (const e of all) {
    const rid = e["RECURRENCE-ID"]?.[0];
    const uid = e.UID?.[0]?.value;
    const w = rid && parseWhen(rid);
    if (uid && w) overridden.add(`${uid}|${w.t}`);
  }

  const out: Imported[] = [];
  for (const e of all) {
    if (e.STATUS?.[0]?.value.toUpperCase() === "CANCELLED") continue;
    if (e.TRANSP?.[0]?.value.toUpperCase() === "TRANSPARENT") continue;
    const start = e.DTSTART?.[0] && parseWhen(e.DTSTART[0]);
    if (!start) continue;
    const endP = e.DTEND?.[0] && parseWhen(e.DTEND[0]);
    const dur = endP ? endP.t - start.t : e.DURATION?.[0] ? parseDuration(e.DURATION[0].value) : start.allDay ? DAY : 0;
    const duration = dur && dur > 0 ? Math.min(dur, 31 * DAY) : start.allDay ? DAY : 60 * 60 * 1000;
    const uid = e.UID?.[0]?.value ?? crypto.randomUUID();
    if (uid.endsWith("@chefa")) continue; // Chefa's own events, if the chef's link points back at the Chefa feed
    const title = unescape(e.SUMMARY?.[0]?.value ?? "").slice(0, 120) || "אירוע מיומן גוגל";
    const location = unescape(e.LOCATION?.[0]?.value ?? "").slice(0, 200) || null;

    const exdates = new Set<number>();
    for (const ex of e.EXDATE ?? []) {
      for (const v of ex.value.split(",")) {
        const w = parseWhen({ params: ex.params, value: v });
        if (w) exdates.add(w.t);
      }
    }
    const rrule = e.RRULE?.[0]?.value;
    const isOverride = !!e["RECURRENCE-ID"];
    const starts = rrule && !isOverride ? occurrences(start, rrule, from - duration, to) : [start.t];
    for (const t of starts) {
      if (exdates.has(t)) continue;
      if (rrule && !isOverride && overridden.has(`${uid}|${t}`)) continue;
      if (t + duration <= from || t >= to) continue;
      out.push({ uid: `${uid}|${t}`, title, start: t, end: t + duration, allDay: start.allDay, location });
      if (out.length >= MAX_EVENTS) return out;
    }
  }
  return out;
}

// ─────────────────────────────────────────────────────────────
// Fetching
// ─────────────────────────────────────────────────────────────
function allowedUrl(raw: string) {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
    if (/^[\d.]+$/.test(host) || host.includes(":")) return false; // raw IP addresses
    return true;
  } catch {
    return false;
  }
}
async function download(url: string): Promise<string> {
  if (!allowedUrl(url)) throw new Error("bad_url");
  const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15000), headers: { Accept: "text/calendar" } });
  if (res.status === 404 || res.status === 403 || res.status === 401) throw new Error("not_found");
  if (!res.ok) throw new Error(`http_${res.status}`);
  const reader = res.body?.getReader();
  if (!reader) throw new Error("empty");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) { await reader.cancel(); throw new Error("too_big"); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) { bytes.set(c, offset); offset += c.length; }
  const text = new TextDecoder().decode(bytes);
  if (!text.includes("BEGIN:VCALENDAR")) throw new Error("not_calendar");
  return text;
}

// ─────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  const supabase = createClient(env("SUPABASE_URL")!, env("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: allowed } = await supabase.rpc("check_cron_secret", { p_secret: req.headers.get("x-cron-secret") ?? "" });
  if (allowed !== true) return new Response("forbidden", { status: 403 });

  const body = await req.json().catch(() => ({}));
  let q = supabase.from("chef_calendar_settings").select("chef_id, import_url").not("import_url", "is", null);
  if (typeof body.chef_id === "string") q = q.eq("chef_id", body.chef_id);
  const { data: targets, error } = await q.limit(500);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const now = Date.now();
  const from = now - DAY, to = now + 180 * DAY;
  const results: Record<string, string | number> = {};

  for (const { chef_id, import_url } of (targets ?? []) as { chef_id: string; import_url: string }[]) {
    try {
      const list = expand(await download(import_url), from, to);
      const { error: delError } = await supabase.from("chef_events").delete().eq("chef_id", chef_id).eq("source", "google");
      if (delError) throw new Error(delError.message);
      for (let i = 0; i < list.length; i += 500) {
        const rows = list.slice(i, i + 500).map((e) => ({
          chef_id, source: "google", external_uid: e.uid.slice(0, 500), title: e.title,
          starts_at: new Date(e.start).toISOString(), ends_at: new Date(e.end).toISOString(),
          all_day: e.allDay, location: e.location,
        }));
        const { error: insError } = await supabase.from("chef_events").insert(rows);
        if (insError) throw new Error(insError.message);
      }
      await supabase.from("chef_calendar_settings")
        .update({ last_import_at: new Date().toISOString(), last_import_error: null, imported_count: list.length })
        .eq("chef_id", chef_id);
      results[chef_id] = list.length;
    } catch (e) {
      const code = String(e instanceof Error ? e.message : e).slice(0, 200);
      await supabase.from("chef_calendar_settings")
        .update({ last_import_at: new Date().toISOString(), last_import_error: code })
        .eq("chef_id", chef_id);
      results[chef_id] = `error: ${code}`;
    }
  }
  return Response.json({ chefs: targets?.length ?? 0, results });
});
