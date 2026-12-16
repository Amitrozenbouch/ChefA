import type { ChefCategory, KosherLevel, ListingStatus } from "./types";

/**
 * Hebrew labels for option ids. Mirrors the seed in
 * supabase/migrations/20261215090100_seed_options_and_demo.sql – keep both in sync.
 */
export const OPTION_LABELS: Record<string, string> = {
  // regions
  north: "צפון",
  haifa: "חיפה והקריות",
  sharon: "שרון",
  center: "מרכז",
  "tel-aviv": "תל אביב",
  jerusalem: "ירושלים",
  shfela: "שפלה",
  south: "דרום",
  eilat: "אילת והערבה",
  // meals
  tasting: "ארוחת טעימות",
  "fine-dining": "פיין דיינינג",
  buffet: "בופה",
  shabbat: "ארוחת שישי",
  "home-style": "אוכל ביתי",
  bbq: "על האש",
  // cuisines
  italian: "איטלקי",
  asian: "אסייתי",
  mediterranean: "ים-תיכוני",
  vegan: "טבעוני",
  // catering services
  dishes: "כלים רגילים",
  disposables: "כלים חד-פעמיים",
  staff: "צוות הגשה",
  setup: "שולחנות, מפות והקמה",
};

/** Option ids per group, in display order. Mirrors the seed migration – keep all three in sync. */
export const OPTION_GROUPS = {
  region: ["north", "haifa", "sharon", "center", "tel-aviv", "jerusalem", "shfela", "south", "eilat"],
  meal: ["tasting", "fine-dining", "buffet", "shabbat", "home-style", "bbq"],
  cuisine: ["italian", "asian", "mediterranean", "vegan"],
  catering_service: ["dishes", "disposables", "staff", "setup"],
} satisfies Record<string, string[]>;

export type OptionGroup = keyof typeof OPTION_GROUPS;

export function optionLabel(id: string | null | undefined): string {
  if (!id) return "";
  return OPTION_LABELS[id] ?? id;
}

export const CATEGORY_LABELS: Record<ChefCategory, string> = {
  private_chef: "שף פרטי",
  catering: "חברת קייטרינג",
};

export const KOSHER_LABELS: Record<KosherLevel, string> = {
  kosher: "כשר",
  kosher_mehadrin: "כשר למהדרין",
  not_kosher: "לא כשר",
};

export const STATUS_LABELS: Record<ListingStatus, string> = {
  draft: "טיוטה",
  pending: "ממתין לאישור",
  approved: "מאושר",
  changes_requested: "נדרש תיקון",
};

/** Age shown on the card: this year minus the birth year. Can be one more than the real age before the birthday. */
export function ageFromBirthYear(year: number | null | undefined): number | null {
  if (!year) return null;
  const age = new Date().getFullYear() - year;
  return age >= 0 && age <= 110 ? age : null;
}

/** Age in whole years from an ISO date (YYYY-MM-DD). We store birth dates, never ages. */
export function ageFromBirthDate(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const born = new Date(birthDate);
  if (Number.isNaN(born.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - born.getFullYear();
  const beforeBirthday =
    now.getMonth() < born.getMonth() ||
    (now.getMonth() === born.getMonth() && now.getDate() < born.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}
