-- Phase 5 fix – count people, not events.
-- 1. Events are recorded only through record_event(), which skips the chef themself and admins, and ignores a
--    repeat of the same event by the same person (signed-in user, or browser id) for the same chef within 24 hours.
-- 2. The direct insert policies are removed, so nobody can inflate numbers by writing to the tables.
-- 3. chef_stats() counts distinct people per period.

drop policy if exists "clicks: anyone records" on public.contact_clicks;
drop policy if exists "events: anyone records" on public.engagement_events;

create index if not exists contact_clicks_dedupe_idx on public.contact_clicks (chef_id, channel, session_id, created_at desc);
create index if not exists engagement_events_dedupe_idx on public.engagement_events (chef_id, type, session_id, created_at desc);

create or replace function public.record_event(p_chef_id uuid, p_event text, p_session text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid     uuid := (select auth.uid());
  v_owner   uuid;
  v_status  public.listing_status;
  v_session text := nullif(left(trim(p_session), 64), '');
begin
  select owner_id, status into v_owner, v_status from public.chefs where id = p_chef_id;
  if not found or v_status <> 'approved' then return; end if;
  if v_uid is not null and (v_uid = v_owner or public.is_admin()) then return; end if;  -- the chef / admin
  if v_uid is null and v_session is null then return; end if;                           -- no way to tell people apart

  if p_event in ('whatsapp', 'phone', 'instagram') then
    if exists (select 1 from public.contact_clicks c
                where c.chef_id = p_chef_id and c.channel = p_event::public.contact_channel
                  and c.created_at > now() - interval '24 hours'
                  and ((v_uid is not null and c.customer_id = v_uid) or (v_session is not null and c.session_id = v_session))) then
      return;
    end if;
    insert into public.contact_clicks (chef_id, channel, customer_id, session_id)
    values (p_chef_id, p_event::public.contact_channel, v_uid, v_session);

  elsif p_event in ('card_view', 'profile_view', 'share', 'save') then
    if exists (select 1 from public.engagement_events e
                where e.chef_id = p_chef_id and e.type = p_event::public.engagement_type
                  and e.created_at > now() - interval '24 hours'
                  and ((v_uid is not null and e.customer_id = v_uid) or (v_session is not null and e.session_id = v_session))) then
      return;
    end if;
    insert into public.engagement_events (chef_id, type, customer_id, session_id)
    values (p_chef_id, p_event::public.engagement_type, v_uid, v_session);
  end if;
end $$;

revoke execute on function public.record_event(uuid, text, text) from public;
grant  execute on function public.record_event(uuid, text, text) to anon, authenticated;

-- Distinct people per period: a signed-in customer by account, a guest by browser id.
create or replace function public.chef_stats(p_chef_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_joined timestamptz;
  v_result jsonb;
begin
  select coalesce(approved_at, created_at) into v_joined
    from public.chefs
   where id = p_chef_id and (owner_id = (select auth.uid()) or public.is_admin());
  if not found then raise exception 'not your profile'; end if;

  select jsonb_object_agg(p.period, jsonb_build_object(
           'since',         p.since,
           'card_views',    (select count(distinct coalesce(e.customer_id::text, e.session_id, e.id::text)) from public.engagement_events e where e.chef_id = p_chef_id and e.type = 'card_view'    and e.created_at >= p.since),
           'profile_views', (select count(distinct coalesce(e.customer_id::text, e.session_id, e.id::text)) from public.engagement_events e where e.chef_id = p_chef_id and e.type = 'profile_view' and e.created_at >= p.since),
           'saves',         (select count(distinct coalesce(e.customer_id::text, e.session_id, e.id::text)) from public.engagement_events e where e.chef_id = p_chef_id and e.type = 'save'         and e.created_at >= p.since),
           'shares',        (select count(distinct coalesce(e.customer_id::text, e.session_id, e.id::text)) from public.engagement_events e where e.chef_id = p_chef_id and e.type = 'share'        and e.created_at >= p.since),
           'whatsapp',      (select count(distinct coalesce(k.customer_id::text, k.session_id, k.id::text)) from public.contact_clicks k where k.chef_id = p_chef_id and k.channel = 'whatsapp'  and k.created_at >= p.since),
           'phone',         (select count(distinct coalesce(k.customer_id::text, k.session_id, k.id::text)) from public.contact_clicks k where k.chef_id = p_chef_id and k.channel = 'phone'     and k.created_at >= p.since),
           'instagram',     (select count(distinct coalesce(k.customer_id::text, k.session_id, k.id::text)) from public.contact_clicks k where k.chef_id = p_chef_id and k.channel = 'instagram' and k.created_at >= p.since),
           'contacts',      (select count(distinct coalesce(k.customer_id::text, k.session_id, k.id::text)) from public.contact_clicks k where k.chef_id = p_chef_id and k.created_at >= p.since)
         ))
    into v_result
    from (values ('week',  now() - interval '7 days'),
                 ('month', now() - interval '30 days'),
                 ('all',   v_joined)) as p(period, since);

  return v_result || jsonb_build_object('joined', v_joined);
end $$;
