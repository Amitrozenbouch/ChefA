/**
 * The legal details shown in /privacy and /terms. Fill these in once they're known; an empty value shows as
 * "[להשלמה: …]" on the page so a missing detail is never hidden.
 * Set `draft` to false after the lawyer has checked both pages – that removes the "draft" note at the top.
 */
export const LEGAL = {
  /** Owner of the database: full name or business name. */
  ownerName: "",
  /** עוסק / ח.פ. number. */
  ownerNumber: "",
  /** Email for privacy and general requests. */
  email: "",
  /** City whose courts hear disputes (terms §12). */
  courtCity: "",
  /** Minimum age to publish a profile (terms §2). */
  minChefAge: 18,
  updated: "15.12.2026",
  draft: true,
};

export function fill(value: string, label: string) {
  return value.trim() || `[להשלמה: ${label}]`;
}
