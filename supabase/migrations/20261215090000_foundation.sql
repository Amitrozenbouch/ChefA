-- Chefa – foundation schema (phase 1)
-- Covers every table the first public version needs (PRODUCT.md §7) with RLS per §8.
-- Future "chef office" tables (bookings, clients, menus, food cost) attach to public.chefs(id).

-- ─────────────────────────────────────────────────────────────
-- Enums
-- ─────────────────────────────────────────────────────────────
create type public.user_role           as enum ('customer', 'chef', 'admin');
create type public.chef_category       as enum ('private_chef', 'catering');
create type public.listing_status      as enum ('draft', 'pending', 'approved', 'changes_requested');
create type public.kosher_level        as enum ('kosher', 'kosher_mehadrin', 'not_kosher');
create type public.collage_layout      as enum ('grid4', 'big3', 'tall3');
create type public.photo_kind          as enum ('main', 'gallery', 'menu');
create type public.contact_channel     as enum ('whatsapp', 'phone', 'instagram');
create type public.engagement_type     as enum ('card_view', 'profile_view', 'save', 'share');
create type public.review_decision     as enum ('approved', 'changes_requested');
create type public.availability_status as enum ('available', 'busy');
create type public.message_channel     as enum ('sms', 'whatsapp', 'email');
create type public.message_status      as enum ('queued', 'sent', 'delivered', 'failed', 'replied');

