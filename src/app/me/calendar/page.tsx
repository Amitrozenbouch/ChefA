import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { CopyButton } from "@/components/CopyButton";
import { getCurrentUser } from "@/lib/auth";
import {
  addDays,
  type ChefEvent,
  type DayStatus,
  dayLabel,
  ilDate,
  ilTime,
  ilToDate,
  isDate,
  isMonth,
  monthGrid,
  monthLabel,
  shiftMonth,
  WEEKDAY_SHORT,
} from "@/lib/calendar";
import { createEvent, deleteEvent, resetFeedLink, saveImportUrl, setDayStatus, updateEvent } from "./actions";

export const metadata: Metadata = { title: "היומן שלי – Chefa", robots: { index: false } };

type Props = { searchParams: Promise<{ m?: string; d?: string; note?: string; sync?: string }> };

type Settings = {
  feed_token: string;
  import_url: string | null;
  last_import_at: string | null;
  last_import_error: string | null;
  imported_count: number | null;
};

const SITE =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

const NOTES: Record<string, string> = {
  added: "האירוע נוסף.",
  saved: "האירוע עודכן.",
  deleted: "האירוע נמחק.",
  missing: "חסר שם לאירוע או שעת התחלה.",
  failed: "השמירה לא הצליחה. נסו שוב.",
};
const SYNC_NOTES: Record<string, string> = {
  import_saved: "הקישור נשמר. האירועים מיומן גוגל ייכנסו תוך דקה.",
  import_cleared: "הקישור הוסר, והאירועים מיומן גוגל נמחקו מ-Chefa.",
  feed_reset: "נוצר קישור חדש. הקישור הקודם הפסיק לעבוד, ולכן צריך להוסיף את החדש ביומן גוגל.",
  bad_url: "זה לא נראה כמו קישור יומן. הקישור צריך להתחיל ב-https://",
  failed: "השמירה לא הצליחה. נסו שוב.",
};
function importError(code: string) {
  if (code === "not_found") return "הקישור לא נמצא. בדקו שהעתקתם את הכתובת הסודית בפורמט iCal.";
  if (code === "not_calendar") return "בכתובת הזו אין יומן.";
  if (code === "too_big") return "היומן גדול מדי לייבוא.";
  if (code === "bad_url") return "הקישור לא תקין.";
  return "הייבוא האחרון לא הצליח. ננסה שוב בשעה הקרובה.";
}

const STATUS_CELL: Record<DayStatus, string> = {
  available: "bg-white text-ink ring-1 ring-ink/10",
  busy: "bg-espresso text-cream",
  off: "bg-ink/5 text-ink/40",
};

const when = (iso: string) => new Date(iso).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem", dateStyle: "short", timeStyle: "short" });

