-- Internal EUR reservation budget. Not an invoice cap. No budget enabled by default.
alter table olivia_private.ai_gateway_policy
 add column if not exists budget_enabled boolean not null default false,
 add column if not exists monthly_budget_eur numeric(12,2) check(monthly_budget_eur>=0),
 add column if not exists reserve_per_call_eur numeric(12,4) check(reserve_per_call_eur>0),
 add column if not exists usd_to_eur numeric(12,8) check(usd_to_eur>0 and usd_to_eur<=10),
 add column if not exists fx_date date,
 add column if not exists budget_version integer not null default 0;
alter table olivia_private.ai_gateway_usage
 add column if not exists reserved_eur numeric(12,4) check(reserved_eur>0),
 add column if not exists reservation_usd_to_eur numeric(12,8) check(reservation_usd_to_eur>0),
 add column if not exists reservation_fx_date date;

create or replace function olivia_private.ai_budget_month(p_at timestamptz)
returns table(attempts bigint,unreserved bigint,charged_eur numeric,reserved_eur numeric,pending bigint,estimated_eur numeric,converted bigint)
language sql stable security invoker set search_path='' as $$
 select count(*), count(*) filter(where u.reserved_eur is null),
 coalesce(sum(case when u.reserved_eur is not null then greatest(u.reserved_eur,coalesce(u.estimated_cost_usd*u.reservation_usd_to_eur,0)) end),0),
 coalesce(sum(u.reserved_eur),0),
 count(*) filter(where completed_at is null),
 sum(u.estimated_cost_usd*u.reservation_usd_to_eur),
 count(*) filter(where u.estimated_cost_usd is not null and u.reservation_usd_to_eur is not null)
 from olivia_private.ai_gateway_usage u
 where requested_at >= date_trunc('month',p_at at time zone 'UTC') at time zone 'UTC'
 and requested_at < (date_trunc('month',p_at at time zone 'UTC')+interval '1 month') at time zone 'UTC';
$$;
revoke all on function olivia_private.ai_budget_month(timestamptz) from public,anon,authenticated;
grant execute on function olivia_private.ai_budget_month(timestamptz) to service_role;

