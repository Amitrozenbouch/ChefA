import { createClient } from "@/lib/supabase/server";

/**
 * POST /api/track – records one event for an approved chef:
 * card_view / profile_view / share → engagement_events; whatsapp / phone / instagram → contact_clicks.
 * The chef's own views and clicks are not counted. Always answers 204, so tracking never breaks the page.
 */
const ENGAGEMENT = ["card_view", "profile_view", "share"];
const CONTACT = ["whatsapp", "phone", "instagram"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  let body: { chefId?: unknown; event?: unknown; sessionId?: unknown };
  try {
    body = JSON.parse(await request.text());
  } catch {
    return done;
  }

  const chefId = typeof body.chefId === "string" && UUID.test(body.chefId) ? body.chefId : null;
  const event = typeof body.event === "string" ? body.event : "";
  const sessionId = typeof body.sessionId === "string" ? body.sessionId.slice(0, 64) : null;
  if (!chefId || (!ENGAGEMENT.includes(event) && !CONTACT.includes(event))) return done;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data: chef } = await supabase
      .from("chefs")
      .select("owner_id, status")
      .eq("id", chefId)
      .maybeSingle<{ owner_id: string | null; status: string }>();
    if (!chef || chef.status !== "approved" || (user && chef.owner_id === user.id)) return done;

    const row = { chef_id: chefId, customer_id: user?.id ?? null, session_id: sessionId || null };
    if (CONTACT.includes(event)) await supabase.from("contact_clicks").insert({ ...row, channel: event });
    else await supabase.from("engagement_events").insert({ ...row, type: event });
  } catch {
    // tracking is best effort
  }
  return done;
}
