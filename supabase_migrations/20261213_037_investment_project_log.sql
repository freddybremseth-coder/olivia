-- Project-specific monitoring notes, separate from farm journals and accounting.
create table olivia.investment_project_log(
 id uuid primary key,
 plan_id uuid not null references olivia.investment_plans(id) on delete restrict,
 scenario_id uuid not null references olivia.investment_scenarios(id) on delete restrict,
 parcel_id text not null references olivia.parcels(id) on delete restrict,
 kind text not null check(kind in ('planned','completed','observation')),
 event_date date not null check(event_date between date '2000-01-01' and date '2100-12-31'),
 title text not null check(title=trim(title) and length(title) between 1 and 150),
 evidence text not null check(evidence=trim(evidence) and length(evidence) between 1 and 2000),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now()
);
create index investment_project_log_lookup on olivia.investment_project_log(plan_id,scenario_id,parcel_id,event_date desc,created_at desc,id);
create index investment_project_log_scenario_idx on olivia.investment_project_log(scenario_id);
create index investment_project_log_parcel_idx on olivia.investment_project_log(parcel_id);
alter table olivia.investment_project_log enable row level security;
revoke all on olivia.investment_project_log from public,anon,authenticated;
grant select on olivia.investment_project_log to authenticated;
grant insert(id,plan_id,scenario_id,parcel_id,kind,event_date,title,evidence) on olivia.investment_project_log to authenticated;
grant all on olivia.investment_project_log to service_role;
create policy investment_project_log_read on olivia.investment_project_log for select to authenticated using ((select olivia_private.is_internal_user()));
create policy investment_project_log_insert on olivia.investment_project_log for insert to authenticated with check (
 (select olivia_private.is_internal_user()) and created_by=(select auth.uid())
 and (kind='planned' or event_date <= (statement_timestamp() at time zone 'Europe/Madrid')::date)
 and exists(select 1 from olivia.investment_plans p cross join lateral jsonb_array_elements(p.entries) e
 where p.id=investment_project_log.plan_id and p.model_version=1 and e->'scenario'->>'id'=investment_project_log.scenario_id::text)
 and exists(select 1 from olivia.parcels p where p.id=investment_project_log.parcel_id)
);
