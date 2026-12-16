-- Owner's decision (16.12): no "suits especially for" (occasions) and no menu flexibility (1–5). Removed everywhere.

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

update public.chefs set edit = edit - 'occasions' - 'menu_flexibility'
 where edit ? 'occasions' or edit ? 'menu_flexibility';

alter table public.chefs drop column occasions, drop column menu_flexibility;

delete from public.options where group_id = 'occasion';
alter table public.options drop constraint if exists options_group_id_check;
alter table public.options add constraint options_group_id_check
  check (group_id in ('region', 'meal', 'cuisine', 'catering_service'));
