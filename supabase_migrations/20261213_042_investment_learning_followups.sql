-- Explicitly approved follow-up controls, not automatic AI tasks.
create table olivia.investment_learning_followups(
 id uuid primary key,
 learning_id uuid not null unique references olivia.investment_project_learning(id) on delete restrict,
 plan_id uuid not null references olivia.investment_plans(id) on delete restrict,
 scenario_id uuid not null references olivia.investment_scenarios(id) on delete restrict,
 parcel_id text not null references olivia.parcels(id) on delete restrict,
 metric text not null check(metric in ('trees_planted','tree_survival','height_cm','water_liters','labor_hours','energy_kwh','establishment_eur','harvest_kg')),
 due_date date not null check(due_date between date '2000-01-01' and date '2100-12-31'),
 control_note text not null check(length(btrim(control_note)) between 1 and 1000),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now()
);
create index learning_followups_scope on olivia.investment_learning_followups(plan_id,scenario_id,parcel_id,due_date);
create index learning_followups_scenario on olivia.investment_learning_followups(scenario_id);
create index learning_followups_parcel on olivia.investment_learning_followups(parcel_id);
alter table olivia.investment_learning_followups enable row level security;
revoke all on olivia.investment_learning_followups from public,anon,authenticated;
grant select on olivia.investment_learning_followups to authenticated;
grant insert(id,learning_id,plan_id,scenario_id,parcel_id,metric,due_date,control_note) on olivia.investment_learning_followups to authenticated;
grant all on olivia.investment_learning_followups to service_role;
create policy learning_followups_read on olivia.investment_learning_followups for select to authenticated using ((select olivia_private.is_internal_user()));
create policy learning_followups_insert on olivia.investment_learning_followups for insert to authenticated with check (
 (select olivia_private.is_internal_user()) and created_by=(select auth.uid())
 and due_date >= (statement_timestamp() at time zone 'Europe/Madrid')::date
 and exists(select 1 from olivia.investment_project_learning l join olivia.investment_project_metrics m on m.id=l.after_id
 where l.id=investment_learning_followups.learning_id and l.plan_id=investment_learning_followups.plan_id
 and l.scenario_id=investment_learning_followups.scenario_id and l.parcel_id=investment_learning_followups.parcel_id and l.model_version=1
 and m.metric=investment_learning_followups.metric and investment_learning_followups.due_date>m.period_end
 and olivia_private.valid_project_learning_pair(l.plan_id,l.scenario_id,l.parcel_id,l.before_id,l.after_id))
);
