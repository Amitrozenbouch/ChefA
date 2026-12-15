-- is_admin() is used only by policies for signed-in users; guests don't need to call it.
-- The remaining advisor warnings (authenticated may call submit_chef_for_review / admin_review_chef / is_admin)
-- are intentional: each function checks ownership or the admin role itself.
revoke execute on function public.is_admin() from public, anon;
grant  execute on function public.is_admin() to authenticated;
