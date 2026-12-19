create table public.general_messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  thread_id uuid not null,
  role text not null check (role in ('user','assistant')),
  content text not null check (length(content) between 1 and 100000),
  created_at timestamptz not null default clock_timestamp()
);
alter table public.general_messages enable row level security;
create policy own_messages on public.general_messages for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
revoke all on public.general_messages from public, anon, authenticated;
grant select, delete, insert (thread_id, role, content) on public.general_messages to authenticated;
create index general_history on public.general_messages(owner_id, thread_id, created_at desc, id desc);
create view public.chat_threads with (security_invoker = true) as
  select distinct on (thread_id) thread_id, left(content, 80) as title,
    max(created_at) over (partition by thread_id) as updated_at
  from public.general_messages where owner_id = auth.uid()
  order by thread_id, created_at, id;
revoke all on public.chat_threads from public, anon;
grant select on public.chat_threads to authenticated;

create table public.generation_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  owner_id uuid not null references auth.users on delete cascade,
  prompt text not null check (length(prompt) between 1 and 50000),
  status text not null default 'running' check (status in ('running','failed','cancelled','completed')),
  stage integer not null default 0 check (stage between 0 and 6),
  attempt uuid not null default gen_random_uuid(),
  attempts integer not null default 1,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.generation_jobs enable row level security;
create policy read_my_jobs on public.generation_jobs for select to authenticated using (owner_id = auth.uid());
revoke all on public.generation_jobs from public, anon, authenticated;
grant select (id,project_id,owner_id,status,stage,attempts,error,created_at,updated_at) on public.generation_jobs to authenticated;
grant all on public.generation_jobs to service_role;
create unique index one_active_generation on public.generation_jobs(project_id) where status = 'running';
create index project_generation_history on public.generation_jobs(project_id, created_at desc);

-- Lock the attempt before publishing the artifact. A cancelled or superseded worker cannot write.
create function public.publish_generation_stage(job_id uuid, token uuid, position_index integer, artifact jsonb)
returns boolean language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  job public.generation_jobs;
  affected integer;
  fields text[] := array['architecture','database_schema','api_spec','security_report','documentation','deployment_plan'];
begin
  select * into job from public.generation_jobs where id = job_id and status = 'running'
    and attempt = token and stage = position_index for update;
  if not found then return false; end if;
  if artifact is null or artifact = 'null'::jsonb then raise exception 'Missing result'; end if;
  execute format('update public.projects set %I = $1 where id = $2 and owner_id = $3', fields[position_index+1])
    using artifact, job.project_id, job.owner_id;
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'Project unavailable'; end if;
  update public.generation_jobs set stage = stage + 1, updated_at = now(),
    status = case when stage = 5 then 'completed' else 'running' end where id = job_id;
  return true;
end;
$$;
revoke execute on function public.publish_generation_stage(uuid,uuid,integer,jsonb) from public, anon, authenticated;
grant execute on function public.publish_generation_stage(uuid,uuid,integer,jsonb) to service_role;

create table public.chat_usage (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  model text not null, tokens integer not null, duration_ms integer not null
);
alter table public.chat_usage enable row level security;
revoke all on public.chat_usage from public, anon, authenticated;
grant insert on public.chat_usage to service_role;
grant select on public.chat_usage to authenticated;
create policy read_chat_usage on public.chat_usage for select to authenticated using (owner_id = auth.uid() or public.is_admin());
create index chat_usage_owner_time on public.chat_usage(owner_id, created_at desc);
