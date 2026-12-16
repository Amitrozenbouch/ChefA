import { BOOKING_STATUS_LABELS, BOOKING_STATUSES, type Booking, type ChefClient } from "@/lib/bookings";
import { ilDate, ilTime } from "@/lib/calendar";
import { saveBooking } from "./actions";

const field = "rounded-xl border border-ink/15 bg-white px-3 py-2 font-normal";

/** Add or edit a booking. Plain form, no design work yet. */
export function BookingForm({ booking, clients, clientId }: { booking?: Booking; clients: ChefClient[]; clientId?: string }) {
  const date = booking?.starts_at ? ilDate(new Date(booking.starts_at)) : "";
  const timed = booking?.starts_at && booking.ends_at && !booking.all_day;
  const selectedClient = booking ? (booking.client_id ?? "") : (clientId ?? "");

  return (
    <form action={saveBooking} className="flex flex-col gap-4 rounded-3xl bg-white p-4 ring-1 ring-ink/5">
      {booking && <input type="hidden" name="id" value={booking.id} />}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">לקוח</legend>
        {clients.length > 0 && (
          <select name="client_id" defaultValue={selectedClient} aria-label="לקוח קיים" className={field}>
            <option value="">בלי לקוח</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.phone ? ` · ${c.phone}` : ""}
              </option>
            ))}
          </select>
        )}
        <details open={clients.length === 0}>
          <summary className="cursor-pointer text-sm font-semibold text-brand">{clients.length ? "או לקוח חדש" : "לקוח חדש (לא חובה)"}</summary>
          <div className="mt-2 flex flex-col gap-2">
            <input name="new_client_name" maxLength={80} placeholder="שם" aria-label="שם הלקוח החדש" className={field} />
            <input name="new_client_phone" type="tel" dir="ltr" maxLength={30} placeholder="טלפון" aria-label="טלפון הלקוח החדש" className={`${field} text-end`} />
          </div>
        </details>
      </fieldset>

      <label className="flex flex-col gap-1 text-sm font-semibold">
        סטטוס
        <select name="status" defaultValue={booking?.status ?? "inquiry"} className={field}>
          {BOOKING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {BOOKING_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm font-semibold">
        שם להזמנה (לא חובה)
        <input name="title" maxLength={120} defaultValue={booking?.title ?? ""} placeholder="ארוחת יום הולדת" className={field} />
      </label>

      <label className="flex flex-col gap-1 text-sm font-semibold">
        תאריך (לא חובה בשלב הפנייה)
        <input name="date" type="date" defaultValue={date} className={field} />
      </label>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input name="all_day" type="checkbox" defaultChecked={booking?.all_day} className="size-5" />
        כל היום
      </label>
      <div className="flex gap-3">
        <label className="flex flex-1 flex-col gap-1 text-sm font-semibold">
          משעה
          <input name="start" type="time" defaultValue={timed ? ilTime(new Date(booking.starts_at!)) : "19:00"} className={field} />
        </label>
        <label className="flex flex-1 flex-col gap-1 text-sm font-semibold">
          עד שעה
          <input name="end" type="time" defaultValue={timed ? ilTime(new Date(booking.ends_at!)) : "23:00"} className={field} />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm font-semibold">
        כמה אורחים (לא חובה)
        <input name="guests" type="number" min={1} max={5000} inputMode="numeric" defaultValue={booking?.guests ?? ""} className={field} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        איפה (לא חובה)
        <input name="location" maxLength={200} defaultValue={booking?.location ?? ""} className={field} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        הצעת מחיר בש״ח (לא חובה, רק את/ה רואה)
        <input name="price" type="number" min={0} step="any" inputMode="decimal" defaultValue={booking?.price ?? ""} className={field} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        הערות (לא חובה)
        <textarea name="notes" rows={4} maxLength={2000} defaultValue={booking?.notes ?? ""} placeholder="תפריט, אלרגיות, מה סוכם" className={field} />
      </label>

      <button className="min-h-11 rounded-full bg-brand font-semibold text-white">{booking ? "שמירה" : "הוספת ההזמנה"}</button>
    </form>
  );
}
