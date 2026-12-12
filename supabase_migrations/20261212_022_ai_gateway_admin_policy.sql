-- Privileged, audited change to the shared AI gateway policy. No quota reset.
create table if not exists olivia_private.ai_gateway_policy_audit (
 id uuid primary key default gen_random_uuid(),
 changed_at timestamptz not null default clock_timestamp(),
 actor_id uuid not null,
 old_enabled boolean not null,
 new_enabled boolean not null,
 old_daily_limit integer not null,
 new_daily_limit integer not null
);
alter table olivia_private.ai_gateway_policy_audit enable row level security;
revoke all on olivia_private.ai_gateway_policy_audit from public,anon,authenticated;
grant insert,select on olivia_private.ai_gateway_policy_audit to service_role;
create or replace function olivia.ai_gateway_update_policy(p_actor uuid,p_enabled boolean,p_daily_limit integer,p_expected_enabled boolean,p_expected_limit integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare current_policy olivia_private.ai_gateway_policy%rowtype;
begin
 if p_actor is null or not exists(select 1 from olivia.user_profiles p where p.id=p_actor and p.role='super_admin') then
   return jsonb_build_object('ok',false,'reason','forbidden');
 end if;
 if p_enabled is null or p_daily_limit is null or p_daily_limit not between 0 and 10000 or p_expected_enabled is null or p_expected_limit is null then
   return jsonb_build_object('ok',false,'reason','invalid');
 end if;
 select * into current_policy from olivia_private.ai_gateway_policy where singleton for update;
 if not found then return jsonb_build_object('ok',false,'reason','unavailable'); end if;
 if current_policy.enabled is distinct from p_expected_enabled or current_policy.daily_request_limit is distinct from p_expected_limit then
   return jsonb_build_object('ok',false,'reason','conflict');
 end if;
 if current_policy.enabled is distinct from p_enabled or current_policy.daily_request_limit is distinct from p_daily_limit then
   update olivia_private.ai_gateway_policy set enabled=p_enabled,daily_request_limit=p_daily_limit where singleton;
   insert into olivia_private.ai_gateway_policy_audit(actor_id,old_enabled,new_enabled,old_daily_limit,new_daily_limit)
     values(p_actor,current_policy.enabled,p_enabled,current_policy.daily_request_limit,p_daily_limit);
 end if;
 return jsonb_build_object('ok',true);
end;
$$;
revoke all on function olivia.ai_gateway_update_policy(uuid,boolean,integer,boolean,integer) from public,anon,authenticated;
grant execute on function olivia.ai_gateway_update_policy(uuid,boolean,integer,boolean,integer) to service_role;
