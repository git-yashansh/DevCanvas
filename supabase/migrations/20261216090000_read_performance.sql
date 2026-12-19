create index if not exists projects_created_id_idx
  on public.projects (created_at desc, id desc);
create index if not exists projects_owner_created_id_idx
  on public.projects (owner_id, created_at desc, id desc);
create index if not exists chat_messages_project_created_id_idx
  on public.chat_messages (project_id, created_at desc, id desc);

-- Keep the caller's policies on projects. Only the service technologies are needed for list views.
create or replace view public.project_summaries with (security_invoker = true) as
select id, name, left(description, 300) as description, status, tags, created_at, updated_at,
  case when architecture is not null and architecture <> 'null'::jsonb then
    jsonb_build_object('services', (
      select jsonb_agg(jsonb_build_object('technology', tech))
      from jsonb_path_query(architecture, '$.services[*].technology') as t(tech)
    ))
  end as architecture,
  coalesce(database_schema <> 'null'::jsonb, false) as database_schema,
  coalesce(api_spec <> 'null'::jsonb, false) as api_spec,
  coalesce(security_report <> 'null'::jsonb, false) as security_report,
  coalesce(documentation <> 'null'::jsonb, false) as documentation,
  coalesce(deployment_plan <> 'null'::jsonb, false) as deployment_plan
from public.projects;
revoke all on public.project_summaries from public, anon, authenticated;
grant select on public.project_summaries to authenticated;

create or replace function public.dashboard_metrics(day_start timestamptz)
returns jsonb language plpgsql stable security invoker set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise insufficient_privilege;
  end if;
  return (
    select jsonb_build_object(
      'users', count(*),
      'activeUsers24h', count(*) filter (where last_seen >= now() - interval '24 hours'),
      'onlineUsers', count(*) filter (where last_seen >= now() - interval '5 minutes'),
      'projects', (select count(*) from public.projects),
      'activeNotifications', (select count(*) from public.notifications),
      'featureFlagsCount', (select count(*) from public.feature_flags where status = 'enabled'),
      'errorLogs', (select count(*) from public.system_logs where level = 'error')
    ) from public.profiles
  ) || (
    select jsonb_build_object('totalAiGenerations', count(*),
      'todayAiRequests', count(*) filter (where created_at >= day_start))
    from public.chat_messages where role = 'assistant'
  ) || (
    select jsonb_build_object('totalTickets', count(*),
      'openTickets', count(*) filter (where status = 'open'),
      'closedTickets', count(*) filter (where status = 'closed'))
    from public.support_tickets
  ) || (
    select jsonb_build_object('totalFeedback', count(*), 'avgRating', round(avg(rating), 1))
    from public.user_feedback
  );
end;
$$;
revoke execute on function public.dashboard_metrics(timestamptz) from public, anon;
grant execute on function public.dashboard_metrics(timestamptz) to authenticated;
