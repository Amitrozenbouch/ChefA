/**
 * Browser-side tracking: card views, profile views, shares and contact clicks.
 * Events go to /api/track with sendBeacon, so they arrive even when the click opens WhatsApp or the dialer.
 */
export type TrackEvent = "card_view" | "profile_view" | "share" | "whatsapp" | "phone" | "instagram";

const SESSION_KEY = "chefa_sid";

/** An anonymous id per browser, so repeated views from one person can be told apart. No personal data. */
export function sessionId(): string {
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

/** Counts a view once per chef per browser tab session, so scrolling back and forth doesn't inflate the numbers. */
export function trackOnce(chefId: string, event: "card_view" | "profile_view") {
  const key = `chefa_seen_${event}_${chefId}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    // storage blocked: count it anyway
  }
  track(chefId, event);
}

export function track(chefId: string, event: TrackEvent) {
  const body = JSON.stringify({ chefId, event, sessionId: sessionId() });
  try {
    // text/plain keeps sendBeacon simple in every browser; the route parses the JSON itself.
    if (navigator.sendBeacon?.("/api/track", new Blob([body], { type: "text/plain" }))) return;
  } catch {
    // fall through to fetch
  }
  fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
}
