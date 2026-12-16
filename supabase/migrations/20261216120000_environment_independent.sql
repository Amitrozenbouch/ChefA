-- Two environments (production "chefa" and test "chefa-staging") run the same migrations.
-- The address of each project's Edge Functions is kept in Vault (name: project_url), set once per environment
-- outside git, so no migration needs a project's address in its text.
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url', 'Base URL of this project');

create or replace function public.edge_function_url(p_name text)
returns text language sql stable security definer set search_path = '' as $$
  select (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/' || p_name;
$$;
revoke execute on function public.edge_function_url(text) from public, anon, authenticated;

create or replace function public.kick_message_sender()
returns void language sql security definer set search_path = '' as $$
  select net.http_post(
    url     := public.edge_function_url('send-messages'),
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'messages_cron_secret')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 20000);
$$;
revoke execute on function public.kick_message_sender() from public, anon, authenticated;

create or replace function public.kick_calendar_import(p_chef_id uuid)
returns void language sql security definer set search_path = '' as $$
  select net.http_post(
    url     := public.edge_function_url('import-calendars'),
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'messages_cron_secret')),
    body    := jsonb_build_object('chef_id', p_chef_id),
    timeout_milliseconds := 30000);
$$;
revoke execute on function public.kick_calendar_import(uuid) from public, anon, authenticated;

-- The 5-minute sender job, rewritten to use kick_message_sender (same job name replaces the old one).
select cron.schedule('chefa-send-messages', '*/5 * * * *', $cron$
  select public.kick_message_sender()
  where exists (select 1 from public.messages where status = 'queued' and send_after <= now());
$cron$);
