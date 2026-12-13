-- User-reviewed project comparisons are provisional observations, not causal findings.
create function olivia_private.valid_project_learning_pair(p_plan uuid,p_scenario uuid,p_parcel text,p_before uuid,p_after uuid)
returns boolean language sql stable security invoker set search_path=pg_catalog as $$
 select exists(
 select 1 from olivia.investment_project_metrics a
 join olivia.investment_project_metrics b on b.id=p_after
 where a.id=p_before and a.plan_id=p_plan and b.plan_id=p_plan
 and a.scenario_id=p_scenario and b.scenario_id=p_scenario and a.parcel_id=p_parcel and b.parcel_id=p_parcel
 and a.metric=b.metric and a.method=b.method and btrim(a.scope_note)=btrim(b.scope_note)
 and a.denominator is not distinct from b.denominator
 and a.period_end<b.period_start and a.period_end-a.period_start=b.period_end-b.period_start
 and b.period_end<=(statement_timestamp() at time zone 'Europe/Madrid')::date
 and not exists(
 select 1 from olivia.investment_project_metrics x join olivia.investment_project_metrics y
 on x.id<y.id and x.plan_id=y.plan_id and x.scenario_id=y.scenario_id and x.parcel_id=y.parcel_id
 and x.metric=y.metric and x.method=y.method and btrim(x.scope_note)=btrim(y.scope_note)
 and x.denominator is not distinct from y.denominator
 and x.period_start<=y.period_end and y.period_start<=x.period_end
 where x.plan_id=p_plan and x.scenario_id=p_scenario and x.parcel_id=p_parcel
 and x.metric=a.metric and x.method=a.method and btrim(x.scope_note)=btrim(a.scope_note)
 and x.denominator is not distinct from a.denominator
 )
 );
$$;
revoke all on function olivia_private.valid_project_learning_pair(uuid,uuid,text,uuid,uuid) from public,anon,authenticated;
grant execute on function olivia_private.valid_project_learning_pair(uuid,uuid,text,uuid,uuid) to authenticated,service_role;
create table olivia.investment_project_learning(
 id uuid primary key,
 plan_id uuid not null references olivia.investment_plans(id) on delete restrict,
 scenario_id uuid not null references olivia.investment_scenarios(id) on delete restrict,
 parcel_id text not null references olivia.parcels(id) on delete restrict,
 before_id uuid not null references olivia.investment_project_metrics(id) on delete restrict,
 after_id uuid not null references olivia.investment_project_metrics(id) on delete restrict,
 interpretation text not null check(length(btrim(interpretation)) between 1 and 1000),
 limitations text not null check(length(btrim(limitations)) between 1 and 1000),
 follow_up text not null check(length(btrim(follow_up)) between 1 and 1000),
 model_version integer not null default 1 check(model_version=1),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 check(before_id<>after_id)
);
create index investment_project_learning_lookup on olivia.investment_project_learning(plan_id,scenario_id,parcel_id,created_at desc,id);
create index investment_project_learning_scenario on olivia.investment_project_learning(scenario_id);
create index investment_project_learning_parcel on olivia.investment_project_learning(parcel_id);
create index investment_project_learning_before on olivia.investment_project_learning(before_id);
create index investment_project_learning_after on olivia.investment_project_learning(after_id);
alter table olivia.investment_project_learning enable row level security;
revoke all on olivia.investment_project_learning from public,anon,authenticated;
grant select on olivia.investment_project_learning to authenticated;
grant insert(id,plan_id,scenario_id,parcel_id,before_id,after_id,interpretation,limitations,follow_up,model_version) on olivia.investment_project_learning to authenticated;
grant all on olivia.investment_project_learning to service_role;
create policy investment_project_learning_read on olivia.investment_project_learning for select to authenticated using ((select olivia_private.is_internal_user()));
create policy investment_project_learning_insert on olivia.investment_project_learning for insert to authenticated with check (
 (select olivia_private.is_internal_user()) and created_by=(select auth.uid())
 and olivia_private.valid_project_learning_pair(plan_id,scenario_id,parcel_id,before_id,after_id)
);
