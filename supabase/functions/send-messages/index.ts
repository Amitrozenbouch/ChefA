// send-messages – sends queued system messages (public.messages), called every 5 minutes by pg_cron
// (and right away when an admin asks for a test message).
//
// Settings (Edge Function secrets, shared by all functions of the project). Nothing here is in git.
//   MESSAGING_MODE           dry_run (default) – renders each message and marks it "simulated"; nothing is sent.
//                            live              – sends through the providers below.
//   WHATSAPP_PROVIDER        meta              – WhatsApp Cloud API, directly with Meta. Unset = no WhatsApp.
//     WHATSAPP_TOKEN           permanent System User token (secret)
//     WHATSAPP_PHONE_NUMBER_ID the id of the sending number, from the app's API Setup page
//     WHATSAPP_API_VERSION     optional, default v25.0
//     WHATSAPP_LANGUAGE        optional, the language code of the approved templates, default "he"
//   SMS_PROVIDER             twilio            – SMS through Twilio. Unset = no SMS.
//     TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN (secret), TWILIO_SMS_FROM (a number or an approved sender name)
//   SITE_URL                 optional, base for links, default https://chef-a.vercel.app
//
// Routing: a message goes by WhatsApp when it can, otherwise by SMS. If WhatsApp refuses it (the number is not on
// WhatsApp, a template is missing…) it is moved to SMS when SMS is set up. Delivery reports from Meta arrive in the
// whatsapp-webhook function.
//
// Only the database can call this: the x-cron-secret header is checked against the secret in Vault.
import { createClient } from "npm:@supabase/supabase-js@2";

type Channel = "sms" | "whatsapp" | "email";
type Message = {
  id: string;
  recipient_id: string | null;
  channel: Channel;
  template: string;
  payload: Record<string, string>;
  to_phone: string | null;
  attempts: number;
  error: string | null;
};

const env = (k: string) => Deno.env.get(k)?.trim() || undefined;
const SITE = (env("SITE_URL") ?? "https://chef-a.vercel.app").replace(/\/$/, "");
const LIVE = env("MESSAGING_MODE") === "live" || env("MESSAGING_MODE") === "twilio"; // "twilio" = the old name
const WHATSAPP = env("WHATSAPP_PROVIDER") === "meta" && !!env("WHATSAPP_TOKEN") && !!env("WHATSAPP_PHONE_NUMBER_ID");
const SMS = env("SMS_PROVIDER") === "twilio" && !!env("TWILIO_ACCOUNT_SID") && !!env("TWILIO_AUTH_TOKEN") && !!env("TWILIO_SMS_FROM");
const MAX_ATTEMPTS = 3;

// ─────────────────────────────────────────────────────────────
// The texts. Each one is a WhatsApp template approved by Meta (same name, same order of {{n}}),
// and the same words are used for SMS. Meta does not approve a template that starts or ends with a variable,
// so each one ends with a signature.
// ─────────────────────────────────────────────────────────────
type Template = { params: (m: Message) => string[]; text: (p: string[]) => string; meta?: { name: string; language: string } };

const TEMPLATES: Record<string, Template> = {
  chef_approved: {
    params: (m) => [m.payload.name ?? "", `${SITE}/chef/${m.payload.slug}`],
    text: ([name, link]) => `היי ${name}, הפרופיל שלך ב-Chefa אושר ועלה לאוויר: ${link} – צוות Chefa`,
  },
  chef_changes_requested: {
    params: (m) => [m.payload.name ?? "", `${SITE}/join`],
    text: ([name, link]) => `היי ${name}, ביקשנו כמה תיקונים בפרופיל שלך ב-Chefa. הפרטים כאן: ${link} – צוות Chefa`,
  },
  chef_edit_approved: {
    params: (m) => [m.payload.name ?? "", `${SITE}/chef/${m.payload.slug}`],
    text: ([name, link]) => `היי ${name}, העדכון לפרופיל שלך ב-Chefa אושר ועלה לאוויר: ${link} – צוות Chefa`,
  },
  chef_edit_changes_requested: {
    params: (m) => [m.payload.name ?? "", `${SITE}/join?edit=1`],
    text: ([name, link]) => `היי ${name}, ביקשנו כמה תיקונים בעדכון לפרופיל שלך ב-Chefa. הפרטים כאן: ${link} – צוות Chefa`,
  },
  meal_closed: {
    params: (m) => [m.payload.name ?? "", m.payload.date ?? "", String(m.payload.count ?? ""), `${SITE}/answer/${m.id}`],
    text: ([name, date, count, link]) =>
      `היי ${name}, ב-${date} פנו אליך ${count} לקוחות דרך Chefa. נסגרה ארוחה? לחצו כאן לענות: ${link} – תודה, צוות Chefa`,
  },
  // Admin's connection test. On WhatsApp it uses Meta's ready-made "hello_world" template, which needs no approval.
  test: {
    params: () => [],
    text: () => "הודעת בדיקה מ-Chefa: אם קיבלת אותה, החיבור עובד.",
    meta: { name: "hello_world", language: "en_US" },
  },
};

