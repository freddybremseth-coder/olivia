-- Immutable internal planning snapshots. Never write into accounting.
create function olivia_private.valid_strategic_plan(p jsonb, f jsonb) returns boolean
language plpgsql stable security invoker set search_path=pg_catalog as $$
declare e jsonb; s jsonb; y jsonb; k text; v text; keys text[]:='{}'; ids uuid[]:='{}'; project text; dependency text; scenario_id uuid; yr int; i int:=0;
begin
 if jsonb_typeof(p) is distinct from 'array' or jsonb_typeof(f) is distinct from 'object' or octet_length(p::text)>900000 or octet_length(f::text)>12000 then return false; end if;
 if jsonb_array_length(p) not between 1 and 30 then return false; end if;
 for e in select value from jsonb_array_elements(p) loop
  if jsonb_typeof(e) is distinct from 'object' or not(e ?& array['project','scenario','start','priority','requires']) or e-array['project','scenario','start','priority','requires']<>'{}'::jsonb then return false; end if;
  if jsonb_typeof(e->'project') is distinct from 'string' or jsonb_typeof(e->'requires') is distinct from 'string' or jsonb_typeof(e->'priority') is distinct from 'string' or jsonb_typeof(e->'start') is distinct from 'number' then return false; end if;
  project:=lower(regexp_replace(trim(e->>'project'),'[[:space:]]+',' ','g'));
  if length(project) not between 1 and 100 or length(e->>'requires')>100 or project=any(keys) or e->>'priority' not in ('high','normal','low') or e->>'start' !~ '^[0-9]{4}$' or (e->>'start')::int not between 2027 and 2035 then return false; end if;
  keys:=array_append(keys,project);
  dependency:=lower(regexp_replace(trim(e->>'requires'),'[[:space:]]+',' ','g'));
  if dependency<>'' and not exists(select 1 from jsonb_array_elements(p) x where lower(regexp_replace(trim(x->>'project'),'[[:space:]]+',' ','g'))=dependency and (x->>'start')::int<(e->>'start')::int) then return false; end if;
  s:=e->'scenario';
  if jsonb_typeof(s) is distinct from 'object' or not(s ?& array['id','name','basis','input','model_version','created_at']) or s-array['id','name','basis','input','model_version','created_at']<>'{}'::jsonb then return false; end if;
  scenario_id:=(s->>'id')::uuid;
  if scenario_id is null or scenario_id=any(ids) then return false; end if;
  ids:=array_append(ids,scenario_id);
  if not exists(select 1 from olivia.investment_scenarios a where a.id=scenario_id and to_jsonb(a.name)=s->'name' and to_jsonb(a.basis)=s->'basis' and a.input=s->'input' and to_jsonb(a.model_version)=s->'model_version' and a.model_version=1 and a.created_at=(s->>'created_at')::timestamptz) then return false; end if;
 end loop;
 if not(f ?& array['opening','reserve','years']) or f-array['opening','reserve','years']<>'{}'::jsonb or jsonb_typeof(f->'years') is distinct from 'array' then return false; end if;
 if jsonb_array_length(f->'years')<>9 then return false; end if;
 foreach k in array array['opening','reserve'] loop
  if jsonb_typeof(f->k) is distinct from 'string' then return false; end if;
  v:=f->>k;
  if length(v)>40 or v !~ '^[0-9]+([.,][0-9]+)?$' or replace(v,',','.')::numeric not between 0 and 1000000000 then return false; end if;
 end loop;
 for y in select value from jsonb_array_elements(f->'years') loop
  yr:=2027+i;i:=i+1;
  if jsonb_typeof(y) is distinct from 'object' or not(y ?& array['year','equity','loan','grant','possibleGrant','farmNet','principal','interest']) or y-array['year','equity','loan','grant','possibleGrant','farmNet','principal','interest']<>'{}'::jsonb or y->'year' is distinct from to_jsonb(yr) then return false; end if;
  foreach k in array array['equity','loan','grant','possibleGrant','farmNet','principal','interest'] loop
   if jsonb_typeof(y->k) is distinct from 'string' then return false; end if;
   v:=y->>k;
   if length(v)>40 or v !~ (case when k='farmNet' then '^-?[0-9]+([.,][0-9]+)?$' else '^[0-9]+([.,][0-9]+)?$' end) or abs(replace(v,',','.')::numeric)>1000000000 then return false; end if;
  end loop;
 end loop;
 return true;
exception when data_exception then return false;
end $$;
revoke all on function olivia_private.valid_strategic_plan(jsonb,jsonb) from public,anon,authenticated;
grant execute on function olivia_private.valid_strategic_plan(jsonb,jsonb) to authenticated,service_role;
create table olivia.investment_plans (
 id uuid primary key,
 name text not null check(name=trim(name) and length(name) between 1 and 100),
 notes text not null check(notes=trim(notes) and length(notes) between 1 and 2000),
 entries jsonb not null,
 funding jsonb not null,
 model_version integer not null default 1 check(model_version=1),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now()
);
create index investment_plans_created_idx on olivia.investment_plans(created_at desc,id);
alter table olivia.investment_plans enable row level security;
revoke all on olivia.investment_plans from public,anon,authenticated;
grant select on olivia.investment_plans to authenticated;
grant insert(id,name,notes,entries,funding,model_version) on olivia.investment_plans to authenticated;
grant all on olivia.investment_plans to service_role;
create policy strategic_plan_read on olivia.investment_plans for select to authenticated using ((select olivia_private.is_internal_user()));
create policy strategic_plan_insert on olivia.investment_plans for insert to authenticated with check ((select olivia_private.is_internal_user()) and created_by=(select auth.uid()) and olivia_private.valid_strategic_plan(entries,funding));
