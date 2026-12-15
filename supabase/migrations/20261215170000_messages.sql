-- Phase 7 – system messages (SMS / WhatsApp), provider-independent.
-- Messages are queued in public.messages by the database itself; the Edge Function `send-messages` sends them
-- (or only simulates while no provider is set) and is called every 5 minutes by pg_cron.

-- ─────────────────────────────────────────────────────────────
-- Queue columns and statuses
-- ─────────────────────────────────────────────────────────────
alter type public.message_status add value if not exists 'skipped';    -- no consent / no phone
alter type public.message_status add value if not exists 'simulated';  -- dry run: rendered, not sent

alter table public.messages
  add column if not exists to_phone   text,                          -- the number at the time of queueing
  add column if not exists body       text,                          -- the text as rendered by the sender
  add column if not exists error      text,
  add column if not exists attempts   int not null default 0,
  add column if not exists send_after timestamptz not null default now();

create index if not exists messages_queue_idx on public.messages (status, send_after);
create index if not exists messages_chef_template_idx on public.messages (chef_id, template, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- Admin decisions → a message to the chef
-- ─────────────────────────────────────────────────────────────
create or replace function public.enqueue_chef_status_message()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_template text;
begin
  v_template := case
    when old.status = 'pending' and new.status = 'approved'                                   then 'chef_approved'
    when old.status = 'pending' and new.status = 'changes_requested'                          then 'chef_changes_requested'
    when old.edit_status = 'pending' and new.edit_status is null and new.status = 'approved'  then 'chef_edit_approved'
    when old.edit_status = 'pending' and new.edit_status = 'changes_requested'                then 'chef_edit_changes_requested'
  end;
  if v_template is null or new.owner_id is null then
    return new;
  end if;
  insert into public.messages (recipient_id, chef_id, channel, template, payload, to_phone)
  values (new.owner_id, new.id,
          case when new.whatsapp is not null then 'whatsapp' else 'sms' end::public.message_channel,
          v_template,
          jsonb_build_object('name', new.display_name, 'slug', new.slug),
          coalesce(new.whatsapp, new.phone));
  return new;
end $$;

drop trigger if exists chefs_status_message on public.chefs;
create trigger chefs_status_message after update of status, edit_status on public.chefs
  for each row execute function public.enqueue_chef_status_message();

-- ─────────────────────────────────────────────────────────────
-- "Did a meal close?" – once a day, to every chef who got inquiries p_days ago (one message per chef per day)
-- ─────────────────────────────────────────────────────────────
create or replace function public.enqueue_meal_questions(p_days int default 3)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_day   date := (now() at time zone 'Asia/Jerusalem')::date - p_days;
  v_count int;
begin
  insert into public.messages (recipient_id, chef_id, channel, template, payload, to_phone)
  select c.owner_id, c.id,
         case when c.whatsapp is not null then 'whatsapp' else 'sms' end::public.message_channel,
         'meal_closed',
         jsonb_build_object('name', c.display_name, 'day', v_day, 'date', to_char(v_day, 'DD.MM'),
                            'count', count(distinct coalesce(k.customer_id::text, k.session_id, k.id::text))),
         coalesce(c.whatsapp, c.phone)
    from public.contact_clicks k
    join public.chefs c on c.id = k.chef_id
   where (k.created_at at time zone 'Asia/Jerusalem')::date = v_day
     and c.owner_id is not null and not c.is_demo and c.status = 'approved'
     and not exists (select 1 from public.messages m
                      where m.chef_id = c.id and m.template = 'meal_closed' and m.payload ->> 'day' = v_day::text)
   group by c.id;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ─────────────────────────────────────────────────────────────
-- The chef's answer, from the link in the message (the message id is the unguessable key)
-- ─────────────────────────────────────────────────────────────
create or replace function public.get_meal_question(p_message_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', payload ->> 'name', 'date', payload ->> 'date', 'count', payload ->> 'count', 'reply', reply)
    from public.messages where id = p_message_id and template = 'meal_closed';
$$;

create or replace function public.record_message_reply(p_message_id uuid, p_answer text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_answer not in ('yes', 'no') then return false; end if;
  update public.messages set reply = p_answer, replied_at = now(), status = 'replied'
   where id = p_message_id and template = 'meal_closed';
  return found;
end $$;

revoke execute on function public.enqueue_chef_status_message() from public, anon, authenticated;
revoke execute on function public.enqueue_meal_questions(int) from public, anon, authenticated;
revoke execute on function public.get_meal_question(uuid) from public;
revoke execute on function public.record_message_reply(uuid, text) from public;
grant  execute on function public.get_meal_question(uuid) to anon, authenticated;
grant  execute on function public.record_message_reply(uuid, text) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- Schedules. The sender's secret lives in Vault (name: messages_cron_secret), never in git.
-- ─────────────────────────────────────────────────────────────
-- A random secret, generated inside the database; the Edge Function verifies it with check_cron_secret().
select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'messages_cron_secret',
                           'Shared by pg_cron and the send-messages Edge Function')
 where not exists (select 1 from vault.secrets where name = 'messages_cron_secret');

create or replace function public.check_cron_secret(p_secret text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'messages_cron_secret' and decrypted_secret = p_secret);
$$;
revoke execute on function public.check_cron_secret(text) from public, anon, authenticated;
grant  execute on function public.check_cron_secret(text) to service_role;

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.schedule('chefa-send-messages', '*/5 * * * *', $cron$
  select net.http_post(
    url     := 'https://skbcuoazqarovjiprxxs.supabase.co/functions/v1/send-messages',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'messages_cron_secret')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 20000)
  where exists (select 1 from public.messages where status = 'queued' and send_after <= now());
$cron$);

-- 08:00 UTC = 10:00 in Israel in winter (11:00 in summer).
select cron.schedule('chefa-meal-questions', '0 8 * * *', $cron$ select public.enqueue_meal_questions(3); $cron$);
