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

  const nav = (target: string, label: string, arrow: string) => (
    <Link
      href={`${basePath}?m=${target}#availability`}
      scroll={false}
      aria-label={label}
      className="flex size-9 items-center justify-center rounded-full bg-white text-lg font-bold"
    >
      <span aria-hidden="true" className="rtl:rotate-180">{arrow}</span>
    </Link>
  );

  return (
    <div className="flex flex-col gap-3 rounded-3xl bg-sand p-4 ring-1 ring-ink/5">
      <div className="flex items-center gap-1.5">
        <h3 className="flex-1 text-lg font-extrabold">{monthLabel(month)}</h3>
        {month > first ? nav(shiftMonth(month, -1), "החודש הקודם", "‹") : <span className="size-9" />}
        {month < last ? nav(shiftMonth(month, 1), "החודש הבא", "›") : <span className="size-9" />}
      </div>
      <p className="flex items-center gap-2 text-[14.5px]">
        <span aria-hidden="true" className="size-2.5 rounded-full bg-brand" />
        {free30 === 0 ? (
          "תפוס בכל 30 הימים הקרובים"
        ) : free30 === 30 ? (
          "פנוי בכל 30 הימים הקרובים"
        ) : (
          <span>
            פנוי ב-<b>{free30}</b> מתוך 30 הימים הקרובים
          </span>
        )}
      </p>

      <div className="grid grid-cols-7 gap-[5px] text-center text-xs font-semibold text-ink/60" aria-hidden="true">
        {WEEKDAY_SHORT.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <ul className="grid grid-cols-7 gap-[5px]">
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
              className={`flex h-10 items-center justify-center rounded-xl text-sm font-bold ${
                past ? "text-ink/25" : s === "busy" ? "bg-cocoa text-white/55 line-through" : "bg-white"
              } ${day === today ? "ring-2 ring-brand" : ""}`}
            >
              {d}
            </li>
          );
        })}
      </ul>
      <p className="flex gap-4 text-[12.5px] text-ink/65" aria-hidden="true">
        <span className="flex items-center gap-1.5"><span className="size-3.5 rounded bg-white" /> פנוי</span>
        <span className="flex items-center gap-1.5"><span className="size-3.5 rounded bg-cocoa" /> תפוס</span>
      </p>
    </div>
  );
}