create or replace function olivia_private.ai_gateway_reserve_core(p_user_id uuid,p_provider text,p_model text,p_source text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare policy olivia_private.ai_gateway_policy%rowtype;
 provider_row olivia_private.ai_gateway_providers%rowtype;
 stamp timestamptz; day_start timestamptz; used bigint; request_id uuid; m record;
 reserve_amount numeric; rate numeric; rate_date date;
begin
 if p_user_id is null or not exists(select 1 from olivia.user_profiles p where p.id=p_user_id and p.role in ('farmer','super_admin')) then
  return jsonb_build_object('allowed',false,'reason','forbidden');
 end if;
 select * into policy from olivia_private.ai_gateway_policy where singleton for update;
 if not found or not policy.enabled then return jsonb_build_object('allowed',false,'reason','disabled');end if;
 select * into provider_row from olivia_private.ai_gateway_providers where provider=p_provider;
 if not found or not provider_row.enabled then return jsonb_build_object('allowed',false,'reason','disabled');end if;
 stamp:=clock_timestamp();
 if provider_row.blocked_until>stamp then return jsonb_build_object('allowed',false,'reason','cooldown','retry_at',provider_row.blocked_until);end if;
 day_start:=date_trunc('day',stamp at time zone 'UTC') at time zone 'UTC';
 select count(*) into used from olivia_private.ai_gateway_usage where requested_at>=day_start;
 if used>=policy.daily_request_limit then return jsonb_build_object('allowed',false,'reason','daily_limit','retry_at',day_start+interval '24 hours');end if;
 if p_model in ('gpt-6-luna','claude-sonnet-5-5','gemini-3.5-flash-lite') and policy.reserve_per_call_eur is not null and policy.usd_to_eur is not null and policy.fx_date is not null then
  reserve_amount:=policy.reserve_per_call_eur;rate:=policy.usd_to_eur;rate_date:=policy.fx_date;
 end if;
 if policy.budget_enabled then
  if reserve_amount is null or policy.monthly_budget_eur is null then return jsonb_build_object('allowed',false,'reason','budget_unavailable');end if;
  select * into m from olivia_private.ai_budget_month(stamp);
  if m.unreserved>0 then return jsonb_build_object('allowed',false,'reason','budget_unavailable');end if;
  if m.charged_eur+reserve_amount>policy.monthly_budget_eur then return jsonb_build_object('allowed',false,'reason','budget_limit');end if;
 end if;
 insert into olivia_private.ai_gateway_usage(user_id,provider,requested_at,requested_model,request_source,reserved_eur,reservation_usd_to_eur,reservation_fx_date)
 values(p_user_id,p_provider,stamp,p_model,p_source,reserve_amount,rate,rate_date) returning id into request_id;
 return jsonb_build_object('allowed',true,'request_id',request_id,'used_today',used+1,'daily_limit',policy.daily_request_limit);
end $$;
revoke all on function olivia_private.ai_gateway_reserve_core(uuid,text,text,text) from public,anon,authenticated;
grant execute on function olivia_private.ai_gateway_reserve_core(uuid,text,text,text) to service_role;

create or replace function olivia.ai_gateway_reserve(p_user_id uuid,p_provider text)
returns jsonb language sql security invoker set search_path='' as $$
 select olivia_private.ai_gateway_reserve_core(p_user_id,p_provider,null,null);
$$;
revoke all on function olivia.ai_gateway_reserve(uuid,text) from public,anon,authenticated;
grant execute on function olivia.ai_gateway_reserve(uuid,text) to service_role;
create or replace function olivia.ai_gateway_reserve_model(p_user_id uuid,p_provider text,p_model text,p_source text)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if p_source is null or p_source not in ('vercel','olivia-vision','olivia-farm-scan','olivia-expense-scan')
 or p_provider is null or p_model is null or not (
 (p_provider='openai' and p_model in ('gpt-4o-mini','gpt-6-luna')) or
 (p_provider='claude' and p_model in ('claude-sonnet-4-5-20250929','claude-3-5-sonnet-20241022','claude-3-5-haiku-20241022','claude-3-haiku-20240307','claude-sonnet-5-5')) or
 (p_provider='gemini' and p_model in ('gemini-2.5-flash','gemini-3.5-flash-lite'))
 ) then return jsonb_build_object('allowed',false,'reason','invalid');end if;
 return olivia_private.ai_gateway_reserve_core(p_user_id,p_provider,p_model,p_source);
end $$;
revoke all on function olivia.ai_gateway_reserve_model(uuid,text,text,text) from public,anon,authenticated;
grant execute on function olivia.ai_gateway_reserve_model(uuid,text,text,text) to service_role;

create table if not exists olivia_private.ai_budget_audit (
 id uuid primary key default gen_random_uuid(),actor_id uuid not null,
 changed_at timestamptz not null default clock_timestamp(),old_policy jsonb not null,new_policy jsonb not null
);
alter table olivia_private.ai_budget_audit enable row level security;
revoke all on olivia_private.ai_budget_audit from public,anon,authenticated;
grant select,insert on olivia_private.ai_budget_audit to service_role;

create or replace function olivia.ai_gateway_budget_summary()
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('enabled',p.budget_enabled,'limit_eur',p.monthly_budget_eur,'reserve_eur',p.reserve_per_call_eur,'usd_to_eur',p.usd_to_eur,'fx_date',p.fx_date,'version',p.budget_version,
 'attempts',m.attempts,'unreserved',m.unreserved,'charged_eur',m.charged_eur,'reserved_eur',m.reserved_eur,'pending',m.pending,'estimated_eur',m.estimated_eur,'converted',m.converted,'as_of',now(),
 'remaining_eur',case when p.monthly_budget_eur is not null and m.unreserved=0 then greatest(0,p.monthly_budget_eur-m.charged_eur) end)
 from olivia_private.ai_gateway_policy p cross join lateral olivia_private.ai_budget_month(now()) m where singleton;
$$;
revoke all on function olivia.ai_gateway_budget_summary() from public,anon,authenticated;
grant execute on function olivia.ai_gateway_budget_summary() to service_role;

create or replace function olivia.ai_gateway_update_budget(p_actor uuid,p_enabled boolean,p_limit numeric,p_reserve numeric,p_fx numeric,p_fx_date date,p_expected_version integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare p olivia_private.ai_gateway_policy%rowtype; m record; old_value jsonb; new_value jsonb;
begin
 if p_actor is null or not exists(select 1 from olivia.user_profiles where id=p_actor and role='super_admin') then return jsonb_build_object('ok',false,'reason','forbidden');end if;
 if p_enabled is null or p_limit is null or p_reserve is null or p_fx is null or p_fx_date is null or p_expected_version is null
 or p_limit<0 or p_limit>100000 or p_limit<>round(p_limit,2)
 or p_reserve<=0 or p_reserve>100000 or p_reserve<>round(p_reserve,4)
 or p_fx<=0 or p_fx>10 or p_fx<>round(p_fx,8)
 or p_fx_date>(now() at time zone 'UTC')::date then return jsonb_build_object('ok',false,'reason','invalid');end if;
 select * into p from olivia_private.ai_gateway_policy where singleton for update;
 if not found then return jsonb_build_object('ok',false,'reason','unavailable');end if;
 if p.budget_version<>p_expected_version then return jsonb_build_object('ok',false,'reason','conflict');end if;
 select * into m from olivia_private.ai_budget_month(clock_timestamp());
 if p_enabled and m.unreserved>0 then return jsonb_build_object('ok',false,'reason','unreserved_history');end if;
 old_value:=jsonb_build_object('enabled',p.budget_enabled,'limit_eur',p.monthly_budget_eur,'reserve_eur',p.reserve_per_call_eur,'usd_to_eur',p.usd_to_eur,'fx_date',p.fx_date,'version',p.budget_version);
 new_value:=jsonb_build_object('enabled',p_enabled,'limit_eur',p_limit,'reserve_eur',p_reserve,'usd_to_eur',p_fx,'fx_date',p_fx_date,'version',p.budget_version+1);
 update olivia_private.ai_gateway_policy set budget_enabled=p_enabled,monthly_budget_eur=p_limit,reserve_per_call_eur=p_reserve,usd_to_eur=p_fx,fx_date=p_fx_date,budget_version=p.budget_version+1 where singleton;
 insert into olivia_private.ai_budget_audit(actor_id,old_policy,new_policy) values(p_actor,old_value,new_value);
 return jsonb_build_object('ok',true);
end $$;
revoke all on function olivia.ai_gateway_update_budget(uuid,boolean,numeric,numeric,numeric,date,integer) from public,anon,authenticated;
grant execute on function olivia.ai_gateway_update_budget(uuid,boolean,numeric,numeric,numeric,date,integer) to service_role;
