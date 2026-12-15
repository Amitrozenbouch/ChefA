-- Phase 2: a profile can be sent for review only with its basics in place:
-- a name, a way to reach the chef, a region, at least one food tag, and a main photo.
create or replace function public.submit_chef_for_review(p_chef_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_chef public.chefs;
begin
  select * into v_chef from public.chefs where id = p_chef_id and owner_id = (select auth.uid());
  if not found then raise exception 'not your profile'; end if;
  if v_chef.status not in ('draft', 'changes_requested') then raise exception 'already submitted'; end if;
  if v_chef.display_name is null or (v_chef.whatsapp is null and v_chef.phone is null)
     or v_chef.region is null or cardinality(v_chef.food_tags) = 0 then
    raise exception 'missing required fields';
  end if;
  if not exists (select 1 from public.chef_photos where chef_id = p_chef_id and kind = 'main') then
    raise exception 'missing main photo';
  end if;
  update public.chefs set status = 'pending', submitted_at = now() where id = p_chef_id;
  update public.profiles set role = 'chef' where id = (select auth.uid()) and role = 'customer';
end $$;
