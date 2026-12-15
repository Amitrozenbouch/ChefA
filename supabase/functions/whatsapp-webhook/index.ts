// whatsapp-webhook – Meta calls this with delivery reports for the messages we sent.
// URL to give Meta (App → WhatsApp → Configuration → Webhook):
//   https://skbcuoazqarovjiprxxs.supabase.co/functions/v1/whatsapp-webhook   field to subscribe: messages
//
// Secrets (Edge Function secrets, not in git):
//   WHATSAPP_VERIFY_TOKEN – any random string; the same one is typed into Meta's "Verify token" box.
//   WHATSAPP_APP_SECRET   – App → Settings → Basic → App secret. Every report is signed with it; unsigned ones are refused.
//   SMS_PROVIDER          – when set, a message WhatsApp could not deliver is queued again as SMS.
//
// What it changes: sent → delivered; a failed delivery → back to the queue as SMS, or failed.
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k)?.trim() || undefined;

async function validSignature(raw: string, header: string | null) {
  const secret = env("WHATSAPP_APP_SECRET");
  if (!secret || !header?.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  const hex = Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
  const given = header.slice(7);
  if (given.length !== hex.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

type Status = { id: string; status: string; errors?: { code?: number; title?: string; error_data?: { details?: string } }[] };

Deno.serve(async (req) => {
  // Meta's one-time check when the webhook is saved.
  if (req.method === "GET") {
    const url = new URL(req.url);
    const ok = url.searchParams.get("hub.mode") === "subscribe" && !!env("WHATSAPP_VERIFY_TOKEN") &&
      url.searchParams.get("hub.verify_token") === env("WHATSAPP_VERIFY_TOKEN");
    return ok ? new Response(url.searchParams.get("hub.challenge") ?? "") : new Response("forbidden", { status: 403 });
  }
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });

  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get("x-hub-signature-256")))) return new Response("forbidden", { status: 403 });

  let body: { entry?: { changes?: { value?: { statuses?: Status[] } }[] }[] };
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("bad request", { status: 400 });
  }

  const supabase = createClient(env("SUPABASE_URL")!, env("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const statuses = (body.entry ?? []).flatMap((e) => e.changes ?? []).flatMap((c) => c.value?.statuses ?? []);

  for (const s of statuses) {
    if (!s.id) continue;
    if (s.status === "delivered" || s.status === "read") {
      await supabase.from("messages").update({ status: "delivered" }).eq("provider_id", s.id).eq("status", "sent");
    } else if (s.status === "failed") {
      const e = s.errors?.[0];
      const error = `whatsapp ${e?.code ?? ""}: ${e?.error_data?.details ?? e?.title ?? "not delivered"}`.slice(0, 500);
      const fields = env("SMS_PROVIDER")
        ? { status: "queued", channel: "sms", error, attempts: 0, send_after: new Date().toISOString() }
        : { status: "failed", error };
      await supabase.from("messages").update(fields).eq("provider_id", s.id).in("status", ["sent", "delivered"]);
    }
  }

  // Meta retries anything that isn't 200, so always answer 200 once the signature is good.
  return new Response("ok");
});
