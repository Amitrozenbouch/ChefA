-- Phase 3 – admin review.
-- 1. Changes to an approved profile wait in chefs.edit until an admin approves them; the live version stays up meanwhile.
-- 2. An admin can flag a single photo for the chef to replace.
-- 3. A guard stops chefs from changing a profile that is in review, or the live columns of an approved one, through the API.

-- ─────────────────────────────────────────────────────────────
-- Pending edit of an approved profile
-- ─────────────────────────────────────────────────────────────
alter table public.chefs
  add column edit              jsonb,                   -- the chef's new version (same keys as the editable columns)
  add column edit_status       public.listing_status,   -- null = no edit in review · 'pending' · 'changes_requested'
  add column edit_submitted_at timestamptz;

grant update (edit) on public.chefs to authenticated;

-- ─────────────────────────────────────────────────────────────
-- Guard. Requests from the app run as role "authenticated"; the workflow functions below run as their owner and pass.
-- ─────────────────────────────────────────────────────────────
create or replace function public.chefs_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if old.status = 'pending' or old.edit_status = 'pending' then
    raise exception 'profile is in review';
  end if;
  if old.status = 'approved'
     and (to_jsonb(new) - 'edit' - 'updated_at') is distinct from (to_jsonb(old) - 'edit' - 'updated_at') then
    raise exception 'approved profile: changes go through review';
  end if;
  return new;
end $$;

create trigger chefs_guard before update on public.chefs
  for each row execute function public.chefs_guard();

-- ─────────────────────────────────────────────────────────────
-- Apply an approved edit to the live columns (internal; called by admin_review_chef)
-- ─────────────────────────────────────────────────────────────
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
      usual_days        = case when e ? 'usual_days'        then coalesce(r.usual_days, '{}') else c.usual_days end,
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

-- ─────────────────────────────────────────────────────────────
-- Chef: send changes of an approved profile for review
-- ─────────────────────────────────────────────────────────────
create or replace function public.submit_chef_edit(p_chef_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_chef public.chefs;
begin
  select * into v_chef from public.chefs where id = p_chef_id and owner_id = (select auth.uid());
  if not found then raise exception 'not your profile'; end if;
  if v_chef.status <> 'approved' then raise exception 'not approved'; end if;
  if v_chef.edit_status = 'pending' then raise exception 'already submitted'; end if;
  if v_chef.edit is null
     and not exists (select 1 from public.chef_photos where chef_id = p_chef_id and status = 'pending') then
    raise exception 'nothing to review';
  end if;
  if v_chef.edit is not null and (
       coalesce(v_chef.edit ->> 'display_name', '') = ''
       or (v_chef.edit ->> 'whatsapp' is null and v_chef.edit ->> 'phone' is null)
       or v_chef.edit ->> 'region' is null
       or jsonb_array_length(coalesce(v_chef.edit -> 'food_tags', '[]')) = 0) then
    raise exception 'missing required fields';
  end if;
  if not exists (select 1 from public.chef_photos where chef_id = p_chef_id and kind = 'main') then
    raise exception 'missing main photo';
  end if;
  update public.chefs set edit_status = 'pending', edit_submitted_at = now() where id = p_chef_id;
end $$;

-- ─────────────────────────────────────────────────────────────
-- Admin: decide on a new profile or on an edit. Notes are required when asking for changes.
-- ─────────────────────────────────────────────────────────────
create or replace function public.admin_review_chef(p_chef_id uuid, p_decision public.review_decision, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_chef public.chefs;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  select * into v_chef from public.chefs where id = p_chef_id for update;
  if not found then raise exception 'not found'; end if;
  if v_chef.status <> 'pending' and v_chef.edit_status is distinct from 'pending' then
    raise exception 'nothing to review';
  end if;
  if p_decision = 'changes_requested' and nullif(trim(p_notes), '') is null then
    raise exception 'notes required';
  end if;

  insert into public.chef_reviews (chef_id, reviewer_id, decision, notes)
  values (p_chef_id, (select auth.uid()), p_decision, nullif(trim(p_notes), ''));

  if v_chef.status = 'pending' then
    if p_decision = 'approved' then
      update public.chefs set status = 'approved', approved_at = coalesce(approved_at, now()) where id = p_chef_id;
    else
      update public.chefs set status = 'changes_requested' where id = p_chef_id;
    end if;
  elsif p_decision = 'approved' then
    perform public.apply_chef_edit(p_chef_id);
  else
    update public.chefs set edit_status = 'changes_requested' where id = p_chef_id;
  end if;

  -- Photos waiting for review go live with an approval; photos the admin flagged stay hidden.
  if p_decision = 'approved' then
    update public.chef_photos set status = 'approved' where chef_id = p_chef_id and status = 'pending';
  end if;
end $$;

-- ─────────────────────────────────────────────────────────────
-- Admin: flag one photo for the chef to replace (or take the flag back)
-- ─────────────────────────────────────────────────────────────
create or replace function public.admin_set_photo_flag(p_photo_id uuid, p_flag boolean, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_chef_id uuid;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  update public.chef_photos
     set status = case when p_flag then 'changes_requested'::public.listing_status else 'pending'::public.listing_status end
   where id = p_photo_id
  returning chef_id into v_chef_id;
  if not found then raise exception 'not found'; end if;
  if p_flag then
    insert into public.chef_reviews (chef_id, photo_id, reviewer_id, decision, notes)
    values (v_chef_id, p_photo_id, (select auth.uid()), 'changes_requested', nullif(trim(p_notes), ''));
  else
    delete from public.chef_reviews
     where photo_id = p_photo_id and created_at > now() - interval '1 day' and decision = 'changes_requested';
  end if;
end $$;

revoke execute on function public.apply_chef_edit(uuid) from public, anon, authenticated;
revoke execute on function public.chefs_guard() from public, anon, authenticated;
revoke execute on function public.submit_chef_edit(uuid) from public, anon;
revoke execute on function public.admin_set_photo_flag(uuid, boolean, text) from public, anon;
grant  execute on function public.submit_chef_edit(uuid) to authenticated;
grant  execute on function public.admin_set_photo_flag(uuid, boolean, text) to authenticated;
