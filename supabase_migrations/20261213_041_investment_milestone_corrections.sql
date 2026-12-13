-- Preserve the full original association before releasing its active uniqueness constraints.
create table olivia.investment_milestone_corrections(
 id uuid primary key,
 planned_id uuid not null references olivia.investment_project_log(id) on delete restrict,
 completed_id uuid not null references olivia.investment_project_log(id) on delete restrict,
 plan_id uuid not null references olivia.investment_plans(id) on delete restrict,
 scenario_id uuid not null references olivia.investment_scenarios(id) on delete restrict,
 parcel_id text not null references olivia.parcels(id) on delete restrict,
 expected_created_at timestamptz not null,
 reason text not null check(length(btrim(reason)) between 1 and 1000),
 original_link jsonb not null,
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now()
);
create index milestone_corrections_scope on olivia.investment_milestone_corrections(plan_id,scenario_id,parcel_id,created_at desc);
create index milestone_corrections_planned on olivia.investment_milestone_corrections(planned_id);
create index milestone_corrections_completed on olivia.investment_milestone_corrections(completed_id);
create index milestone_corrections_scenario on olivia.investment_milestone_corrections(scenario_id);
create index milestone_corrections_parcel on olivia.investment_milestone_corrections(parcel_id);
alter table olivia.investment_milestone_corrections enable row level security;
revoke all on olivia.investment_milestone_corrections from public,anon,authenticated;
grant select on olivia.investment_milestone_corrections to authenticated;
grant insert(id,planned_id,completed_id,plan_id,scenario_id,parcel_id,expected_created_at,reason) on olivia.investment_milestone_corrections to authenticated;
grant all on olivia.investment_milestone_corrections to service_role;
create policy milestone_corrections_read on olivia.investment_milestone_corrections for select to authenticated using ((select olivia_private.is_internal_user()));
create policy milestone_corrections_insert on olivia.investment_milestone_corrections for insert to authenticated with check (
 (select olivia_private.is_internal_user()) and created_by=(select auth.uid())
);
-- Private trigger only; the insert and removal of the active link are one transaction.
create function olivia_private.archive_milestone_correction()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare old_link olivia.investment_milestone_links%rowtype;
begin
 if auth.uid() is null or not olivia_private.is_internal_user() or new.created_by is distinct from auth.uid() then
  raise exception 'Internal authorization required' using errcode='42501';
 end if;
 if new.reason is null or length(btrim(new.reason)) not between 1 and 1000 then
  raise exception 'Correction reason required' using errcode='23514';
 end if;
 if tg_when='BEFORE' then
  select l.* into old_link from olivia.investment_milestone_links l
  where l.planned_id=new.planned_id and l.completed_id=new.completed_id
  and l.plan_id=new.plan_id and l.scenario_id=new.scenario_id and l.parcel_id=new.parcel_id
  and l.created_at=new.expected_created_at for update;
  if not found then raise exception 'Active link changed; reload history' using errcode='23514'; end if;
  new.original_link:=to_jsonb(old_link);
 else
  delete from olivia.investment_milestone_links l
  where l.planned_id=new.planned_id and l.completed_id=new.completed_id
  and l.plan_id=new.plan_id and l.scenario_id=new.scenario_id and l.parcel_id=new.parcel_id
  and l.created_at=new.expected_created_at and to_jsonb(l)=new.original_link;
  if not found then raise exception 'Active link changed; reload history' using errcode='23514'; end if;
 end if;
 return new;
end $$;
revoke all on function olivia_private.archive_milestone_correction() from public,anon,authenticated;
create trigger archive_milestone_correction before insert on olivia.investment_milestone_corrections
 for each row execute function olivia_private.archive_milestone_correction();
create trigger release_milestone_correction after insert on olivia.investment_milestone_corrections
 for each row execute function olivia_private.archive_milestone_correction();
