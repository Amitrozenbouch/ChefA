-- Owner's decision (16.12): every day is a working day. A day is either busy or free – no "usual days", no "off".
--   busy – the chef marked it busy, or it has an event (made in Chefa or imported from Google)
--   free – anything else
-- The "usual days" field is removed everywhere.

create or replace function public.chef_calendar_days(p_chef_id uuid, p_from date, p_days int)
returns table (day date, status text)
language sql stable security definer set search_path = '' as $$
  with c as (
    select id from public.chefs
    where id = p_chef_id and (status = 'approved' or owner_id = (select auth.uid()))
  ),
  d as (
    select gs::date as day from c, generate_series(p_from, p_from + least(greatest(p_days, 1), 190) - 1, interval '1 day') gs
  )
  select d.day,
         case
           when exists (select 1 from public.chef_availability a
                         where a.chef_id = p_chef_id and a.day = d.day and a.status = 'busy') then 'busy'
           when exists (select 1 from public.chef_events e
                         where e.chef_id = p_chef_id
                           and e.starts_at < ((d.day + 1)::timestamp at time zone 'Asia/Jerusalem')
                           and e.ends_at   > (d.day::timestamp at time zone 'Asia/Jerusalem')) then 'busy'
           else 'available'
         end
  from d
  order by d.day;
$$;
revoke execute on function public.chef_calendar_days(uuid, date, int) from public;
grant  execute on function public.chef_calendar_days(uuid, date, int) to anon, authenticated;

-- "Marked free" no longer means anything: a day without a busy mark is free.
delete from public.chef_availability where status = 'available';

-- Applying an approved edit no longer touches usual_days.
create or replace function public.apply_chef_edit(p_chef_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  e jsonb;
  r public.chefs;
begin
  select edit into e from public.chefs where id = p_chef_id;
  if e is not null then
    r := jsonb_populate_record(null::public.chefs, e);
    update public.chefs c set
      category          = case when e ? 'category'          then coalesce(r.category, c.category) else c.category end,
      display_name      = case when e ? 'display_name'      then coalesce(r.display_name, c.display_name) else c.display_name end,
      birth_date        = case when e ? 'birth_date'        then r.birth_date else c.birth_date end,
      region            = case when e ? 'region'            then r.region else c.region end,
      kosher            = case when e ? 'kosher'            then r.kosher else c.kosher end,
      food_tags         = case when e ? 'food_tags'         then coalesce(r.food_tags, '{}') else c.food_tags end,
      occasions         = case when e ? 'occasions'         then coalesce(r.occasions, '{}') else c.occasions end,
      menu_flexibility  = case when e ? 'menu_flexibility'  then r.menu_flexibility else c.menu_flexibility end,
      bio               = case when e ? 'bio'               then r.bio else c.bio end,
      work_history      = case when e ? 'work_history'      then coalesce(r.work_history, '[]') else c.work_history end,
      whatsapp          = case when e ? 'whatsapp'          then r.whatsapp else c.whatsapp end,
      phone             = case when e ? 'phone'             then r.phone else c.phone end,
      instagram         = case when e ? 'instagram'         then r.instagram else c.instagram end,
      collage_layout    = case when e ? 'collage_layout'    then coalesce(r.collage_layout, c.collage_layout) else c.collage_layout end,
      guests_min        = case when e ? 'guests_min'        then r.guests_min else c.guests_min end,
      guests_max        = case when e ? 'guests_max'        then r.guests_max else c.guests_max end,
      catering_services = case when e ? 'catering_services' then coalesce(r.catering_services, '{}') else c.catering_services end
    where c.id = p_chef_id;
  end if;
  update public.chefs set edit = null, edit_status = null, edit_submitted_at = null where id = p_chef_id;
end $$;
revoke execute on function public.apply_chef_edit(uuid) from public, anon, authenticated;

-- Pending edits may still carry the old key; drop it so nothing refers to the column.
update public.chefs set edit = edit - 'usual_days' where edit ? 'usual_days';

alter table public.chefs drop column usual_days;
