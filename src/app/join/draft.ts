import { OPTION_GROUPS, ageFromBirthDate } from "@/lib/options";
import type { Chef, ChefCategory, CollageLayout, KosherLevel, WorkPlace } from "@/lib/types";

/** Everything the chef fills in the signup form. Shared by the form (browser) and the save action (server). */
export interface ChefDraft {
  category: ChefCategory;
  display_name: string;
  birth_date: string; // YYYY-MM-DD, or "" when empty. Private chefs only.
  region: string;
  kosher: KosherLevel | "";
  food_tags: string[]; // meals + cuisines
  occasions: string[];
  menu_flexibility: number | null;
  guests_min: number | null; // catering only
  guests_max: number | null;
  catering_services: string[];
  bio: string;
  work_history: WorkPlace[];
  whatsapp: string;
  phone: string;
  instagram: string;
  usual_days: number[];
  collage_layout: CollageLayout;
  /** Agrees to get system messages (approval, "did a meal close?") by WhatsApp / SMS. Stored on the profile. */
  messaging_consent: boolean;
}

export function draftFromChef(chef: Chef | null, fallbackName: string, messagingConsent: boolean): ChefDraft {
  return {
    category: chef?.category ?? "private_chef",
    display_name: chef?.display_name ?? fallbackName.split(" ")[0] ?? "",
    birth_date: chef?.birth_date ?? "",
    region: chef?.region ?? "",
    kosher: chef?.kosher ?? "",
    food_tags: chef?.food_tags ?? [],
    occasions: chef?.occasions ?? [],
    menu_flexibility: chef?.menu_flexibility ?? null,
    guests_min: chef?.guests_min ?? null,
    guests_max: chef?.guests_max ?? null,
    catering_services: chef?.catering_services ?? [],
    bio: chef?.bio ?? "",
    work_history: chef?.work_history ?? [],
    whatsapp: chef?.whatsapp ?? "",
    phone: chef?.phone ?? "",
    instagram: chef?.instagram ?? "",
    usual_days: chef?.usual_days ?? [],
    collage_layout: chef?.collage_layout ?? "grid4",
    messaging_consent: messagingConsent,
  };
}

/** Israeli phone → "0501234567". "" stays "", anything unreadable → null. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, "");
  if (!digits) return "";
  const local = digits.startsWith("+972") ? "0" + digits.slice(4) : digits.startsWith("972") ? "0" + digits.slice(3) : digits;
  return /^0\d{8,9}$/.test(local) ? local : null;
}

/** Instagram handle without "@" or the site address. "" stays "", invalid → null. */
export function normalizeInstagram(input: string): string | null {
  const handle = input
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .replace(/[/?].*$/, "");
  if (!handle) return "";
  return /^[A-Za-z0-9._]{1,30}$/.test(handle) ? handle : null;
}

export const MIN_CHEF_AGE = 16;

export function isMeal(id: string) {
  return OPTION_GROUPS.meal.includes(id);
}

export function isCuisine(id: string) {
  return OPTION_GROUPS.cuisine.includes(id);
}

/** The step that still needs something, so a returning chef lands where they stopped (7 = all set, preview). */
export function firstIncompleteStep(d: ChefDraft, hasMainPhoto: boolean): number {
  if (validateStep(1, d, hasMainPhoto)) return 1;
  if (validateStep(2, d, hasMainPhoto)) return 2;
  if (validateStep(3, d, hasMainPhoto)) return 3;
  if (validateStep(5, d, hasMainPhoto)) return 5;
  return 7;
}

/** Returns a Hebrew message for the first problem in the step, or null when it can move on. */
export function validateStep(step: number, d: ChefDraft, hasMainPhoto: boolean): string | null {
  const catering = d.category === "catering";
  switch (step) {
    case 1: {
      if (d.display_name.trim().length < 2) return catering ? "מה שם העסק?" : "מה השם שיופיע בכרטיס?";
      if (!catering) {
        const age = ageFromBirthDate(d.birth_date || null);
        if (age === null) return "צריך למלא תאריך לידה";
        if (age < MIN_CHEF_AGE || age > 100) return "תאריך הלידה לא נראה נכון";
      }
      if (!d.region) return "באיזה אזור אתם עובדים?";
      return null;
    }
    case 2:
      return hasMainPhoto ? null : "צריך להעלות תמונה ראשית";
    case 3: {
      if (d.food_tags.length === 0) return "בחרו לפחות סוג ארוחה או מטבח אחד";
      if (catering && d.guests_min && d.guests_max && d.guests_min > d.guests_max)
        return "מספר האורחים המינימלי גדול מהמקסימלי";
      return null;
    }
    case 5: {
      const whatsapp = normalizePhone(d.whatsapp);
      const phone = normalizePhone(d.phone);
      if (whatsapp === null) return "מספר הוואטסאפ לא נראה נכון";
      if (phone === null) return "מספר הטלפון לא נראה נכון";
      if (!whatsapp && !phone) return "צריך לפחות דרך אחת ליצירת קשר: וואטסאפ או טלפון";
      if (normalizeInstagram(d.instagram) === null) return "שם המשתמש באינסטגרם לא נראה נכון";
      return null;
    }
    default:
      return null;
  }
}
