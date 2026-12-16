-- New 3-step chef signup (owner's decisions, 16.12):
--   * birth year only, instead of a full birth date. The age shown is this year minus the birth year.
--   * a chef can add meal types and cuisine types of their own, next to the fixed lists. They show on the card
--     and the profile, but the feed filter keeps using the fixed lists (food_tags) only.
--   * kosher is no longer asked or shown. The column stays, in case it comes back.

alter table public.chefs
  add column birth_year smallint,
  add column custom_meals text[] not null default '{}',
  add column custom_cuisines text[] not null default '{}';

alter table public.chefs
  add constraint chefs_birth_year_check check (birth_year is null or birth_year between 1920 and 2100),
  add constraint chefs_custom_meals_check check (cardinality(custom_meals) <= 5),
  add constraint chefs_custom_cuisines_check check (cardinality(custom_cuisines) <= 5);

update public.chefs set birth_year = extract(year from birth_date)::smallint where birth_date is not null and birth_year is null;

-- Guests read only listed columns (see 20261215130100).
grant select (birth_year, custom_meals, custom_cuisines) on public.chefs to anon;
-- Owners update only listed columns (status stays out of reach).
grant update (birth_year, custom_meals, custom_cuisines) on public.chefs to authenticated;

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
      birth_year        = case when e ? 'birth_year'        then r.birth_year else c.birth_year end,
      region            = case when e ? 'region'            then r.region else c.region end,
      kosher            = case when e ? 'kosher'            then r.kosher else c.kosher end,
      food_tags         = case when e ? 'food_tags'         then coalesce(r.food_tags, '{}') else c.food_tags end,
      custom_meals      = case when e ? 'custom_meals'      then coalesce(r.custom_meals, '{}') else c.custom_meals end,
      custom_cuisines   = case when e ? 'custom_cuisines'   then coalesce(r.custom_cuisines, '{}') else c.custom_cuisines end,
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
