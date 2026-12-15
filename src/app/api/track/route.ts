import { createClient } from "@/lib/supabase/server";

/**
 * POST /api/track – records one event for an approved chef through record_event() in the DB, which:
 * skips the chef themself and admins, and ignores the same event by the same person within 24 hours.
 * Here we also drop bots (crawlers, link previews, Vercel's deployment screenshots).
 * Always answers 204, so tracking never breaks the page.
 */
const EVENTS = ["card_view", "profile_view", "share", "whatsapp", "phone", "instagram"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|vercel|screenshot|facebookexternalhit|curl|wget|python|node-fetch|axios/i;

export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });

  const userAgent = request.headers.get("user-agent") ?? "";
  if (!userAgent || BOT.test(userAgent)) return done;

  let body: { chefId?: unknown; event?: unknown; sessionId?: unknown };
  try {
    body = JSON.parse(await request.text());
  } catch {
    return done;
  }

  const chefId = typeof body.chefId === "string" && UUID.test(body.chefId) ? body.chefId : null;
  const event = typeof body.event === "string" && EVENTS.includes(body.event) ? body.event : null;
  const sessionId = typeof body.sessionId === "string" && UUID.test(body.sessionId) ? body.sessionId : null;
  if (!chefId || !event) return done;

  try {
    const supabase = await createClient();
    await supabase.rpc("record_event", { p_chef_id: chefId, p_event: event, p_session: sessionId });
  } catch {
    // tracking is best effort
  }
  return done;
}
