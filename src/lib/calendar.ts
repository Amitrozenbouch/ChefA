/** Calendar helpers. All dates the chef sees are Israel time, whatever the server's own clock zone. */

export const TZ = "Asia/Jerusalem";

/** Every day is a working day: busy (marked, or has an event) or free. */
export type DayStatus = "available" | "busy";

export type ChefEvent = {
  id: string;
  source: "chefa" | "google";
  title: string;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  location: string | null;
  guests: number | null;
  notes: string | null;
  /** Set when the event comes from a confirmed booking; it is edited through the booking. */
  booking_id?: string | null;
};

const parts = (d: Date) => {
  const p: Record<string, string> = {};
  for (const x of new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(d)) if (x.type !== "literal") p[x.type] = x.value;
  return p;
};

/** "2026-12-20" in Israel for the instant d. */
export function ilDate(d: Date = new Date()) {
  const p = parts(d);
  return `${p.year}-${p.month}-${p.day}`;
}
/** "19:30" in Israel for the instant d. */
export function ilTime(d: Date) {
  const p = parts(d);
  return `${p.hour}:${p.minute}`;
}

/** Israel wall time ("2026-12-20", "19:30") → the instant. */
export function ilToDate(date: string, time = "00:00") {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const offset = (t: number) => {
    const p = parts(new Date(t));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t;
  };
  const first = guess - offset(guess);
  return new Date(guess - offset(first));
}

/** Add days to a "YYYY-MM-DD". */
export function addDays(date: string, n: number) {
  const [y, mo, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, d + n)).toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday, for a "YYYY-MM-DD". */
export function weekday(date: string) {
  const [y, mo, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
}

export const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
export const isMonth = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

/** The weeks (Sunday first) that cover a month "YYYY-MM", as "YYYY-MM-DD" strings. */
export function monthGrid(month: string) {
  const first = `${month}-01`;
  const start = addDays(first, -weekday(first));
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const end = addDays(last, 6 - weekday(last));
  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  return days;
}

export function shiftMonth(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export const MONTH_NAMES = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
export const WEEKDAY_SHORT = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
export const WEEKDAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

export function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}
export function dayLabel(date: string) {
  const [, m, d] = date.split("-").map(Number);
  return `יום ${WEEKDAY_NAMES[weekday(date)]}, ${d} ב${MONTH_NAMES[m - 1]}`;
}
