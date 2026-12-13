-- User-confirmed project measurements; no accounting or journal duplication.
create table olivia.investment_project_metrics(
 id uuid primary key,
 plan_id uuid not null references olivia.investment_plans(id) on delete restrict,
 scenario_id uuid not null references olivia.investment_scenarios(id) on delete restrict,
 parcel_id text not null references olivia.parcels(id) on delete restrict,
 metric text not null check(metric in ('trees_planted','tree_survival','height_cm','water_liters','labor_hours','energy_kwh','establishment_eur','harvest_kg')),
 period_start date not null,
 period_end date not null,
 value numeric not null check(value>=0 and value<=1000000000 and scale(value)<=3),
 denominator integer,
 method text not null check(method in ('measured','documented','estimated')),
 scope_note text not null check(length(btrim(scope_note)) between 1 and 500),
 evidence text not null check(length(btrim(evidence)) between 1 and 2000),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 check(period_start>=date '2000-01-01' and period_end<=date '2100-12-31' and period_start<=period_end),
 check(metric not in ('trees_planted','tree_survival','height_cm') or period_start=period_end),
 check(metric not in ('trees_planted','tree_survival') or value=trunc(value)),
 check((metric='tree_survival' and denominator is not null and denominator between 1 and 1000000000 and value<=denominator) or (metric<>'tree_survival' and denominator is null)),
 check(metric<>'establishment_eur' or scale(value)<=2)
);
create index investment_project_metrics_lookup on olivia.investment_project_metrics(plan_id,scenario_id,parcel_id,period_end desc,created_at desc,id);
create index investment_project_metrics_scenario_idx on olivia.investment_project_metrics(scenario_id);
create index investment_project_metrics_parcel_idx on olivia.investment_project_metrics(parcel_id);
alter table olivia.investment_project_metrics enable row level security;
revoke all on olivia.investment_project_metrics from public,anon,authenticated;
grant select on olivia.investment_project_metrics to authenticated;
grant insert(id,plan_id,scenario_id,parcel_id,metric,period_start,period_end,value,denominator,method,scope_note,evidence) on olivia.investment_project_metrics to authenticated;
grant all on olivia.investment_project_metrics to service_role;
create policy investment_project_metrics_read on olivia.investment_project_metrics for select to authenticated using ((select olivia_private.is_internal_user()));
create policy investment_project_metrics_insert on olivia.investment_project_metrics for insert to authenticated with check (
 (select olivia_private.is_internal_user()) and created_by=(select auth.uid())
 and period_end<=(statement_timestamp() at time zone 'Europe/Madrid')::date
 and exists(select 1 from olivia.investment_plans p cross join lateral jsonb_array_elements(p.entries) e where p.id=investment_project_metrics.plan_id and p.model_version=1 and e->'scenario'->>'id'=investment_project_metrics.scenario_id::text)
 and exists(select 1 from olivia.parcels p where p.id=investment_project_metrics.parcel_id)
);
