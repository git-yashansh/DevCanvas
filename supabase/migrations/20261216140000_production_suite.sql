-- Checkpoints are immutable. Concurrent editors cannot replace the same revision.
create table public.project_snapshots (
  project_id uuid references public.projects on delete cascade,
  revision integer not null check (revision > 0),
  label text not null check (length(label) between 1 and 160),
  files jsonb not null check (jsonb_typeof(files) = 'object' and octet_length(files::text) <= 4194304),
  created_at timestamptz not null default now(),
  primary key(project_id, revision)
);
create table public.project_repositories (
  project_id uuid primary key references public.projects on delete cascade,
  repository text not null,
  branch text not null,
  base_sha text not null,
  last_pr text,
  updated_at timestamptz not null default now()
);
create table public.project_migrations (
  project_id uuid references public.projects on delete cascade,
  version_number integer not null check(version_number > 0),
  revision integer not null,
  target_schema jsonb not null,
  up_sql text not null,
  down_sql text not null,
  destructive_warnings jsonb not null,
  created_at timestamptz not null default now(),
  primary key(project_id, version_number),
  foreign key(project_id,revision) references public.project_snapshots on delete cascade
);
create table public.test_runs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  revision integer not null,
  framework text not null default 'vitest',
  status text not null check(status in ('queued','running','passed','failed','cancelled','timeout')),
  total_tests integer, passed_tests integer, failed_tests integer,
  logs text check(length(logs) <= 24000),
  created_at timestamptz not null default now(),
  foreign key(project_id,revision) references public.project_snapshots on delete cascade
);
create index test_runs_project_time on public.test_runs(project_id, created_at desc);

do $$
declare relation text;
begin
  foreach relation in array array['project_snapshots','project_repositories','project_migrations','test_runs'] loop
    execute format('alter table public.%I enable row level security',relation);
    execute format('revoke all on public.%I from public, anon, authenticated',relation);
    execute format('grant select,insert on public.%I to authenticated',relation);
    execute format('create policy project_owner on public.%I for all to authenticated
      using (exists(select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()))
      with check (exists(select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()))',relation);
  end loop;
end $$;
grant update,delete on public.project_repositories to authenticated;
grant update(status,total_tests,passed_tests,failed_tests,logs) on public.test_runs to authenticated;

create function public.save_workspace(
  target uuid, previous integer, contents jsonb, title text, migration jsonb default null
) returns integer language plpgsql security invoker set search_path = public, pg_temp as $$
declare next_revision integer := previous + 1;
begin
  if previous <> coalesce((select max(revision) from public.project_snapshots where project_id = target),0)
    then raise exception 'Workspace changed. Reload before saving.'; end if;
  insert into public.project_snapshots(project_id,revision,label,files)
    values(target,next_revision,title,contents);
  if migration is not null then
    insert into public.project_migrations(project_id,version_number,revision,target_schema,up_sql,down_sql,destructive_warnings)
      values(target,(migration->>'version')::integer,next_revision,migration->'schema',
        migration->>'up',migration->>'down',migration->'warnings');
  end if;
  return next_revision;
end $$;
revoke execute on function public.save_workspace(uuid,integer,jsonb,text,jsonb) from public, anon;
grant execute on function public.save_workspace(uuid,integer,jsonb,text,jsonb) to authenticated;
