-- Phase 5 – "Your exposure" for the chef: totals per period, computed in the database.
-- Only the chef who owns the profile, or an admin, may call it.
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
           'since',        p.since,
           'card_views',   (select count(*) from public.engagement_events e where e.chef_id = p_chef_id and e.type = 'card_view'    and e.created_at >= p.since),
           'profile_views',(select count(*) from public.engagement_events e where e.chef_id = p_chef_id and e.type = 'profile_view' and e.created_at >= p.since),
           'saves',        (select count(*) from public.engagement_events e where e.chef_id = p_chef_id and e.type = 'save'         and e.created_at >= p.since),
           'shares',       (select count(*) from public.engagement_events e where e.chef_id = p_chef_id and e.type = 'share'        and e.created_at >= p.since),
           'whatsapp',     (select count(*) from public.contact_clicks k where k.chef_id = p_chef_id and k.channel = 'whatsapp'  and k.created_at >= p.since),
           'phone',        (select count(*) from public.contact_clicks k where k.chef_id = p_chef_id and k.channel = 'phone'     and k.created_at >= p.since),
           'instagram',    (select count(*) from public.contact_clicks k where k.chef_id = p_chef_id and k.channel = 'instagram' and k.created_at >= p.since)
         ))
    into v_result
    from (values ('week',  now() - interval '7 days'),
                 ('month', now() - interval '30 days'),
                 ('all',   v_joined)) as p(period, since);

  return v_result || jsonb_build_object('joined', v_joined);
end $$;

revoke execute on function public.chef_stats(uuid) from public, anon;
grant  execute on function public.chef_stats(uuid) to authenticated;
