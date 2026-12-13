-- User-confirmed completion of a scheduled control, not a finding of causality.
create table olivia.investment_followup_results(
 followup_id uuid primary key references olivia.investment_learning_followups(id) on delete restrict,
 measurement_id uuid not null unique references olivia.investment_project_metrics(id) on delete restrict,
 plan_id uuid not null references olivia.investment_plans(id) on delete restrict,
 scenario_id uuid not null references olivia.investment_scenarios(id) on delete restrict,
 parcel_id text not null references olivia.parcels(id) on delete restrict,
 review_note text not null check(length(btrim(review_note)) between 1 and 1000),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now()
);
create index followup_results_scope on olivia.investment_followup_results(plan_id,scenario_id,parcel_id);
create index followup_results_scenario on olivia.investment_followup_results(scenario_id);
create index followup_results_parcel on olivia.investment_followup_results(parcel_id);
alter table olivia.investment_followup_results enable row level security;
revoke all on olivia.investment_followup_results from public,anon,authenticated;
grant select on olivia.investment_followup_results to authenticated;
grant insert(followup_id,measurement_id,plan_id,scenario_id,parcel_id,review_note) on olivia.investment_followup_results to authenticated;
grant all on olivia.investment_followup_results to service_role;
create policy followup_results_read on olivia.investment_followup_results for select to authenticated using ((select olivia_private.is_internal_user()));
create policy followup_results_insert on olivia.investment_followup_results for insert to authenticated with check (
 (select olivia_private.is_internal_user()) and created_by=(select auth.uid())
 and exists(
 select 1 from olivia.investment_learning_followups f
 join olivia.investment_project_learning l on l.id=f.learning_id
 join olivia.investment_project_metrics b on b.id=l.after_id
 join olivia.investment_project_metrics m on m.id=investment_followup_results.measurement_id
 where f.id=investment_followup_results.followup_id and f.plan_id=investment_followup_results.plan_id
 and f.scenario_id=investment_followup_results.scenario_id and f.parcel_id=investment_followup_results.parcel_id
 and m.plan_id=f.plan_id and m.scenario_id=f.scenario_id and m.parcel_id=f.parcel_id
 and m.metric=f.metric and m.method in ('measured','documented')
 and m.period_start>b.period_end and m.period_end>=(f.created_at at time zone 'Europe/Madrid')::date
 and m.period_end<=(statement_timestamp() at time zone 'Europe/Madrid')::date
 )
);
