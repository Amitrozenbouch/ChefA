-- Phase 9 – calendar: chef events, sync settings (iCal links to and from Google Calendar), public free/busy days.

-- ─────────────────────────────────────────────────────────────
-- Events. Owner only: titles, places, guests and notes are private.
-- source = 'chefa' (made here, editable) or 'google' (imported, replaced on every import, read-only).
-- ─────────────────────────────────────────────────────────────
create table public.chef_events (
  id           uuid primary key default gen_random_uuid(),
  chef_id      uuid not null references public.chefs (id) on delete cascade,
  source       text not null default 'chefa' check (source in ('chefa', 'google')),
  external_uid text,
  title        text not null check (char_length(title) between 1 and 120),
  starts_at    timestamptz not null,
  ends_at      timestamptz not null,
  all_day      boolean not null default false,
  location     text check (char_length(location) <= 200),
  guests       int check (guests between 1 and 5000),
  notes        text check (char_length(notes) <= 2000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (ends_at > starts_at),
  check (ends_at - starts_at <= interval '31 days')
);
create index chef_events_chef_time_idx on public.chef_events (chef_id, starts_at);
alter table public.chef_events enable row level security;

create policy "events: owner reads" on public.chef_events for select to authenticated
  using (exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));
create policy "events: owner adds" on public.chef_events for insert to authenticated
  with check (source = 'chefa' and external_uid is null
              and exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));
create policy "events: owner edits own" on public.chef_events for update to authenticated
  using (source = 'chefa' and exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())))
  with check (source = 'chefa' and external_uid is null);
create policy "events: owner deletes own" on public.chef_events for delete to authenticated
  using (source = 'chefa' and exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger chef_events_touch before update on public.chef_events
  for each row execute function public.touch_updated_at();

-- ─────────────────────────────────────────────────────────────
-- Sync settings. No direct access: only through the functions below.
--   feed_token – secret part of the chef's export link (Chefa → Google)
--   import_url – the chef's Google "secret address in iCal format" (Google → Chefa)
-- ─────────────────────────────────────────────────────────────
create table public.chef_calendar_settings (
  chef_id           uuid primary key references public.chefs (id) on delete cascade,
  feed_token        text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  import_url        text check (import_url is null or (import_url ~ '^https://[^/\s]+/' and char_length(import_url) <= 1000)),
  last_import_at    timestamptz,
  last_import_error text,
  imported_count    int
);
alter table public.chef_calendar_settings enable row level security;
revoke all on public.chef_calendar_settings from anon, authenticated;

/** The signed-in chef's settings, created on first use. */
create or replace function public.my_calendar_settings()
returns table (feed_token text, import_url text, last_import_at timestamptz, last_import_error text, imported_count int)
language plpgsql security definer set search_path = '' as $$
declare v_chef uuid := (select id from public.chefs where owner_id = (select auth.uid()) limit 1);
begin
  if v_chef is null then
    raise exception 'no chef';
  end if;
  insert into public.chef_calendar_settings (chef_id) values (v_chef) on conflict (chef_id) do nothing;
  return query select s.feed_token, s.import_url, s.last_import_at, s.last_import_error, s.imported_count
               from public.chef_calendar_settings s where s.chef_id = v_chef;
end $$;

/** A new export link; the old one stops working. */
create or replace function public.reset_calendar_feed_token()
returns void language plpgsql security definer set search_path = '' as $$
declare v_chef uuid := (select id from public.chefs where owner_id = (select auth.uid()) limit 1);
begin
  if v_chef is null then raise exception 'no chef'; end if;
  insert into public.chef_calendar_settings (chef_id) values (v_chef)
  on conflict (chef_id) do update set feed_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
end $$;

-- Wake the importer for one chef (or all, with null) instead of waiting for the hourly round.
create or replace function public.kick_calendar_import(p_chef_id uuid)
returns void language sql security definer set search_path = '' as $$
  select net.http_post(
    url     := 'https://skbcuoazqarovjiprxxs.supabase.co/functions/v1/import-calendars',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'messages_cron_secret')),
    body    := jsonb_build_object('chef_id', p_chef_id),
    timeout_milliseconds := 30000);
$$;
revoke execute on function public.kick_calendar_import(uuid) from public, anon, authenticated;

