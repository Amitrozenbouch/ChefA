import { addDays, dayLabel, ilDate, ilTime, ilToDate, isDate } from "@/lib/calendar";

/** Bookings and clients: the chef's own tool. Nothing here is shown to anyone but the chef. */

export type BookingStatus = "inquiry" | "quoted" | "confirmed" | "done" | "cancelled";

export const BOOKING_STATUSES: BookingStatus[] = ["inquiry", "quoted", "confirmed", "done", "cancelled"];

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  inquiry: "פנייה",
  quoted: "נשלחה הצעת מחיר",
  confirmed: "מאושר",
  done: "בוצע",
  cancelled: "בוטל",
};

export const isBookingStatus = (v: unknown): v is BookingStatus => BOOKING_STATUSES.includes(v as BookingStatus);

export interface ChefClient {
  id: string;
  name: string;
  phone: string | null;
  notes: string | null;
}

export interface Booking {
  id: string;
  client_id: string | null;
  title: string | null;
  status: BookingStatus;
  starts_at: string | null;
  ends_at: string | null;
  all_day: boolean;
  guests: number | null;
  location: string | null;
  price: number | null;
  notes: string | null;
  created_at: string;
}

export const BOOKING_COLUMNS = "id, client_id, title, status, starts_at, ends_at, all_day, guests, location, price, notes, created_at";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Start and end from the form's date and times (Israel time). No date → no time (an inquiry may not have one yet).
 * An end before the start (19:00–01:00) ends the next day; no end → 3 hours.
 */
export function bookingTimes(date: string, allDay: boolean, start: string, end: string) {
  if (!isDate(date)) return { starts_at: null, ends_at: null, all_day: false };
  if (allDay || !HHMM.test(start)) {
    return { starts_at: ilToDate(date).toISOString(), ends_at: ilToDate(addDays(date, 1)).toISOString(), all_day: true };
  }
  const starts = ilToDate(date, start);
  const ends = HHMM.test(end) ? ilToDate(end > start ? date : addDays(date, 1), end) : new Date(starts.getTime() + 3 * 3600_000);
  return { starts_at: starts.toISOString(), ends_at: ends.toISOString(), all_day: false };
}

/** "שישי, 10 בינואר · 19:00–23:00" or "עוד אין תאריך". */
export function bookingWhen(b: Pick<Booking, "starts_at" | "ends_at" | "all_day">) {
  if (!b.starts_at || !b.ends_at) return "עוד אין תאריך";
  const day = dayLabel(ilDate(new Date(b.starts_at)));
  return b.all_day ? day : `${day} · ${ilTime(new Date(b.starts_at))}–${ilTime(new Date(b.ends_at))}`;
}

export const shekels = (n: number) => `₪${Number(n).toLocaleString("he-IL", { maximumFractionDigits: 2 })}`;

/** Display name of a booking: its title, else "הזמנה – client", else "הזמנה". */
export function bookingName(b: Pick<Booking, "title">, client?: Pick<ChefClient, "name"> | null) {
  return b.title || (client ? `הזמנה – ${client.name}` : "הזמנה");
}
