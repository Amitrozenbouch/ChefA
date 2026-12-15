-- Phase 7 – ready for real providers (WhatsApp via Meta, SMS via Twilio), still off until the secrets are set.

-- Who sent each message: meta / twilio, or dry_run / none while nothing is connected.
alter table public.messages add column if not exists provider text;
create index if not exists messages_provider_id_idx on public.messages (provider_id) where provider_id is not null;

-- Wake the sender now instead of waiting for the next 5-minute round.
create or replace function public.kick_message_sender()
returns void language sql security definer set search_path = '' as $$
  select net.http_post(
    url     := 'https://skbcuoazqarovjiprxxs.supabase.co/functions/v1/send-messages',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'messages_cron_secret')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 20000);
$$;
revoke execute on function public.kick_message_sender() from public, anon, authenticated;

-- Admin: send a connection test to a phone number (normally the admin's own). Same consent rule as every message:
-- it goes out only if the admin's own account agreed to receive messages.
create or replace function public.admin_send_test_message(p_phone text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
  v_id    uuid;
begin
  if not public.is_admin() then
    raise exception 'not allowed';
  end if;
  if length(regexp_replace(v_phone, '\D', '', 'g')) not between 9 and 15 then
    raise exception 'bad phone';
  end if;
  insert into public.messages (recipient_id, channel, template, payload, to_phone)
  values ((select auth.uid()), 'whatsapp', 'test', '{}'::jsonb, v_phone)
  returning id into v_id;
  perform public.kick_message_sender();
  return v_id;
end $$;
revoke execute on function public.admin_send_test_message(text) from public, anon;
grant  execute on function public.admin_send_test_message(text) to authenticated;
