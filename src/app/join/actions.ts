"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { OPTION_GROUPS } from "@/lib/options";
import { slugify } from "@/lib/slug";
import type { ListingStatus } from "@/lib/types";
import {
  type ChefDraft,
  MAX_CUSTOM_MEALS,
  MAX_CUSTOM_MEAL_LENGTH,
  PREVIEW_STEP,
  normalizeInstagram,
  normalizePhone,
  validateStep,
} from "./draft";

type Failure = { ok: false; error: string };
type OwnChef = { id: string; slug: string | null; status: ListingStatus; edit_status: ListingStatus | null };
export type SaveResult = { ok: true; chefId: string; slug: string | null } | Failure;
export type SubmitResult = { ok: true } | Failure;

const fail = (error: string): Failure => ({ ok: false, error });

const CATEGORIES = ["private_chef", "catering"];
const LAYOUTS = ["grid4", "big3", "tall3"];

/** Keeps only known option ids, without duplicates. */
function pick(ids: unknown, allowed: string[]): string[] {
  if (!Array.isArray(ids)) return [];
  return [...new Set(ids.filter((x): x is string => typeof x === "string" && allowed.includes(x)))];
}

/** Meal types the chef typed: trimmed, short, no duplicates, at most a few. */
function customMeals(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const clean = list
    .filter((x): x is string => typeof x === "string")
    .map((x) => x.replace(/\s+/g, " ").trim().slice(0, MAX_CUSTOM_MEAL_LENGTH))
    .filter((x) => x.length >= 2);
  return [...new Set(clean)].slice(0, MAX_CUSTOM_MEALS);
}

function positiveInt(n: unknown): number | null {
  return typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 100000 ? n : null;
}

/** Turns what the browser sent into a safe row for public.chefs. Never trusts the client. */
function toRow(d: ChefDraft): { row: Record<string, unknown> } | { error: string } {
  const category = CATEGORIES.includes(d.category) ? d.category : "private_chef";
  const catering = category === "catering";

  const display_name = String(d.display_name ?? "").trim().slice(0, 60);
  if (display_name.length < 2) return { error: "צריך למלא שם" };

  const year = Number(d.birth_year);
  const birth_year = !catering && Number.isInteger(year) && year >= 1920 && year <= new Date().getFullYear() ? year : null;

  const whatsapp = normalizePhone(String(d.whatsapp ?? ""));
  const phone = normalizePhone(String(d.phone ?? ""));
  const instagram = normalizeInstagram(String(d.instagram ?? ""));
  if (whatsapp === null || phone === null) return { error: "מספר הטלפון לא נראה נכון" };
  if (instagram === null) return { error: "שם המשתמש באינסטגרם לא נראה נכון" };

  const work_history = (Array.isArray(d.work_history) ? d.work_history : [])
    .map((w) => ({ place: String(w?.place ?? "").trim().slice(0, 80), role: String(w?.role ?? "").trim().slice(0, 60) }))
    .filter((w) => w.place)
    .slice(0, 10)
    .map((w) => (w.role ? w : { place: w.place }));

  let guests_min = catering ? positiveInt(d.guests_min) : null;
  let guests_max = catering ? positiveInt(d.guests_max) : null;
  if (guests_min && guests_max && guests_min > guests_max) [guests_min, guests_max] = [guests_max, guests_min];

  return {
    row: {
      category,
      display_name,
      birth_year,
      region: OPTION_GROUPS.region.includes(d.region) ? d.region : null,
      food_tags: pick(d.food_tags, [...OPTION_GROUPS.meal, ...OPTION_GROUPS.cuisine]),
      custom_meals: customMeals(d.custom_meals),
      custom_cuisines: customMeals(d.custom_cuisines),
      guests_min,
      guests_max,
      catering_services: catering ? pick(d.catering_services, OPTION_GROUPS.catering_service) : [],
      bio: String(d.bio ?? "").trim().slice(0, 2000) || null,
      work_history,
      whatsapp: whatsapp || null,
      phone: phone || null,
      instagram: instagram || null,
      collage_layout: LAYOUTS.includes(d.collage_layout) ? d.collage_layout : "grid4",
    },
  };
}

function randomSuffix() {
  return Math.random().toString(36).slice(2, 6).padEnd(4, "0");
}

