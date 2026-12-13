-- Explicit one-to-one association of existing planned and completed journal posts.
create table olivia.investment_milestone_links(
 planned_id uuid primary key references olivia.investment_project_log(id) on delete restrict,
 completed_id uuid not null unique references olivia.investment_project_log(id) on delete restrict,
 plan_id uuid not null references olivia.investment_plans(id) on delete restrict,
 scenario_id uuid not null references olivia.investment_scenarios(id) on delete restrict,
 parcel_id text not null references olivia.parcels(id) on delete restrict,
 rationale text not null check(length(btrim(rationale)) between 1 and 1000),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 check(planned_id<>completed_id)
);
create index investment_milestone_links_scope on olivia.investment_milestone_links(plan_id,scenario_id,parcel_id);
create index investment_milestone_links_scenario on olivia.investment_milestone_links(scenario_id);
create index investment_milestone_links_parcel on olivia.investment_milestone_links(parcel_id);
alter table olivia.investment_milestone_links enable row level security;
revoke all on olivia.investment_milestone_links from public,anon,authenticated;
grant select on olivia.investment_milestone_links to authenticated;
grant insert(planned_id,completed_id,plan_id,scenario_id,parcel_id,rationale) on olivia.investment_milestone_links to authenticated;
grant all on olivia.investment_milestone_links to service_role;
create policy milestone_link_read on olivia.investment_milestone_links for select to authenticated using ((select olivia_private.is_internal_user()));
create policy milestone_link_insert on olivia.investment_milestone_links for insert to authenticated with check (
 (select olivia_private.is_internal_user()) and created_by=(select auth.uid())
 and exists(
 select 1 from olivia.investment_project_log p join olivia.investment_project_log c on c.id=investment_milestone_links.completed_id
 where p.id=investment_milestone_links.planned_id and p.kind='planned' and c.kind='completed'
 and p.plan_id=investment_milestone_links.plan_id and c.plan_id=p.plan_id
 and p.scenario_id=investment_milestone_links.scenario_id and c.scenario_id=p.scenario_id
 and p.parcel_id=investment_milestone_links.parcel_id and c.parcel_id=p.parcel_id
 and c.event_date<=(statement_timestamp() at time zone 'Europe/Madrid')::date
 )
);
