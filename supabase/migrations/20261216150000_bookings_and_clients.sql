-- Phase 10: bookings and clients – a simple tool for the chef alone (owner's decision, 16.12).
-- Customers still contact chefs directly; nothing here is visible to anyone but the chef who owns the profile.
-- A booking that is confirmed or done and has a date gets an event in the chef's calendar (so the day shows busy).

-- ─────────────────────────────────────────────────────────────
-- Clients: the chef's private address book
-- ─────────────────────────────────────────────────────────────
create table public.chef_clients (
  id         uuid primary key default gen_random_uuid(),
  chef_id    uuid not null references public.chefs (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  phone      text check (char_length(phone) <= 30),
  notes      text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (chef_id, id)
);
create index chef_clients_chef_idx on public.chef_clients (chef_id, name);
alter table public.chef_clients enable row level security;

create policy "clients: owner only" on public.chef_clients for all to authenticated
  using (exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));

create trigger chef_clients_touch before update on public.chef_clients
  for each row execute function public.touch_updated_at();

-- ─────────────────────────────────────────────────────────────
-- Bookings: inquiry → quoted → confirmed → done (or cancelled)
-- price is the chef's own quote; it is never shown to anyone else.
-- ─────────────────────────────────────────────────────────────
create table public.bookings (
  id         uuid primary key default gen_random_uuid(),
  chef_id    uuid not null references public.chefs (id) on delete cascade,
  client_id  uuid,
  title      text check (char_length(title) <= 120),
  status     text not null default 'inquiry'
             check (status in ('inquiry', 'quoted', 'confirmed', 'done', 'cancelled')),
  starts_at  timestamptz,
  ends_at    timestamptz,
  all_day    boolean not null default false,
  guests     int check (guests between 1 and 5000),
  location   text check (char_length(location) <= 200),
  price      numeric(10, 2) check (price >= 0 and price < 10000000),
  notes      text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- the client must be one of this chef's clients; deleting the client keeps the booking
  foreign key (chef_id, client_id) references public.chef_clients (chef_id, id) on delete set null (client_id),
  check ((starts_at is null) = (ends_at is null)),
  check (ends_at is null or ends_at > starts_at),
  check (ends_at is null or ends_at - starts_at <= interval '31 days')
);
create index bookings_chef_idx on public.bookings (chef_id, status, starts_at);
create index bookings_client_idx on public.bookings (chef_id, client_id);
alter table public.bookings enable row level security;

create policy "bookings: owner only" on public.bookings for all to authenticated
  using (exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));

create trigger bookings_touch before update on public.bookings
  for each row execute function public.touch_updated_at();

-- ─────────────────────────────────────────────────────────────
-- Calendar link: one event per booking, kept in step by a trigger.
-- The chef edits such an event only through the booking.
-- ─────────────────────────────────────────────────────────────
alter table public.chef_events
  add column booking_id uuid unique references public.bookings (id) on delete cascade;

drop policy "events: owner adds" on public.chef_events;
drop policy "events: owner edits own" on public.chef_events;
drop policy "events: owner deletes own" on public.chef_events;
create policy "events: owner adds" on public.chef_events for insert to authenticated
  with check (source = 'chefa' and external_uid is null and booking_id is null
              and exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));
create policy "events: owner edits own" on public.chef_events for update to authenticated
  using (source = 'chefa' and booking_id is null
         and exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())))
  with check (source = 'chefa' and external_uid is null and booking_id is null);
create policy "events: owner deletes own" on public.chef_events for delete to authenticated
  using (source = 'chefa' and booking_id is null
         and exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));

create or replace function public.sync_booking_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_title text;
begin
  if new.status in ('confirmed', 'done') and new.starts_at is not null then
    select coalesce(nullif(new.title, ''), 'הזמנה' || coalesce(' – ' || cl.name, ''))
      into v_title
      from (select 1) x left join public.chef_clients cl on cl.id = new.client_id and cl.chef_id = new.chef_id;
    insert into public.chef_events (chef_id, source, title, starts_at, ends_at, all_day, location, guests, booking_id)
    values (new.chef_id, 'chefa', left(v_title, 120), new.starts_at, new.ends_at, new.all_day, new.location, new.guests, new.id)
    on conflict (booking_id) do update set
      title = excluded.title, starts_at = excluded.starts_at, ends_at = excluded.ends_at,
      all_day = excluded.all_day, location = excluded.location, guests = excluded.guests;
  else
    delete from public.chef_events where booking_id = new.id;
  end if;
  return null;
end $$;
revoke execute on function public.sync_booking_event() from public, anon, authenticated;

create trigger bookings_sync_event after insert or update on public.bookings
  for each row execute function public.sync_booking_event();

-- Renaming a client updates the calendar title of their confirmed bookings.
create or replace function public.client_renamed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.bookings set updated_at = now()
   where chef_id = new.chef_id and client_id = new.id and status in ('confirmed', 'done') and starts_at is not null;
  return null;
end $$;
revoke execute on function public.client_renamed() from public, anon, authenticated;

create trigger chef_clients_renamed after update of name on public.chef_clients
  for each row when (old.name is distinct from new.name) execute function public.client_renamed();