/** The chef's calendar: month view, a day's events and free/busy, and the Google Calendar links. */
export default async function CalendarPage({ searchParams }: Props) {
  const params = await searchParams;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login?next=/me/calendar");

  const { data: chef } = await supabase
    .from("chefs")
    .select("id, usual_days")
    .eq("owner_id", user.id)
    .maybeSingle<{ id: string; usual_days: number[] }>();
  if (!chef) redirect("/join");

  const today = ilDate();
  const month = isMonth(params.m) ? params.m : today.slice(0, 7);
  const selected = isDate(params.d) ? params.d : month === today.slice(0, 7) ? today : null;
  const grid = monthGrid(month);
  const gridStart = grid[0];
  const gridEnd = addDays(grid[grid.length - 1], 1);

  const [{ data: days }, { data: eventRows }, { data: overrides }, { data: settingsRows }] = await Promise.all([
    supabase.rpc("chef_calendar_days", { p_chef_id: chef.id, p_from: gridStart, p_days: grid.length }),
    supabase
      .from("chef_events")
      .select("id, source, title, starts_at, ends_at, all_day, location, guests, notes")
      .eq("chef_id", chef.id)
      .lt("starts_at", ilToDate(gridEnd).toISOString())
      .gt("ends_at", ilToDate(gridStart).toISOString())
      .order("starts_at")
      .limit(1000),
    selected
      ? supabase.from("chef_availability").select("status").eq("chef_id", chef.id).eq("day", selected)
      : Promise.resolve({ data: [] as { status: string }[] }),
    supabase.rpc("my_calendar_settings"),
  ]);

  const statusOf = new Map(((days ?? []) as { day: string; status: DayStatus }[]).map((r) => [r.day, r.status]));
  const events = (eventRows ?? []) as ChefEvent[];
  const eventsOn = (date: string) => {
    const start = ilToDate(date).getTime(), end = ilToDate(addDays(date, 1)).getTime();
    return events.filter((e) => new Date(e.starts_at).getTime() < end && new Date(e.ends_at).getTime() > start);
  };
  const override = (overrides as { status: string }[] | null)?.[0]?.status ?? null;
  const settings = ((settingsRows ?? []) as Settings[])[0] ?? null;
  const feedUrl = settings ? `${SITE.replace(/\/$/, "")}/api/calendar/${settings.feed_token}` : "";
  const dayEvents = selected ? eventsOn(selected) : [];
  const usual = selected ? chef.usual_days.includes(new Date(`${selected}T12:00:00Z`).getUTCDay()) : false;

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-6 px-4 py-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">היומן שלי</h1>
          <Link href="/me" className="text-sm font-semibold text-brand">
            לאזור האישי
          </Link>
        </div>

        {/* ── Month ─────────────────────────────── */}
        <section className="flex flex-col gap-3 rounded-3xl bg-white p-4 ring-1 ring-ink/5">
          <div className="flex items-center justify-between">
            <Link href={`/me/calendar?m=${shiftMonth(month, -1)}`} aria-label="החודש הקודם" className="flex size-11 items-center justify-center rounded-full ring-1 ring-ink/10">
              <span aria-hidden="true" className="rtl:rotate-180">‹</span>
            </Link>
            <h2 className="text-lg font-bold">{monthLabel(month)}</h2>
            <Link href={`/me/calendar?m=${shiftMonth(month, 1)}`} aria-label="החודש הבא" className="flex size-11 items-center justify-center rounded-full ring-1 ring-ink/10">
              <span aria-hidden="true" className="rtl:rotate-180">›</span>
            </Link>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-ink/60" aria-hidden="true">
            {WEEKDAY_SHORT.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {grid.map((date) => {
              const status = statusOf.get(date) ?? "off";
              const inMonth = date.startsWith(month);
              const count = eventsOn(date).length;
              return (
                <Link
                  key={date}
                  href={`/me/calendar?m=${month}&d=${date}`}
                  aria-label={`${dayLabel(date)}: ${status === "busy" ? "תפוס" : status === "available" ? "פנוי" : "לא עובד"}${count ? `, ${count} אירועים` : ""}`}
                  aria-current={date === selected ? "date" : undefined}
                  className={`relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm ${STATUS_CELL[status]} ${
                    inMonth ? "" : "opacity-40"
                  } ${date === selected ? "outline outline-2 outline-offset-1 outline-brand" : ""} ${date === today ? "font-extrabold" : ""}`}
                >
                  {Number(date.slice(8))}
                  {count > 0 && <span aria-hidden="true" className="absolute bottom-1.5 size-1.5 rounded-full bg-brand" />}
                </Link>
              );
            })}
          </div>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink/70">
            <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-white ring-1 ring-ink/20" /> פנוי</span>
            <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-espresso" /> תפוס</span>
            <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-ink/10" /> לא עובד</span>
            <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-brand" /> יש אירוע</span>
          </p>
        </section>

        {/* ── Selected day ──────────────────────── */}
        {selected && (
          <section className="flex flex-col gap-4 rounded-3xl bg-white p-4 ring-1 ring-ink/5" aria-labelledby="day-title">
            <h2 id="day-title" className="text-lg font-bold">{dayLabel(selected)}</h2>
            {params.note && NOTES[params.note] && (
              <p role="status" className="rounded-2xl bg-cream p-3 text-sm font-medium">{NOTES[params.note]}</p>
            )}

            <div className="flex flex-col gap-2">
              <p className="text-sm text-ink/70">
                {override === "busy"
                  ? "סימנת את היום כתפוס."
                  : override === "available"
                    ? "סימנת את היום כפנוי."
                    : dayEvents.length
                      ? "היום תפוס כי יש בו אירוע."
                      : usual
                        ? "יום עבודה רגיל שלך, ולכן הוא פנוי."
                        : "זה לא אחד מימי העבודה הרגילים שלך."}
              </p>
              <form action={setDayStatus} className="flex gap-2">
                <input type="hidden" name="date" value={selected} />
                <button name="status" value="available" aria-pressed={override === "available"}
                  className={`min-h-11 flex-1 rounded-full text-sm font-semibold ${override === "available" ? "bg-ink text-white" : "ring-1 ring-ink/15"}`}>
                  פנוי
                </button>
                <button name="status" value="busy" aria-pressed={override === "busy"}
                  className={`min-h-11 flex-1 rounded-full text-sm font-semibold ${override === "busy" ? "bg-ink text-white" : "ring-1 ring-ink/15"}`}>
                  תפוס
                </button>
                {override && (
                  <button name="status" value="auto" className="min-h-11 flex-1 rounded-full text-sm font-semibold ring-1 ring-ink/15">
                    ביטול הסימון
                  </button>
                )}
              </form>
            </div>

            {dayEvents.length > 0 && (
              <ul className="flex flex-col gap-3">
                {dayEvents.map((e) => (
                  <li key={e.id} className="rounded-2xl bg-cream p-3">
                    <p className="font-semibold">{e.title}</p>
                    <p className="text-sm text-ink/70">
                      {e.all_day ? "כל היום" : <bdi dir="ltr">{ilTime(new Date(e.starts_at))}–{ilTime(new Date(e.ends_at))}</bdi>}
                      {e.location ? ` · ${e.location}` : ""}
                      {e.guests ? ` · ${e.guests} אורחים` : ""}
                    </p>
                    {e.notes && <p className="mt-1 whitespace-pre-line text-sm">{e.notes}</p>}
                    {e.source === "google" ? (
                      <p className="mt-1 text-xs text-ink/60">מיומן גוגל. עורכים אותו ביומן גוגל.</p>
                    ) : (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-sm font-semibold text-brand">עריכה</summary>
                        <EventForm action={updateEvent} date={ilDate(new Date(e.starts_at))} event={e} submit="שמירה" />
                        <form action={deleteEvent} className="mt-2">
                          <input type="hidden" name="id" value={e.id} />
                          <input type="hidden" name="date" value={selected} />
                          <button className="min-h-11 text-sm font-semibold text-ink/70 underline">מחיקת האירוע</button>
                        </form>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <details open={dayEvents.length === 0}>
              <summary className="cursor-pointer font-semibold text-brand">הוספת אירוע</summary>
              <EventForm action={createEvent} date={selected} submit="הוספה ליומן" />
            </details>
          </section>
        )}

        {/* ── Google Calendar ───────────────────── */}
        <section id="sync" className="flex flex-col gap-4 rounded-3xl bg-white p-4 ring-1 ring-ink/5">
          <h2 className="text-lg font-bold">סנכרון עם יומן גוגל</h2>
          {params.sync && SYNC_NOTES[params.sync] && (
            <p role="status" className="rounded-2xl bg-cream p-3 text-sm font-medium">{SYNC_NOTES[params.sync]}</p>
          )}

          <div className="flex flex-col gap-2">
            <h3 className="font-semibold">מ-Chefa ליומן גוגל</h3>
            <p className="text-sm text-ink/70">
              ביומן גוגל במחשב: ליד &quot;יומנים אחרים&quot; לוחצים על +, בוחרים &quot;מכתובת URL&quot;, מדביקים את הקישור ולוחצים
              &quot;הוספת יומן&quot;. גוגל מעדכן יומן כזה בעצמו, בדרך כלל כל כמה שעות.
            </p>
            {feedUrl && (
              <div className="flex gap-2">
                <input readOnly value={feedUrl} dir="ltr" aria-label="הקישור ליומן שלך" className="min-w-0 flex-1 rounded-xl border border-ink/15 px-3 py-2 text-xs" />
                <CopyButton value={feedUrl} />
              </div>
            )}
            <p className="text-xs text-ink/60">מי שיש לו את הקישור רואה את האירועים שלך. אם הוא הגיע למישהו אחר, אפשר ליצור קישור חדש.</p>
            <form action={resetFeedLink}>
              <button className="min-h-11 text-sm font-semibold text-ink/70 underline">יצירת קישור חדש</button>
            </form>
          </div>

          <form action={saveImportUrl} className="flex flex-col gap-2">
            <h3 className="font-semibold">מיומן גוגל ל-Chefa</h3>
            <p className="text-sm text-ink/70">
              ביומן גוגל במחשב: הגדרות, בוחרים את היומן שלך ברשימה, ובחלק &quot;שילוב יומן&quot; מעתיקים את &quot;כתובת סודית בפורמט
              iCal&quot;. מדביקים אותה כאן. Chefa קורא את היומן פעם בשעה, וכל אירוע בו מסמן את היום כתפוס.
            </p>
            <input
              name="url"
              type="url"
              dir="ltr"
              defaultValue={settings?.import_url ?? ""}
              placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
              aria-label="הכתובת הסודית של יומן גוגל"
              className="rounded-xl border border-ink/15 px-3 py-2 text-sm"
            />
            <button className="min-h-11 rounded-full bg-brand font-semibold text-white">{settings?.import_url ? "שמירה" : "חיבור יומן גוגל"}</button>
            {settings?.import_url && (
              <p className="text-xs text-ink/60">
                {settings.last_import_error
                  ? importError(settings.last_import_error)
                  : settings.last_import_at
                    ? `עודכן לאחרונה ${when(settings.last_import_at)} · ${settings.imported_count ?? 0} אירועים בחצי השנה הקרובה`
                    : "הייבוא הראשון בדרך."}{" "}
                כדי לנתק, מוחקים את הקישור ושומרים.
              </p>
            )}
          </form>
        </section>
      </main>
    </>
  );
}

function EventForm({
  action,
  date,
  event,
  submit,
}: {
  action: (formData: FormData) => Promise<void>;
  date: string;
  event?: ChefEvent;
  submit: string;
}) {
  const field = "rounded-xl border border-ink/15 px-3 py-2 font-normal";
  return (
    <form action={action} className="mt-3 flex flex-col gap-3">
      {event && <input type="hidden" name="id" value={event.id} />}
      <label className="flex flex-col gap-1 text-sm font-semibold">
        מה
        <input name="title" required maxLength={120} defaultValue={event?.title} placeholder="ארוחת שישי למשפחת לוי" className={field} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        תאריך
        <input name="date" type="date" required defaultValue={date} className={field} />
      </label>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input name="all_day" type="checkbox" defaultChecked={event?.all_day} className="size-5" />
        כל היום
      </label>
      <div className="flex gap-3">
        <label className="flex flex-1 flex-col gap-1 text-sm font-semibold">
          משעה
          <input name="start" type="time" defaultValue={event && !event.all_day ? ilTime(new Date(event.starts_at)) : "19:00"} className={field} />
        </label>
        <label className="flex flex-1 flex-col gap-1 text-sm font-semibold">
          עד שעה
          <input name="end" type="time" defaultValue={event && !event.all_day ? ilTime(new Date(event.ends_at)) : "23:00"} className={field} />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        איפה (לא חובה)
        <input name="location" maxLength={200} defaultValue={event?.location ?? ""} className={field} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        כמה אורחים (לא חובה)
        <input name="guests" type="number" min={1} max={5000} inputMode="numeric" defaultValue={event?.guests ?? ""} className={field} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        הערות (לא חובה)
        <textarea name="notes" rows={3} maxLength={2000} defaultValue={event?.notes ?? ""} className={field} />
      </label>
      <button className="min-h-11 rounded-full bg-brand font-semibold text-white">{submit}</button>
    </form>
  );
}
