import { CATEGORY_LABELS, KOSHER_LABELS, ageFromBirthDate, optionLabel } from "@/lib/options";
import type { Chef, WorkPlace } from "@/lib/types";

/** Columns any visitor may read. Guests can't select `*` on chefs (the pending edit is hidden from them). */
export const PUBLIC_CHEF_COLUMNS =
  "id, owner_id, slug, category, display_name, birth_date, region, kosher, food_tags, occasions, menu_flexibility, bio, work_history, usual_days, whatsapp, phone, instagram, collage_layout, guests_min, guests_max, catering_services, status, submitted_at, approved_at, is_demo";

const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

/** The editable fields of a chef profile, as plain Hebrew text. Used by the admin review screen. */
export const CHEF_FIELDS: { key: keyof Chef; label: string; format: (c: Partial<Chef>) => string }[] = [
  { key: "category", label: "סוג", format: (c) => (c.category ? CATEGORY_LABELS[c.category] : "") },
  { key: "display_name", label: "שם", format: (c) => c.display_name ?? "" },
  {
    key: "birth_date",
    label: "תאריך לידה",
    format: (c) => (c.birth_date ? `${c.birth_date} (גיל ${ageFromBirthDate(c.birth_date)})` : ""),
  },
  { key: "region", label: "אזור", format: (c) => optionLabel(c.region) },
  { key: "kosher", label: "כשרות", format: (c) => (c.kosher ? KOSHER_LABELS[c.kosher] : "") },
  { key: "food_tags", label: "ארוחות ומטבחים", format: (c) => (c.food_tags ?? []).map(optionLabel).join(", ") },
  { key: "occasions", label: "מתאים במיוחד ל", format: (c) => (c.occasions ?? []).map(optionLabel).join(", ") },
  { key: "menu_flexibility", label: "פתיחות לשינויים", format: (c) => (c.menu_flexibility ? `${c.menu_flexibility} מתוך 5` : "") },
  {
    key: "guests_min",
    label: "אורחים",
    format: (c) => (c.guests_min || c.guests_max ? `${c.guests_min ?? "?"}–${c.guests_max ?? "?"}` : ""),
  },
  { key: "catering_services", label: "שירותי קייטרינג", format: (c) => (c.catering_services ?? []).map(optionLabel).join(", ") },
  { key: "bio", label: "קצת עליי", format: (c) => c.bio ?? "" },
  {
    key: "work_history",
    label: "איפה עבד",
    format: (c) => ((c.work_history ?? []) as WorkPlace[]).map((w) => (w.role ? `${w.place} (${w.role})` : w.place)).join(", "),
  },
  { key: "whatsapp", label: "וואטסאפ", format: (c) => c.whatsapp ?? "" },
  { key: "phone", label: "טלפון", format: (c) => c.phone ?? "" },
  { key: "instagram", label: "אינסטגרם", format: (c) => (c.instagram ? `@${c.instagram}` : "") },
  { key: "usual_days", label: "ימים פנויים", format: (c) => (c.usual_days ?? []).map((d) => DAY_NAMES[d]).join(", ") },
  { key: "collage_layout", label: "פריסת קולאז'", format: (c) => c.collage_layout ?? "" },
];

/** Live values merged with a pending edit, the way the profile will look once the edit is approved. */
export function withEdit(chef: Chef): Chef {
  return chef.edit ? ({ ...chef, ...chef.edit } as Chef) : chef;
}
