-- Successful Builder turns count per account, including after a project is deleted.
create table public.builder_runs (
  id uuid primary key,
  owner_id uuid not null references auth.users on delete cascade,
  project_id uuid references public.projects on delete set null,
  day_utc date not null default (now() at time zone 'UTC')::date,
  started_at timestamptz not null default now(),
  status text not null default 'running' check(status in ('running','completed','failed')),
  base_revision integer not null check (base_revision>=0),
  input_tokens integer check(input_tokens>=0),
  output_tokens integer check(output_tokens>=0),
  total_tokens integer check(total_tokens>=0)
);
create index builder_daily on public.builder_runs(owner_id,day_utc,status);
create index builder_project on public.builder_runs(project_id);
create table public.builder_messages (
  run_id uuid primary key references public.builder_runs(id) on delete cascade,
  project_id uuid not null references public.projects on delete cascade,
  revision integer not null,
  prompt text not null check(length(prompt) between 1 and 4000),
  answer text not null check(length(answer) between 1 and 3000),
  paths text[] not null,
  total_tokens integer,
  created_at timestamptz not null default now(),
  foreign key(project_id,revision) references public.project_snapshots(project_id,revision) on delete cascade
);
create index builder_messages_by_project on public.builder_messages(project_id,revision desc);
alter table public.builder_runs enable row level security;
alter table public.builder_messages enable row level security;
revoke all on public.builder_runs,public.builder_messages from public,anon,authenticated;
grant all on public.builder_runs,public.builder_messages to service_role;
grant select on public.builder_messages to authenticated;
create policy read_own_builder_messages on public.builder_messages for select to authenticated
  using(exists(select 1 from public.projects p where p.id=project_id and p.owner_id=auth.uid()));

create function public.builder_usage() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'used',count(*) filter(where status='completed'),
    'pending',count(*) filter(where status='running' and started_at>now()-interval '5 minutes'),
    'limit',case when (select raw_app_meta_data->>'plan' from auth.users where id=auth.uid()) in ('pro','team','enterprise') then null else 5 end,
    'tokens',coalesce(sum(total_tokens),0),
    'input',coalesce(sum(input_tokens),0),'output',coalesce(sum(output_tokens),0),
    'unmetered',count(*) filter(where status='completed' and total_tokens is null),
    'reset',(((now() at time zone 'UTC')::date+1)::timestamp at time zone 'UTC')
  ) from public.builder_runs where owner_id=auth.uid() and day_utc=(now() at time zone 'UTC')::date;
$$;
revoke all on function public.builder_usage() from public,anon;
grant execute on function public.builder_usage() to authenticated;

create function public.reserve_builder(actor uuid,target uuid,request_id uuid,previous integer)
returns text language plpgsql security invoker set search_path='' as $$
declare today date := (now() at time zone 'UTC')::date;
begin
  perform pg_advisory_xact_lock(hashtextextended(actor::text,12));
  if not exists(select 1 from public.projects where id=target and owner_id=actor) then return 'missing'; end if;
  if exists(select 1 from public.builder_runs where id=request_id) then return 'duplicate'; end if;
  if previous <> coalesce((select max(revision) from public.project_snapshots where project_id=target),0) then return 'stale'; end if;
  update public.builder_runs set status='failed' where owner_id=actor and status='running' and started_at<=now()-interval '5 minutes';
  if exists(select 1 from public.builder_runs where owner_id=actor and status='running') then return 'busy'; end if;
  if not exists(select 1 from auth.users where id=actor and raw_app_meta_data->>'plan' in ('pro','team','enterprise'))
    and (select count(*) from public.builder_runs where owner_id=actor and day_utc=today and status='completed')>=5
    then return 'limit'; end if;
  insert into public.builder_runs(id,owner_id,project_id,base_revision) values(request_id,actor,target,previous);
  return 'reserved';
end $$;

create function public.finish_builder(request_id uuid,actor uuid,contents jsonb,instruction text,reply text,changed text[],
  tokens_in integer,tokens_out integer,tokens_total integer)
returns integer language plpgsql security invoker set search_path='' as $$
declare job public.builder_runs; v integer;
begin
  select * into job from public.builder_runs where id=request_id and owner_id=actor and status='running'
    and started_at>now()-interval '5 minutes' for update;
  if not found or not exists(select 1 from public.projects where id=job.project_id and owner_id=actor) then raise exception 'Expired builder request'; end if;
  v:=job.base_revision+1;
  if job.base_revision <> coalesce((select max(revision) from public.project_snapshots where project_id=job.project_id),0)
    then raise exception 'Workspace changed'; end if;
  insert into public.project_snapshots(project_id,revision,label,files)
    values(job.project_id,v,'Builder · '||left(instruction,110),contents);
  insert into public.builder_messages(run_id,project_id,revision,prompt,answer,paths,total_tokens)
    values(job.id,job.project_id,v,instruction,reply,changed,tokens_total);
  update public.builder_runs set status='completed',input_tokens=tokens_in,output_tokens=tokens_out,total_tokens=tokens_total where id=job.id;
  return v;
end $$;
revoke execute on function public.reserve_builder(uuid,uuid,uuid,integer), public.finish_builder(uuid,uuid,jsonb,text,text,text[],integer,integer,integer) from public,anon,authenticated;
grant execute on function public.reserve_builder(uuid,uuid,uuid,integer), public.finish_builder(uuid,uuid,jsonb,text,text,text[],integer,integer,integer) to service_role;