/** Save (or clear, with null/empty) the Google link and import right away. webcal:// is accepted as https://. */
create or replace function public.set_calendar_import_url(p_url text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_chef uuid := (select id from public.chefs where owner_id = (select auth.uid()) limit 1);
  v_url  text := nullif(trim(regexp_replace(coalesce(p_url, ''), '^webcal://', 'https://', 'i')), '');
begin
  if v_chef is null then raise exception 'no chef'; end if;
  if v_url is not null and (v_url !~ '^https://[^/\s]+/' or char_length(v_url) > 1000) then
    raise exception 'bad url';
  end if;
  insert into public.chef_calendar_settings (chef_id, import_url) values (v_chef, v_url)
  on conflict (chef_id) do update set import_url = excluded.import_url, last_import_error = null;
  if v_url is null then
    delete from public.chef_events where chef_id = v_chef and source = 'google';
    update public.chef_calendar_settings set last_import_at = null, imported_count = null where chef_id = v_chef;
  else
    perform public.kick_calendar_import(v_chef);
  end if;
end $$;

revoke execute on function public.my_calendar_settings(), public.reset_calendar_feed_token(), public.set_calendar_import_url(text) from public, anon;
grant  execute on function public.my_calendar_settings(), public.reset_calendar_feed_token(), public.set_calendar_import_url(text) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- Export feed: everything a calendar app needs, for whoever holds the secret token.
-- Only events made in Chefa (imported ones already sit in Google) + days marked busy by hand.
-- ─────────────────────────────────────────────────────────────
create or replace function public.calendar_feed(p_token text)
returns table (uid text, title text, starts_at timestamptz, ends_at timestamptz, all_day boolean,
               location text, notes text, updated_at timestamptz, chef_name text)
language sql stable security definer set search_path = '' as $$
  with s as (
    select st.chef_id, c.display_name
    from public.chef_calendar_settings st join public.chefs c on c.id = st.chef_id
    where st.feed_token = p_token and length(p_token) >= 32
  )
  select e.id::text || '@chefa', e.title, e.starts_at, e.ends_at, e.all_day, e.location, e.notes, e.updated_at, s.display_name
  from s join public.chef_events e on e.chef_id = s.chef_id
  where e.source = 'chefa' and e.ends_at > now() - interval '60 days' and e.starts_at < now() + interval '400 days'
  union all
  select 'busy-' || a.day::text || '@chefa', 'תפוס', (a.day::timestamp at time zone 'Asia/Jerusalem'),
         ((a.day + 1)::timestamp at time zone 'Asia/Jerusalem'), true, null, null, now(), s.display_name
  from s join public.chef_availability a on a.chef_id = s.chef_id
  where a.status = 'busy' and a.day >= current_date - 60 and a.day < current_date + 400
  union all  -- a row with the name even when there are no events, so the calendar still gets its title
  select null, null, null, null, null, null, null, null, s.display_name from s;
$$;
revoke execute on function public.calendar_feed(text) from public;
grant  execute on function public.calendar_feed(text) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- Public free/busy per day (Israel time), for an approved chef or the owner. No event details leave the DB.
--   busy      – marked busy by hand, or has an event
--   available – marked available by hand, or a usual working weekday with no event
--   off       – anything else
-- ─────────────────────────────────────────────────────────────
create or replace function public.chef_calendar_days(p_chef_id uuid, p_from date, p_days int)
returns table (day date, status text)
language sql stable security definer set search_path = '' as $$
  with c as (
    select id, usual_days from public.chefs
    where id = p_chef_id and (status = 'approved' or owner_id = (select auth.uid()))
  ),
  d as (
    select gs::date as day, c.usual_days from c, generate_series(p_from, p_from + least(greatest(p_days, 1), 120) - 1, interval '1 day') gs
  )
  select d.day,
         case
           when a.status = 'busy' then 'busy'
           when a.status = 'available' then 'available'
           when exists (
             select 1 from public.chef_events e
             where e.chef_id = p_chef_id
               and e.starts_at < ((d.day + 1)::timestamp at time zone 'Asia/Jerusalem')
               and e.ends_at   > (d.day::timestamp at time zone 'Asia/Jerusalem')
           ) then 'busy'
           when extract(dow from d.day)::smallint = any (d.usual_days) then 'available'
           else 'off'
         end
  from d left join public.chef_availability a on a.chef_id = p_chef_id and a.day = d.day
  order by d.day;
$$;
revoke execute on function public.chef_calendar_days(uuid, date, int) from public;
grant  execute on function public.chef_calendar_days(uuid, date, int) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- Hourly import of every Google link.
-- ─────────────────────────────────────────────────────────────
select cron.schedule('chefa-calendar-import', '17 * * * *', $cron$ select public.kick_calendar_import(null) $cron$);