-- ─────────────────────────────────────────────────────────────
-- Helpers
-- ─────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ─────────────────────────────────────────────────────────────
-- Profiles (one per auth user)
-- ─────────────────────────────────────────────────────────────
create table public.profiles (
  id                   uuid primary key references auth.users (id) on delete cascade,
  role                 public.user_role not null default 'customer',
  full_name            text,
  phone                text,
  messaging_consent_at timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

-- ─────────────────────────────────────────────────────────────
-- Option lists (one table, grouped). Values are stored as ids in chefs' arrays.
-- ─────────────────────────────────────────────────────────────
create table public.options (
  group_id   text not null check (group_id in ('region', 'meal', 'cuisine', 'occasion', 'catering_service')),
  id         text not null,
  name_he    text not null,
  sort_order int  not null default 0,
  primary key (group_id, id)
);

-- ─────────────────────────────────────────────────────────────
-- Chefs (private chefs and catering companies)
-- ─────────────────────────────────────────────────────────────
create table public.chefs (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid unique references public.profiles (id) on delete cascade, -- null only for demo rows
  slug              text unique check (slug is null or slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  category          public.chef_category not null default 'private_chef',
  display_name      text check (char_length(display_name) <= 60),
  birth_date        date,          -- age is computed for display, never stored
  region            text,          -- options.region
  kosher            public.kosher_level,
  food_tags         text[] not null default '{}',   -- options.meal + options.cuisine (feed filter)
  occasions         text[] not null default '{}',   -- options.occasion
  menu_flexibility  smallint check (menu_flexibility between 1 and 5),
  bio               text check (char_length(bio) <= 2000),
  work_history      jsonb not null default '[]',    -- [{ "place": "...", "role": "..." }]
  usual_days        smallint[] not null default '{}', -- 0 = Sunday … 6 = Saturday
  whatsapp          text,
  phone             text,
  instagram         text,
  collage_layout    public.collage_layout not null default 'grid4',
  guests_min        int check (guests_min > 0),     -- catering only
  guests_max        int check (guests_max > 0),
  catering_services text[] not null default '{}',   -- options.catering_service
  status            public.listing_status not null default 'draft',
  submitted_at      timestamptz,
  approved_at       timestamptz,
  is_demo           boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (guests_min is null or guests_max is null or guests_min <= guests_max)
);
create index chefs_status_idx    on public.chefs (status, category);
create index chefs_food_tags_idx on public.chefs using gin (food_tags);
create trigger chefs_updated_at before update on public.chefs
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- Photos
-- ─────────────────────────────────────────────────────────────
create table public.chef_photos (
  id           uuid primary key default gen_random_uuid(),
  chef_id      uuid not null references public.chefs (id) on delete cascade,
  storage_path text not null unique,   -- '<owner uid>/<file>' in bucket chef-photos
  kind         public.photo_kind not null default 'gallery',
  position     int not null default 0,
  status       public.listing_status not null default 'pending',
  created_at   timestamptz not null default now()
);
create index chef_photos_chef_idx on public.chef_photos (chef_id, position);

-- ─────────────────────────────────────────────────────────────
-- Availability (busy / free days). Phase 9 replaces this with a full calendar.
-- ─────────────────────────────────────────────────────────────
create table public.chef_availability (
  chef_id uuid not null references public.chefs (id) on delete cascade,
  day     date not null,
  status  public.availability_status not null default 'busy',
  primary key (chef_id, day)
);

-- ─────────────────────────────────────────────────────────────
-- Admin reviews (history of every decision)
-- ─────────────────────────────────────────────────────────────
create table public.chef_reviews (
  id          uuid primary key default gen_random_uuid(),
  chef_id     uuid not null references public.chefs (id) on delete cascade,
  photo_id    uuid references public.chef_photos (id) on delete set null,
  reviewer_id uuid references public.profiles (id) on delete set null,
  decision    public.review_decision not null,
  notes       text,
  created_at  timestamptz not null default now()
);
create index chef_reviews_chef_idx on public.chef_reviews (chef_id, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- Tracking: contact clicks and engagement (the chef's proof that Chefa works)
-- ─────────────────────────────────────────────────────────────
create table public.contact_clicks (
  id          bigint generated always as identity primary key,
  chef_id     uuid not null references public.chefs (id) on delete cascade,
  channel     public.contact_channel not null,
  customer_id uuid references public.profiles (id) on delete set null,
  session_id  text,
  created_at  timestamptz not null default now()
);
create index contact_clicks_chef_idx on public.contact_clicks (chef_id, created_at desc);

create table public.engagement_events (
  id          bigint generated always as identity primary key,
  chef_id     uuid not null references public.chefs (id) on delete cascade,
  type        public.engagement_type not null,
  customer_id uuid references public.profiles (id) on delete set null,
  session_id  text,
  created_at  timestamptz not null default now()
);
create index engagement_events_chef_idx on public.engagement_events (chef_id, type, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- Customers: favorites and taste preferences
-- ─────────────────────────────────────────────────────────────
create table public.favorites (
  customer_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  chef_id     uuid not null references public.chefs (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (customer_id, chef_id)
);

create table public.customer_preferences (
  customer_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  food_tags   text[] not null default '{}',
  updated_at  timestamptz not null default now()
);
create trigger customer_preferences_updated_at before update on public.customer_preferences
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- System messages (SMS / WhatsApp). Written only by server code (service role).
-- ─────────────────────────────────────────────────────────────
create table public.messages (
  id               uuid primary key default gen_random_uuid(),
  recipient_id     uuid references public.profiles (id) on delete set null,
  chef_id          uuid references public.chefs (id) on delete set null,
  contact_click_id bigint references public.contact_clicks (id) on delete set null,
  channel          public.message_channel not null,
  template         text not null,
  payload          jsonb not null default '{}',
  status           public.message_status not null default 'queued',
  provider_id      text,
  sent_at          timestamptz,
  reply            text,
  replied_at       timestamptz,
  created_at       timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────────────────────────
alter table public.profiles             enable row level security;
alter table public.options              enable row level security;
alter table public.chefs                enable row level security;
alter table public.chef_photos          enable row level security;
alter table public.chef_availability    enable row level security;
alter table public.chef_reviews         enable row level security;
alter table public.contact_clicks       enable row level security;
alter table public.engagement_events    enable row level security;
alter table public.favorites            enable row level security;
alter table public.customer_preferences enable row level security;
alter table public.messages             enable row level security;

-- Column-level write limits: status, role and ownership change only through the functions below.
revoke update on public.profiles from anon, authenticated;
grant  update (full_name, phone, messaging_consent_at) on public.profiles to authenticated;

revoke update on public.chefs from anon, authenticated;
grant  update (slug, category, display_name, birth_date, region, kosher, food_tags, occasions,
               menu_flexibility, bio, work_history, usual_days, whatsapp, phone, instagram,
               collage_layout, guests_min, guests_max, catering_services)
  on public.chefs to authenticated;

revoke update on public.chef_photos from anon, authenticated;
grant  update (kind, position) on public.chef_photos to authenticated;

-- profiles
create policy "profiles: read own or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "profiles: update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- options
create policy "options: public read" on public.options for select to anon, authenticated using (true);

-- chefs
create policy "chefs: approved are public" on public.chefs for select to anon, authenticated
  using (status = 'approved');
create policy "chefs: owner or admin read" on public.chefs for select to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()));
create policy "chefs: owner creates draft" on public.chefs for insert to authenticated
  with check (owner_id = (select auth.uid()) and status = 'draft' and is_demo = false);
create policy "chefs: owner edits" on public.chefs for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "chefs: owner deletes" on public.chefs for delete to authenticated
  using (owner_id = (select auth.uid()));

-- chef_photos
create policy "photos: approved of approved chef are public" on public.chef_photos for select to anon, authenticated
  using (status = 'approved' and exists (select 1 from public.chefs c where c.id = chef_id and c.status = 'approved'));
create policy "photos: owner or admin read" on public.chef_photos for select to authenticated
  using ((select public.is_admin()) or exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));
create policy "photos: owner adds" on public.chef_photos for insert to authenticated
  with check (status = 'pending'
              and split_part(storage_path, '/', 1) = (select auth.uid())::text
              and exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));
create policy "photos: owner reorders" on public.chef_photos for update to authenticated
  using (exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));
create policy "photos: owner deletes" on public.chef_photos for delete to authenticated
  using (exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));

-- chef_availability
create policy "availability: public for approved chefs" on public.chef_availability for select to anon, authenticated
  using (exists (select 1 from public.chefs c where c.id = chef_id and c.status = 'approved'));
create policy "availability: owner manages" on public.chef_availability for all to authenticated
  using (exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));

