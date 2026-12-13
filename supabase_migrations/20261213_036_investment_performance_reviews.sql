-- Append-only, user-confirmed financial experience. No accounting or AI writes.
create function olivia_private.valid_performance_review(p_plan uuid,p_scenario uuid,p_year integer,p_actual jsonb,p_current_year integer)
returns boolean language plpgsql stable security invoker set search_path=pg_catalog as $$
declare k text; v text;
begin
 if p_year<2027 or p_year>=p_current_year then return false; end if;
 if jsonb_typeof(p_actual) is distinct from 'object' or octet_length(p_actual::text)>10000
 or not(p_actual ?& array['initial','revenue','savings','operatingCost','reinvestment','source'])
 or p_actual-array['initial','revenue','savings','operatingCost','reinvestment','source']<>'{}'::jsonb then return false; end if;
 if jsonb_typeof(p_actual->'source') is distinct from 'string' or length(trim(p_actual->>'source')) not between 1 and 2000 then return false; end if;
 foreach k in array array['initial','revenue','savings','operatingCost','reinvestment'] loop
  if jsonb_typeof(p_actual->k) is distinct from 'string' then return false; end if;
  v:=p_actual->>k;
  if length(v)>40 or v !~ (case when k in ('revenue','savings') then '^-?[0-9]+([.,][0-9]+)?$' else '^[0-9]+([.,][0-9]+)?$' end) or abs(replace(v,',','.')::numeric)>1000000000 then return false; end if;
 end loop;
 return exists(select 1 from olivia.investment_plans p cross join lateral jsonb_array_elements(p.entries) e
 where p.id=p_plan and p.model_version=1 and e->'scenario'->>'id'=p_scenario::text
 and e->'scenario'->'model_version'='1'::jsonb and p_year >= (e->>'start')::integer
 and p_year < (e->>'start')::integer+jsonb_array_length(e->'scenario'->'input'->'years'));
exception when data_exception then return false;
end $$;
revoke all on function olivia_private.valid_performance_review(uuid,uuid,integer,jsonb,integer) from public,anon,authenticated;
grant execute on function olivia_private.valid_performance_review(uuid,uuid,integer,jsonb,integer) to authenticated,service_role;
create table olivia.investment_performance_reviews(
 id uuid primary key,
 plan_id uuid not null references olivia.investment_plans(id) on delete restrict,
 scenario_id uuid not null references olivia.investment_scenarios(id) on delete restrict,
 year integer not null check(year between 2027 and 2064),
 actual jsonb not null,
 model_version integer not null default 1 check(model_version=1),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now()
);
create index investment_performance_review_lookup on olivia.investment_performance_reviews(plan_id,scenario_id,year,created_at desc,id);
create index investment_performance_review_scenario on olivia.investment_performance_reviews(scenario_id);
alter table olivia.investment_performance_reviews enable row level security;
revoke all on olivia.investment_performance_reviews from public,anon,authenticated;
grant select on olivia.investment_performance_reviews to authenticated;
grant insert(id,plan_id,scenario_id,year,actual,model_version) on olivia.investment_performance_reviews to authenticated;
grant all on olivia.investment_performance_reviews to service_role;
create policy performance_review_read on olivia.investment_performance_reviews for select to authenticated using ((select olivia_private.is_internal_user()));
create policy performance_review_insert on olivia.investment_performance_reviews for insert to authenticated with check (
 (select olivia_private.is_internal_user()) and created_by=(select auth.uid())
 and olivia_private.valid_performance_review(plan_id,scenario_id,year,actual,extract(year from statement_timestamp() at time zone 'Europe/Madrid')::integer)
);
