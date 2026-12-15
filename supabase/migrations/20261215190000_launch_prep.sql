-- Phase 8 – launch prep: terms acceptance, self-service account deletion, deleting the demo chefs.

-- When the user accepted the terms and the privacy policy (set when a chef sends the profile for review).
alter table public.profiles add column if not exists terms_accepted_at timestamptz;
grant update (terms_accepted_at) on public.profiles to authenticated;

-- A user may list the files in their own photo folder (needed to delete them with the account).
drop policy if exists "chef-photos: list own" on storage.objects;
create policy "chef-photos: list own" on storage.objects for select to authenticated
  using (bucket_id = 'chef-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Delete the signed-in user's account. The app removes the photo files first (Storage API), then calls this.
-- Deleting the auth user cascades to profiles → chefs → photos rows, availability, stats, favorites, preferences.
-- Messages sent to the user hold their phone number and texts, so they go too. Admins can't delete themselves here.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not signed in';
  end if;
  if exists (select 1 from public.profiles where id = v_uid and role = 'admin') then
    raise exception 'admin account';
  end if;
  delete from public.messages where recipient_id = v_uid;
  delete from public.chefs where owner_id = v_uid;
  delete from auth.users where id = v_uid;
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant  execute on function public.delete_my_account() to authenticated;

-- Launch day: remove the demo chefs (is_demo = true). They have no owner and no photo files.
create or replace function public.admin_delete_demo_chefs()
returns int language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  if not public.is_admin() then
    raise exception 'not allowed';
  end if;
  delete from public.chefs where is_demo;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke execute on function public.admin_delete_demo_chefs() from public, anon;
grant  execute on function public.admin_delete_demo_chefs() to authenticated;