/** Saves the signup form as a draft. Creates the chef row (with a permanent slug) on the first save. */
export async function saveChefDraft(draft: ChefDraft): Promise<SaveResult> {
  const { supabase, user } = await getCurrentUser();
  if (!user) return fail("פג תוקף הכניסה. צריך להתחבר מחדש.");

  const cleaned = toRow(draft);
  if ("error" in cleaned) return fail(cleaned.error);

  // Consent to system messages lives on the profile (it's about the person, not the listing).
  const { data: me } = await supabase.from("profiles").select("messaging_consent_at").eq("id", user.id).maybeSingle<{ messaging_consent_at: string | null }>();
  if (!!draft.messaging_consent !== !!me?.messaging_consent_at) {
    await supabase
      .from("profiles")
      .update({ messaging_consent_at: draft.messaging_consent ? new Date().toISOString() : null })
      .eq("id", user.id);
  }

  const readOwn = () =>
    supabase
      .from("chefs")
      .select("id, slug, status, edit_status")
      .eq("owner_id", user.id)
      .maybeSingle<OwnChef>();

  const { data: existing, error: readError } = await readOwn();
  if (readError) return fail("לא הצלחנו לשמור. נסו שוב בעוד רגע.");

  const update = async (chef: OwnChef): Promise<SaveResult> => {
    if (chef.status === "pending" || chef.edit_status === "pending")
      return fail("הפרופיל נשלח לאישור. אפשר יהיה לערוך אותו שוב אחרי שהצוות יעבור עליו.");
    // An approved profile stays live as it is; the changes wait in `edit` until an admin approves them.
    const patch = chef.status === "approved" ? { edit: cleaned.row } : cleaned.row;
    const { error } = await supabase.from("chefs").update(patch).eq("id", chef.id);
    if (error) return fail("לא הצלחנו לשמור. נסו שוב בעוד רגע.");
    return { ok: true, chefId: chef.id, slug: chef.slug };
  };

  if (existing) return update(existing);

  const base = slugify(cleaned.row.display_name as string);
  for (let attempt = 0; attempt < 4; attempt++) {
    const slug = attempt === 0 && base ? base : `${(base || "chef").slice(0, 30).replace(/-$/, "")}-${randomSuffix()}`;
    const { data, error } = await supabase
      .from("chefs")
      .insert({ ...cleaned.row, owner_id: user.id, slug })
      .select("id, slug")
      .single<{ id: string; slug: string | null }>();

    if (!error && data) {
      revalidatePath("/me");
      return { ok: true, chefId: data.id, slug: data.slug };
    }
    if (error?.code !== "23505") return fail("לא הצלחנו לשמור. נסו שוב בעוד רגע.");

    // Unique clash: either the slug is taken (try another), or this user's row was just created by a double tap.
    const { data: again } = await readOwn();
    if (again) return update(again);
  }
  return fail("לא הצלחנו לשמור. נסו שוב בעוד רגע.");
}

/** Saves the final version and sends the profile to the admin queue. */
export async function submitChefForReview(draft: ChefDraft): Promise<SubmitResult> {
  const saved = await saveChefDraft(draft);
  if (!saved.ok) return saved;

  const { supabase, user } = await getCurrentUser();
  const { count } = await supabase
    .from("chef_photos")
    .select("id", { count: "exact", head: true })
    .eq("chef_id", saved.chefId)
    .eq("kind", "main");
  const hasMainPhoto = (count ?? 0) > 0;

  for (const step of [1, 2, 3, PREVIEW_STEP]) {
    const problem = validateStep(step, draft, hasMainPhoto);
    if (problem) return fail(problem);
  }

  const { data: own } = await supabase.from("chefs").select("status").eq("id", saved.chefId).single<{ status: ListingStatus }>();
  const fn = own?.status === "approved" ? "submit_chef_edit" : "submit_chef_for_review";
  const { error } = await supabase.rpc(fn, { p_chef_id: saved.chefId });
  if (error) {
    if (error.message.includes("already submitted")) return fail("הפרופיל כבר נשלח לאישור.");
    if (error.message.includes("missing")) return fail("חסרים פרטי חובה. עברו על השלבים ונסו שוב.");
    return fail("השליחה נכשלה. נסו שוב בעוד רגע.");
  }

  // Submitting means accepting the terms and the privacy policy (the text above the button says so).
  await supabase.from("profiles").update({ terms_accepted_at: new Date().toISOString() }).eq("id", user!.id);

  revalidatePath("/join");
  revalidatePath("/me");
  revalidatePath("/admin");
  return { ok: true };
}
