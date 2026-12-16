"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { addDays, ilToDate, isDate } from "@/lib/calendar";

/** The signed-in user's chef id, or a redirect to log in. */
async function myChef() {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login?next=/me/calendar");
  const { data: chef } = await supabase.from("chefs").select("id").eq("owner_id", user.id).maybeSingle<{ id: string }>();
  if (!chef) redirect("/join");
  return { supabase, chefId: chef.id };
}

const back = (date: string, note?: string) => {
  const q = new URLSearchParams({ m: date.slice(0, 7), d: date });
  if (note) q.set("note", note);
  return `/me/calendar?${q}`;
};
const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max) || null;
const time = (v: FormDataEntryValue | null) => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null);

/** Mark one day: available / busy by hand, or "auto" to go back to the usual days and events. */
export async function setDayStatus(formData: FormData) {
  const date = String(formData.get("date") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!isDate(date)) redirect("/me/calendar");
  const { supabase, chefId } = await myChef();
  const { error } =
    status === "auto"
      ? await supabase.from("chef_availability").delete().eq("chef_id", chefId).eq("day", date)
      : status === "available" || status === "busy"
        ? await supabase.from("chef_availability").upsert({ chef_id: chefId, day: date, status })
        : { error: null };
  revalidatePath("/me/calendar");
  redirect(back(date, error ? "failed" : undefined));
}

/** Read the event fields from the form; null when something required is missing or wrong. */
function eventFields(formData: FormData) {
  const date = String(formData.get("date") ?? "");
  const title = text(formData, "title", 120);
  if (!isDate(date) || !title) return null;
  const allDay = formData.get("all_day") === "on";
  let starts: Date, ends: Date;
  if (allDay) {
    starts = ilToDate(date);
    ends = ilToDate(addDays(date, 1));
  } else {
    const from = time(formData.get("start"));
    const to = time(formData.get("end"));
    if (!from) return null;
    starts = ilToDate(date, from);
    // No end, or an end before the start (e.g. 19:00–01:00): ends the next day, or 3 hours later.
    ends = to ? ilToDate(to > from ? date : addDays(date, 1), to) : new Date(starts.getTime() + 3 * 60 * 60 * 1000);
  }
  const guestsRaw = Number(formData.get("guests"));
  return {
    date,
    row: {
      title,
      all_day: allDay,
      starts_at: starts.toISOString(),
      ends_at: ends.toISOString(),
      location: text(formData, "location", 200),
      guests: Number.isInteger(guestsRaw) && guestsRaw >= 1 && guestsRaw <= 5000 ? guestsRaw : null,
      notes: text(formData, "notes", 2000),
    },
  };
}

export async function createEvent(formData: FormData) {
  const fields = eventFields(formData);
  const date = String(formData.get("date") ?? "");
  if (!fields) redirect(back(isDate(date) ? date : new Date().toISOString().slice(0, 10), "missing"));
  const { supabase, chefId } = await myChef();
  const { error } = await supabase.from("chef_events").insert({ chef_id: chefId, ...fields.row });
  revalidatePath("/me/calendar");
  redirect(back(fields.date, error ? "failed" : "added"));
}

export async function updateEvent(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const fields = eventFields(formData);
  const date = String(formData.get("date") ?? "");
  if (!fields || !id) redirect(back(isDate(date) ? date : new Date().toISOString().slice(0, 10), "missing"));
  const { supabase, chefId } = await myChef();
  const { error } = await supabase.from("chef_events").update(fields.row).eq("id", id).eq("chef_id", chefId).eq("source", "chefa");
  revalidatePath("/me/calendar");
  redirect(back(fields.date, error ? "failed" : "saved"));
}

export async function deleteEvent(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const date = String(formData.get("date") ?? "");
  const { supabase, chefId } = await myChef();
  const { error } = await supabase.from("chef_events").delete().eq("id", id).eq("chef_id", chefId).eq("source", "chefa");
  revalidatePath("/me/calendar");
  redirect(back(isDate(date) ? date : new Date().toISOString().slice(0, 10), error ? "failed" : "deleted"));
}

/** Save or clear the Google "secret address in iCal format"; the import starts right away. */
export async function saveImportUrl(formData: FormData) {
  const url = String(formData.get("url") ?? "").trim();
  const { supabase } = await myChef();
  const { error } = await supabase.rpc("set_calendar_import_url", { p_url: url });
  revalidatePath("/me/calendar");
  redirect(`/me/calendar?sync=${error ? (error.message.includes("bad url") ? "bad_url" : "failed") : url ? "import_saved" : "import_cleared"}#sync`);
}

export async function resetFeedLink() {
  const { supabase } = await myChef();
  const { error } = await supabase.rpc("reset_calendar_feed_token");
  revalidatePath("/me/calendar");
  redirect(`/me/calendar?sync=${error ? "failed" : "feed_reset"}#sync`);
}
