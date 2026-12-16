import { addDays, type DayStatus, ilDate, MONTH_NAMES, weekday, WEEKDAY_SHORT } from "@/lib/calendar";

type Day = { day: string; status: DayStatus };

/** The first Sunday of the public availability window: this week's. */
export function availabilityStart(today = ilDate()) {
  return addDays(today, -weekday(today));
}
export const AVAILABILITY_DAYS = 35;

const CELL: Record<DayStatus, string> = {
  available: "bg-white ring-1 ring-ink/10",
  busy: "bg-espresso text-cream",
  off: "bg-ink/5 text-ink/40",
};
const LABEL: Record<DayStatus, string> = { available: "פנוי", busy: "תפוס", off: "לא עובד" };

/** Five weeks of free / busy days on the chef's public profile. No event details, only the day's status. */
export function AvailabilityCalendar({ days }: { days: Day[] }) {
  const today = ilDate();
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-ink/60" aria-hidden="true">
        {WEEKDAY_SHORT.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <ul className="grid grid-cols-7 gap-1">
        {days.map(({ day, status }) => {
          const past = day < today;
          const [, m, d] = day.split("-").map(Number);
          return (
            <li
              key={day}
              aria-label={`${d} ב${MONTH_NAMES[m - 1]}: ${past ? "עבר" : LABEL[status]}`}
              className={`flex aspect-square items-center justify-center rounded-lg text-sm ${past ? "text-ink/25" : CELL[status]} ${
                day === today ? "font-extrabold" : ""
              }`}
            >
              {d === 1 ? `${d}/${m}` : d}
            </li>
          );
        })}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink/70" aria-hidden="true">
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-white ring-1 ring-ink/20" /> פנוי</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-espresso" /> תפוס</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-ink/10" /> לא עובד</span>
      </p>
    </div>
  );
}