-- chef_reviews (written only via admin_review_chef)
create policy "reviews: owner or admin read" on public.chef_reviews for select to authenticated
  using ((select public.is_admin()) or exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));

-- contact_clicks / engagement_events: anyone may record an event for an approved chef; only the chef and admin read
create policy "clicks: anyone records" on public.contact_clicks for insert to anon, authenticated
  with check ((customer_id is null or customer_id = (select auth.uid()))
              and exists (select 1 from public.chefs c where c.id = chef_id and c.status = 'approved'));
create policy "clicks: owner or admin read" on public.contact_clicks for select to authenticated
  using ((select public.is_admin()) or exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));

create policy "events: anyone records" on public.engagement_events for insert to anon, authenticated
  with check ((customer_id is null or customer_id = (select auth.uid()))
              and exists (select 1 from public.chefs c where c.id = chef_id and c.status = 'approved'));
create policy "events: owner or admin read" on public.engagement_events for select to authenticated
  using ((select public.is_admin()) or exists (select 1 from public.chefs c where c.id = chef_id and c.owner_id = (select auth.uid())));

-- favorites / preferences: the customer only
create policy "favorites: own" on public.favorites for all to authenticated
  using (customer_id = (select auth.uid())) with check (customer_id = (select auth.uid()));
create policy "preferences: own" on public.customer_preferences for all to authenticated
  using (customer_id = (select auth.uid())) with check (customer_id = (select auth.uid()));

-- messages: recipient and admin read; writes only by the service role
create policy "messages: recipient or admin read" on public.messages for select to authenticated
  using (recipient_id = (select auth.uid()) or (select public.is_admin()));

-- ─────────────────────────────────────────────────────────────
-- Workflow functions (the only way status changes)
-- ─────────────────────────────────────────────────────────────
create or replace function public.submit_chef_for_review(p_chef_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_chef public.chefs;
begin
  select * into v_chef from public.chefs where id = p_chef_id and owner_id = (select auth.uid());
  if not found then raise exception 'not your profile'; end if;
  if v_chef.status not in ('draft', 'changes_requested') then raise exception 'already submitted'; end if;
  if v_chef.display_name is null or (v_chef.whatsapp is null and v_chef.phone is null) then
    raise exception 'missing required fields';
  end if;
  update public.chefs set status = 'pending', submitted_at = now() where id = p_chef_id;
  update public.profiles set role = 'chef' where id = (select auth.uid()) and role = 'customer';
end $$;

create or replace function public.admin_review_chef(p_chef_id uuid, p_decision public.review_decision, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  insert into public.chef_reviews (chef_id, reviewer_id, decision, notes)
  values (p_chef_id, (select auth.uid()), p_decision, p_notes);
  if p_decision = 'approved' then
    update public.chefs set status = 'approved', approved_at = coalesce(approved_at, now()) where id = p_chef_id;
    update public.chef_photos set status = 'approved' where chef_id = p_chef_id and status = 'pending';
  else
    update public.chefs set status = 'changes_requested' where id = p_chef_id;
  end if;
end $$;

revoke execute on function public.submit_chef_for_review(uuid) from public, anon;
revoke execute on function public.admin_review_chef(uuid, public.review_decision, text) from public, anon;
grant  execute on function public.submit_chef_for_review(uuid) to authenticated;
grant  execute on function public.admin_review_chef(uuid, public.review_decision, text) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- Storage: chef photos. Public bucket (feed images must load fast and be cacheable);
-- each user writes only inside a folder named after their user id.
-- Browsers can't show HEIC, so the app converts to JPEG/WebP before upload.
-- ─────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chef-photos', 'chef-photos', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "chef-photos: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'chef-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "chef-photos: update own" on storage.objects for update to authenticated
  using (bucket_id = 'chef-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "chef-photos: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'chef-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
