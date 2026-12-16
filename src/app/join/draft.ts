import { OPTION_GROUPS } from "@/lib/options";
import type { Chef, ChefCategory, CollageLayout, WorkPlace } from "@/lib/types";

/** The signup has 3 steps and then the preview. */
export const PREVIEW_STEP = 4;
export const MAX_CUSTOM_MEALS = 5;
export const MAX_CUSTOM_MEAL_LENGTH = 30;
/** "A few words about you" is required (owner's decision, 16.12). */
export const MIN_BIO_LENGTH = 60;

/** Birth years offered in the form, newest first. No minimum age (owner's decision, 16.12). */
export function birthYearOptions(): number[] {
  const top = new Date().getFullYear();
  return Array.from({ length: top - 1940 + 1 }, (_, i) => top - i);
}

/** Everything the chef fills in the signup form. Shared by the form (browser) and the save action (server). */
export interface ChefDraft {
  category: ChefCategory;
  display_name: string;
  birth_year: number | null; // private chefs only
  region: string;
  food_tags: string[]; // meals + cuisines, from the fixed lists
  custom_meals: string[]; // meal types the chef typed in
  custom_cuisines: string[]; // cuisine types the chef typed in
  guests_min: number | null; // catering only
  guests_max: number | null;
  catering_services: string[];
  bio: string;
  work_history: WorkPlace[];
  whatsapp: string;
  phone: string;
  instagram: string;
  collage_layout: CollageLayout;
  /** Agrees to get system messages (approval, "did a meal close?") by WhatsApp / SMS. Stored on the profile. */
  messaging_consent: boolean;
}

export function draftFromChef(chef: Chef | null, fallbackName: string, messagingConsent: boolean): ChefDraft {
  return {
    category: chef?.category ?? "private_chef",
    display_name: chef?.display_name ?? fallbackName.split(" ")[0] ?? "",
    birth_year: chef?.birth_year ?? (chef?.birth_date ? Number(chef.birth_date.slice(0, 4)) : null),
    region: chef?.region ?? "",
    food_tags: chef?.food_tags ?? [],
    custom_meals: chef?.custom_meals ?? [],
    custom_cuisines: chef?.custom_cuisines ?? [],
    guests_min: chef?.guests_min ?? null,
    guests_max: chef?.guests_max ?? null,
    catering_services: chef?.catering_services ?? [],
    bio: chef?.bio ?? "",
    work_history: chef?.work_history ?? [],
    whatsapp: chef?.whatsapp ?? "",
    phone: chef?.phone ?? "",
    instagram: chef?.instagram ?? "",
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

export function isMeal(id: string) {
  return OPTION_GROUPS.meal.includes(id);
}

export function isCuisine(id: string) {
  return OPTION_GROUPS.cuisine.includes(id);
}

/** The step that still needs something, so a returning chef lands where they stopped (4 = all set, preview). */
export function firstIncompleteStep(d: ChefDraft, hasMainPhoto: boolean): number {
  for (const step of [1, 2, 3]) if (validateStep(step, d, hasMainPhoto)) return step;
  return PREVIEW_STEP;
}

/** Returns a Hebrew message for the first problem in the step, or null when it can move on. */
export function validateStep(step: number, d: ChefDraft, hasMainPhoto: boolean): string | null {
  const catering = d.category === "catering";
  switch (step) {
    case 1: {
      if (d.display_name.trim().length < 2) return catering ? "מה שם העסק?" : "מה השם שיופיע בכרטיס?";
      if (!catering) {
        // No minimum age (owner's decision, 16.12) – only a year that makes sense.
        const year = d.birth_year ?? 0;
        if (!year) return "צריך לבחור שנת לידה";
        if (year < 1920 || year > new Date().getFullYear()) return "שנת הלידה לא נראית נכונה";
      }
      if (!d.region) return "באיזה אזור אתם עובדים?";
      const whatsapp = normalizePhone(d.whatsapp);
      const phone = normalizePhone(d.phone);
      if (whatsapp === null) return "מספר הוואטסאפ לא נראה נכון";
      if (phone === null) return "מספר הטלפון לא נראה נכון";
      if (!whatsapp && !phone) return "צריך מספר וואטסאפ, כדי שלקוחות יוכלו לפנות";
      return null;
    }
    case 2:
      return hasMainPhoto ? null : "צריך להעלות תמונה ראשית";
    case 3: {
      // At least one from the fixed lists, so every chef shows up in the feed filter.
      if (d.food_tags.length === 0) return "בחרו לפחות סוג ארוחה או מטבח אחד מהרשימה";
      if (catering && d.guests_min && d.guests_max && d.guests_min > d.guests_max)
        return "מספר האורחים המינימלי גדול מהמקסימלי";
      return null;
    }
    case PREVIEW_STEP: {
      // About + Instagram are required; work places stay optional (owner's decision, 16.12).
      if (d.bio.trim().length < MIN_BIO_LENGTH)
        return `כתבו כמה מילים עליכם, לפחות ${MIN_BIO_LENGTH} תווים. זה מה שלקוחות קוראים ראשון`;
      const instagram = normalizeInstagram(d.instagram);
      if (instagram === "") return "צריך למלא שם משתמש באינסטגרם";
      if (instagram === null) return "שם המשתמש באינסטגרם לא נראה נכון";
      return null;
    }
    default:
      return null;
  }
}
