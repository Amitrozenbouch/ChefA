"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { bookingTimes, isBookingStatus } from "@/lib/bookings";

/** The signed-in user's chef id, or a redirect. */
async function myChef(next: string) {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  const { data: chef } = await supabase.from("chefs").select("id").eq("owner_id", user.id).maybeSingle<{ id: string }>();
  if (!chef) redirect("/join");
  return { supabase, chefId: chef.id };
}

const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max) || null;

function numberIn(v: FormDataEntryValue | null, min: number, max: number, integer: boolean) {
  const s = String(v ?? "").replace(/[,\s₪]/g, "");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) return null;
  return integer ? n : Math.round(n * 100) / 100;
}

const refresh = () => {
  revalidatePath("/me/bookings");
  revalidatePath("/me/clients");
  revalidatePath("/me/calendar");
};

/** Create or update a booking. A new client typed in the form is added to the chef's clients first. */
export async function saveBooking(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const back = id ? `/me/bookings/${id}` : "/me/bookings/new";
  const { supabase, chefId } = await myChef(back);

  let clientId: string | null = String(formData.get("client_id") ?? "") || null;
  const newName = text(formData, "new_client_name", 80);
  if (newName) {
    const { data: client, error } = await supabase
      .from("chef_clients")
      .insert({ chef_id: chefId, name: newName, phone: text(formData, "new_client_phone", 30) })
      .select("id")
      .single<{ id: string }>();
    if (error || !client) redirect(`${back}?note=failed`);
    clientId = client.id;
  }

  const status = String(formData.get("status") ?? "inquiry");
  const row = {
    client_id: clientId,
    title: text(formData, "title", 120),
    status: isBookingStatus(status) ? status : "inquiry",
    ...bookingTimes(String(formData.get("date") ?? ""), formData.get("all_day") === "on", String(formData.get("start") ?? ""), String(formData.get("end") ?? "")),
    guests: numberIn(formData.get("guests"), 1, 5000, true),
    location: text(formData, "location", 200),
    price: numberIn(formData.get("price"), 0, 9_999_999, false),
    notes: text(formData, "notes", 2000),
  };

  const { data, error } = id
    ? await supabase.from("bookings").update(row).eq("id", id).eq("chef_id", chefId).select("id").single<{ id: string }>()
    : await supabase.from("bookings").insert({ chef_id: chefId, ...row }).select("id").single<{ id: string }>();
  refresh();
  if (error || !data) redirect(`${back}?note=failed`);
  redirect(`/me/bookings/${data.id}?note=saved`);
}

/** Quick status change from the booking page. */
export async function setBookingStatus(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  const { supabase, chefId } = await myChef(`/me/bookings/${id}`);
  const { error } = isBookingStatus(status)
    ? await supabase.from("bookings").update({ status }).eq("id", id).eq("chef_id", chefId)
    : { error: true };
  refresh();
  redirect(`/me/bookings/${id}?note=${error ? "failed" : "saved"}`);
}

export async function deleteBooking(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { supabase, chefId } = await myChef(`/me/bookings/${id}`);
  const { error } = await supabase.from("bookings").delete().eq("id", id).eq("chef_id", chefId);
  refresh();
  redirect(error ? `/me/bookings/${id}?note=failed` : "/me/bookings?note=deleted");
}

/** Add, update or delete a client. */
export async function saveClient(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { supabase, chefId } = await myChef("/me/clients");
  const name = text(formData, "name", 80);
  if (!name) redirect(id ? `/me/clients/${id}?note=missing` : "/me/clients?note=missing");
  const row = { name, phone: text(formData, "phone", 30), notes: text(formData, "notes", 2000) };
  const { data, error } = id
    ? await supabase.from("chef_clients").update(row).eq("id", id).eq("chef_id", chefId).select("id").single<{ id: string }>()
    : await supabase.from("chef_clients").insert({ chef_id: chefId, ...row }).select("id").single<{ id: string }>();
  refresh();
  if (error || !data) redirect(id ? `/me/clients/${id}?note=failed` : "/me/clients?note=failed");
  redirect(`/me/clients/${data.id}?note=saved`);
}

export async function deleteClient(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { supabase, chefId } = await myChef("/me/clients");
  const { error } = await supabase.from("chef_clients").delete().eq("id", id).eq("chef_id", chefId);
  refresh();
  redirect(error ? `/me/clients/${id}?note=failed` : "/me/clients?note=deleted");
}
