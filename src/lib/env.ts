/** Which copy of the site this is. "staging" = the test site (its own database, test users, never indexed). */
export const APP_ENV = process.env.NEXT_PUBLIC_APP_ENV === "staging" ? "staging" : "production";
export const IS_STAGING = APP_ENV === "staging";
