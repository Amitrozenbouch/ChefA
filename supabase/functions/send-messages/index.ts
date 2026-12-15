// send-messages – sends queued system messages (public.messages), called every 5 minutes by pg_cron.
//
// MESSAGING_MODE (Edge Function secret):
//   dry_run (default) – renders each message and marks it "simulated"; nothing leaves the server.
//   twilio            – sends SMS / WhatsApp through Twilio. Needs TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN,
//                       TWILIO_SMS_FROM and (for WhatsApp) TWILIO_WHATSAPP_FROM.
// SITE_URL (optional) – base for links in the texts. Default https://chef-a.vercel.app
//
// Only pg_cron can call it: the x-cron-secret header is checked against the secret in Vault.
import { createClient } from "npm:@supabase/supabase-js@2";

type Message = {
  id: string;
  recipient_id: string | null;
  channel: "sms" | "whatsapp" | "email";
  template: string;
  payload: Record<string, string>;
  to_phone: string | null;
  attempts: number;
};

const SITE = (Deno.env.get("SITE_URL") ?? "https://chef-a.vercel.app").replace(/\/$/, "");
const MODE = Deno.env.get("MESSAGING_MODE") ?? "dry_run";
const MAX_ATTEMPTS = 3;

/** The texts. Keep them short: one SMS segment in Hebrew is 70 characters, longer texts are split. */
function render(m: Message): string | null {
  const name = m.payload.name ?? "";
  switch (m.template) {
    case "chef_approved":
      return `היי ${name}, הפרופיל שלך ב-Chefa אושר ועלה לאוויר: ${SITE}/chef/${m.payload.slug}`;
    case "chef_changes_requested":
      return `היי ${name}, הצוות של Chefa ביקש כמה תיקונים בפרופיל שלך. הפרטים כאן: ${SITE}/join`;
    case "chef_edit_approved":
      return `היי ${name}, השינויים בפרופיל שלך ב-Chefa אושרו ועלו לאוויר.`;
    case "chef_edit_changes_requested":
      return `היי ${name}, הצוות של Chefa ביקש תיקונים בשינויים ששלחת: ${SITE}/join?edit=1`;
    case "meal_closed":
      return `היי ${name}, ב-${m.payload.date} פנו אליך ${m.payload.count} לקוחות דרך Chefa. נסגרה ארוחה? לחצו כאן לענות: ${SITE}/answer/${m.id}`;
    default:
      return null;
  }
}

/** 0501234567 → +972501234567 */
function e164(local: string) {
  const digits = local.replace(/\D/g, "");
  return digits.startsWith("0") ? `+972${digits.slice(1)}` : `+${digits}`;
}

async function sendTwilio(m: Message, to: string, body: string): Promise<string> {
  const sid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const token = Deno.env.get("TWILIO_AUTH_TOKEN");
  const whatsapp = m.channel === "whatsapp" && Deno.env.get("TWILIO_WHATSAPP_FROM");
  const from = whatsapp ? `whatsapp:${Deno.env.get("TWILIO_WHATSAPP_FROM")}` : Deno.env.get("TWILIO_SMS_FROM");
  if (!sid || !token || !from) throw new Error("twilio not configured");

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${sid}:${token}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ To: whatsapp ? `whatsapp:${to}` : to, From: from, Body: body }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`twilio ${res.status}: ${json.message ?? "error"}`);
  return json.sid as string;
}

Deno.serve(async (req) => {
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data: allowed } = await supabase.rpc("check_cron_secret", { p_secret: req.headers.get("x-cron-secret") ?? "" });
  if (allowed !== true) return new Response("forbidden", { status: 403 });

  const { data: queued, error } = await supabase
    .from("messages")
    .select("id, recipient_id, channel, template, payload, to_phone, attempts")
    .eq("status", "queued")
    .lte("send_after", new Date().toISOString())
    .order("created_at")
    .limit(50);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const results: Record<string, number> = {};
  const count = (k: string) => (results[k] = (results[k] ?? 0) + 1);

  for (const m of (queued ?? []) as Message[]) {
    const body = render(m);
    const update = (fields: Record<string, unknown>) => supabase.from("messages").update(fields).eq("id", m.id);

    if (!body) {
      await update({ status: "failed", error: `unknown template ${m.template}` });
      count("failed");
      continue;
    }
    const { data: profile } = m.recipient_id
      ? await supabase.from("profiles").select("messaging_consent_at").eq("id", m.recipient_id).maybeSingle()
      : { data: null };
    if (!profile?.messaging_consent_at) {
      await update({ status: "skipped", body, error: "no consent" });
      count("skipped");
      continue;
    }
    if (!m.to_phone) {
      await update({ status: "skipped", body, error: "no phone" });
      count("skipped");
      continue;
    }

    if (MODE !== "twilio") {
      await update({ status: "simulated", body, sent_at: new Date().toISOString() });
      count("simulated");
      continue;
    }

    try {
      const providerId = await sendTwilio(m, e164(m.to_phone), body);
      await update({ status: "sent", body, provider_id: providerId, sent_at: new Date().toISOString(), error: null });
      count("sent");
    } catch (e) {
      const attempts = m.attempts + 1;
      await update({
        attempts,
        body,
        error: String(e).slice(0, 500),
        status: attempts >= MAX_ATTEMPTS ? "failed" : "queued",
        send_after: new Date(Date.now() + attempts * 10 * 60 * 1000).toISOString(),
      });
      count(attempts >= MAX_ATTEMPTS ? "failed" : "retry");
    }
  }

  return Response.json({ mode: MODE, processed: queued?.length ?? 0, results });
});