// ─────────────────────────────────────────────────────────────
// Providers
// ─────────────────────────────────────────────────────────────
class SendError extends Error {
  constructor(message: string, readonly retry: boolean) {
    super(message);
  }
}

/** 050-123-4567 → 972501234567 */
function intl(local: string) {
  const digits = local.replace(/\D/g, "");
  return digits.startsWith("0") ? `972${digits.slice(1)}` : digits;
}

async function sendWhatsApp(t: Template, template: string, params: string[], phone: string): Promise<string> {
  const version = env("WHATSAPP_API_VERSION") ?? "v25.0";
  const res = await fetch(`https://graph.facebook.com/${version}/${env("WHATSAPP_PHONE_NUMBER_ID")}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env("WHATSAPP_TOKEN")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: intl(phone),
      type: "template",
      template: {
        name: t.meta?.name ?? template,
        language: { code: t.meta?.language ?? env("WHATSAPP_LANGUAGE") ?? "he" },
        components: params.length
          ? [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }]
          : undefined,
      },
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = json.error ?? {};
    throw new SendError(`whatsapp ${res.status} ${e.code ?? ""}: ${e.error_data?.details ?? e.message ?? "error"}`, res.status === 429 || res.status >= 500);
  }
  return json.messages?.[0]?.id ?? "";
}

async function sendSms(body: string, phone: string): Promise<string> {
  const sid = env("TWILIO_ACCOUNT_SID")!;
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${sid}:${env("TWILIO_AUTH_TOKEN")}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ To: `+${intl(phone)}`, From: env("TWILIO_SMS_FROM")!, Body: body }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new SendError(`sms ${res.status}: ${json.message ?? "error"}`, res.status === 429 || res.status >= 500);
  return json.sid ?? "";
}

/** WhatsApp when possible. An SMS message tries WhatsApp only if it was never moved off WhatsApp. */
function route(m: Message): "whatsapp" | "sms" | null {
  const movedFromWhatsApp = m.error?.startsWith("whatsapp") ?? false;
  if (m.channel === "whatsapp") return WHATSAPP ? "whatsapp" : SMS ? "sms" : null;
  if (SMS) return "sms";
  return WHATSAPP && !movedFromWhatsApp ? "whatsapp" : null;
}

// ─────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  const supabase = createClient(env("SUPABASE_URL")!, env("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const { data: allowed } = await supabase.rpc("check_cron_secret", { p_secret: req.headers.get("x-cron-secret") ?? "" });
  if (allowed !== true) return new Response("forbidden", { status: 403 });

  const { data: queued, error } = await supabase
    .from("messages")
    .select("id, recipient_id, channel, template, payload, to_phone, attempts, error")
    .eq("status", "queued")
    .lte("send_after", new Date().toISOString())
    .order("created_at")
    .limit(50);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const results: Record<string, number> = {};
  const count = (k: string) => (results[k] = (results[k] ?? 0) + 1);
  const now = () => new Date().toISOString();

  for (const m of (queued ?? []) as Message[]) {
    const update = (fields: Record<string, unknown>) => supabase.from("messages").update(fields).eq("id", m.id);
    const t = TEMPLATES[m.template];
    if (!t) {
      await update({ status: "failed", error: `unknown template ${m.template}` });
      count("failed");
      continue;
    }
    const params = t.params(m);
    const body = t.text(params);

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

    const via = route(m);
    if (!LIVE || !via) {
      // Dry run, or no provider for this message yet: record what would have been sent.
      await update({ status: "simulated", body, provider: LIVE ? "none" : "dry_run", sent_at: now() });
      count("simulated");
      continue;
    }

    try {
      const providerId = via === "whatsapp" ? await sendWhatsApp(t, m.template, params, m.to_phone) : await sendSms(body, m.to_phone);
      await update({ status: "sent", channel: via, body, provider: via === "whatsapp" ? "meta" : "twilio", provider_id: providerId, sent_at: now() });
      count(`sent_${via}`);
    } catch (e) {
      const err = String(e instanceof Error ? e.message : e).slice(0, 500);
      const attempts = m.attempts + 1;
      const giveUp = !(e instanceof SendError && e.retry) || attempts >= MAX_ATTEMPTS;

      if (via === "whatsapp" && giveUp && SMS) {
        // WhatsApp won't take it – send the same words by SMS on the next round.
        await update({ channel: "sms", body, error: err, attempts: 0, send_after: now() });
        count("moved_to_sms");
      } else if (giveUp) {
        await update({ status: "failed", channel: via, body, error: err, attempts });
        count("failed");
      } else {
        await update({ attempts, body, error: err, send_after: new Date(Date.now() + attempts * 10 * 60 * 1000).toISOString() });
        count("retry");
      }
    }
  }

  return Response.json({
    mode: LIVE ? "live" : "dry_run",
    whatsapp: WHATSAPP ? "meta" : "off",
    sms: SMS ? "twilio" : "off",
    processed: queued?.length ?? 0,
    results,
  });
});
