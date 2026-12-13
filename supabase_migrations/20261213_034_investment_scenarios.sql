-- Planning only: immutable, internal investment snapshots, not accounting entries.
create function olivia_private.valid_investment_snapshot(p jsonb) returns boolean
language plpgsql immutable security invoker set search_path = pg_catalog as $$
declare y jsonb; k text; v text;
begin
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>24000 then return false; end if;
 if not (p ?& array['initialCost','discountRate','terminalValue','years']) or (p - array['initialCost','discountRate','terminalValue','years']) <> '{}'::jsonb then return false; end if;
 if jsonb_typeof(p->'initialCost') is distinct from 'number' or (p->>'initialCost')::numeric not between 0 and 1000000000 then return false; end if;
 foreach k in array array['discountRate','terminalValue'] loop
  if jsonb_typeof(p->k) is distinct from 'string' then return false; end if;
  v:=p->>k;
  if length(v)>40 or v !~ '^[0-9]+([.,][0-9]+)?$' then return false; end if;
  if replace(v,',','.')::numeric not between 0 and (case when k='discountRate' then 100 else 1000000000 end) then return false; end if;
 end loop;
 if jsonb_typeof(p->'years') is distinct from 'array' then return false; end if;
 if jsonb_array_length(p->'years') not between 1 and 30 then return false; end if;
 for y in select value from jsonb_array_elements(p->'years') loop
  if jsonb_typeof(y) is distinct from 'object' then return false; end if;
  if not (y ?& array['revenue','savings','operatingCost','reinvestment']) or (y - array['revenue','savings','operatingCost','reinvestment']) <> '{}'::jsonb then return false; end if;
  foreach k in array array['revenue','savings','operatingCost','reinvestment'] loop
   if jsonb_typeof(y->k) is distinct from 'string' then return false; end if;
   v:=y->>k;
   if length(v)>40 or v !~ '^[0-9]+([.,][0-9]+)?$' then return false; end if;
   if replace(v,',','.')::numeric not between 0 and 1000000000 then return false; end if;
  end loop;
 end loop;
 return true;
end $$;
revoke all on function olivia_private.valid_investment_snapshot(jsonb) from public,anon,authenticated;
grant execute on function olivia_private.valid_investment_snapshot(jsonb) to authenticated,service_role;
create table olivia.investment_scenarios (
 id uuid primary key,
 name text not null check(name=trim(name) and length(name) between 1 and 100),
 basis text not null check(basis=trim(basis) and length(basis) between 1 and 2000),
 input jsonb not null check(olivia_private.valid_investment_snapshot(input)),
 model_version integer not null default 1 check(model_version=1),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now()
);
create index investment_scenarios_created_idx on olivia.investment_scenarios(created_at desc,id);
alter table olivia.investment_scenarios enable row level security;
revoke all on olivia.investment_scenarios from public,anon,authenticated;
grant select on olivia.investment_scenarios to authenticated;
grant insert(id,name,basis,input,model_version) on olivia.investment_scenarios to authenticated;
grant all on olivia.investment_scenarios to service_role;
create policy investment_internal_read on olivia.investment_scenarios for select to authenticated using ((select olivia_private.is_internal_user()));
create policy investment_internal_insert on olivia.investment_scenarios for insert to authenticated with check ((select olivia_private.is_internal_user()) and created_by=(select auth.uid()));
