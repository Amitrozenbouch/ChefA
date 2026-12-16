import Link from "next/link";
import { addDays, type DayStatus, ilDate, monthGrid, monthLabel, shiftMonth, WEEKDAY_SHORT } from "@/lib/calendar";

/** How far ahead customers can look: this month and the next five. */
export const AVAILABILITY_MONTHS = 6;

/** The days the profile needs: the visible month's grid, plus the next 30 days for the summary line. */
export function availabilityRange(month: string, today = ilDate()) {
  const grid = monthGrid(month);
  const from = grid[0] < today ? grid[0] : today;
  const to = [grid[grid.length - 1], addDays(today, 29)].sort()[1];
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
  return { from, days };
}

/** The month to show: ?m=YYYY-MM within this month … +5, otherwise this month. */
export function availabilityMonth(m: string | undefined, today = ilDate()) {
  const first = today.slice(0, 7);
  const last = shiftMonth(first, AVAILABILITY_MONTHS - 1);
  return m && /^\d{4}-\d{2}$/.test(m) && m >= first && m <= last ? m : first;
}

/**
 * The chef's free / busy month on the public profile. A day is busy when the chef marked it or has an event;
 * every other day is free. No event details – only the day's status.
 */
export function AvailabilityCalendar({ days, month, basePath }: { days: { day: string; status: string }[]; month: string; basePath: string }) {
  const today = ilDate();
  const busy = new Set(days.filter((d) => d.status === "busy").map((d) => d.day));
  const status = (day: string): DayStatus => (busy.has(day) ? "busy" : "available");

  let free30 = 0;
  for (let i = 0; i < 30; i++) if (status(addDays(today, i)) === "available") free30++;

  const first = today.slice(0, 7);
  const last = shiftMonth(first, AVAILABILITY_MONTHS - 1);
  const grid = monthGrid(month);

  return (
    <div className="flex flex-col gap-3">
      <p className="font-semibold">
        {free30 === 0 ? "תפוס בכל 30 הימים הקרובים" : free30 === 30 ? "פנוי בכל 30 הימים הקרובים" : `פנוי ב-${free30} מתוך 30 הימים הקרובים`}
      </p>

      <div className="flex items-center justify-between">
        {month > first ? (
          <Link href={`${basePath}?m=${shiftMonth(month, -1)}#availability`} scroll={false} aria-label="החודש הקודם" className="flex size-11 items-center justify-center rounded-full ring-1 ring-ink/10">
            <span aria-hidden="true" className="rtl:rotate-180">‹</span>
          </Link>
        ) : (
          <span className="size-11" />
        )}
        <h3 className="font-bold">{monthLabel(month)}</h3>
        {month < last ? (
          <Link href={`${basePath}?m=${shiftMonth(month, 1)}#availability`} scroll={false} aria-label="החודש הבא" className="flex size-11 items-center justify-center rounded-full ring-1 ring-ink/10">
            <span aria-hidden="true" className="rtl:rotate-180">›</span>
          </Link>
        ) : (
          <span className="size-11" />
        )}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-ink/60" aria-hidden="true">
        {WEEKDAY_SHORT.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <ul className="grid grid-cols-7 gap-1">
        {grid.map((day) => {
          const inMonth = day.startsWith(month);
          if (!inMonth) return <li key={day} aria-hidden="true" />;
          const past = day < today;
          const s = status(day);
          const d = Number(day.slice(8));
          return (
            <li
              key={day}
              aria-label={`${d}: ${past ? "עבר" : s === "busy" ? "תפוס" : "פנוי"}`}
              className={`flex aspect-square items-center justify-center rounded-lg text-sm ${
                past ? "text-ink/25" : s === "busy" ? "bg-espresso text-cream" : "bg-white ring-1 ring-ink/10"
              } ${day === today ? "font-extrabold" : ""}`}
            >
              {d}
            </li>
          );
        })}
      </ul>
      <p className="flex gap-4 text-xs text-ink/70" aria-hidden="true">
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-white ring-1 ring-ink/20" /> פנוי</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-espresso" /> תפוס</span>
      </p>
    </div>
  );
}
