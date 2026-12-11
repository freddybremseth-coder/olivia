-- Server-only AI quota reservation and outcome accounting.
-- 100 aggregate attempts per UTC day is an initial configurable request cap, not a monetary cap.
create table if not exists olivia_private.ai_gateway_policy (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default true,
  daily_request_limit integer not null default 100 check(daily_request_limit between 0 and 10000)
);
insert into olivia_private.ai_gateway_policy(singleton) values(true) on conflict do nothing;
create table if not exists olivia_private.ai_gateway_providers (
  provider text primary key check(provider in ('openai','claude','gemini')),
  enabled boolean not null default true,
  blocked_until timestamptz,
  last_http_status integer
);
insert into olivia_private.ai_gateway_providers(provider) values('openai'),('claude'),('gemini') on conflict do nothing;
create table if not exists olivia_private.ai_gateway_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  provider text not null references olivia_private.ai_gateway_providers(provider),
  requested_at timestamptz not null default clock_timestamp(),
  completed_at timestamptz,
  http_status integer check(http_status between 100 and 599),
  input_tokens bigint check(input_tokens>=0),
  output_tokens bigint check(output_tokens>=0)
);
create index if not exists ai_gateway_usage_requested_at_idx on olivia_private.ai_gateway_usage(requested_at);
alter table olivia_private.ai_gateway_policy enable row level security;
alter table olivia_private.ai_gateway_providers enable row level security;
alter table olivia_private.ai_gateway_usage enable row level security;
revoke all on olivia_private.ai_gateway_policy,olivia_private.ai_gateway_providers,olivia_private.ai_gateway_usage from public,anon,authenticated;
grant select,update on olivia_private.ai_gateway_policy,olivia_private.ai_gateway_providers to service_role;
grant select,insert,update on olivia_private.ai_gateway_usage to service_role;

create or replace function olivia.ai_gateway_reserve(p_user_id uuid,p_provider text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare policy olivia_private.ai_gateway_policy%rowtype;
  provider_row olivia_private.ai_gateway_providers%rowtype;
  stamp timestamptz; day_start timestamptz; used bigint; request_id uuid;
begin
  if p_user_id is null or not exists(select 1 from olivia.user_profiles p where p.id=p_user_id and p.role in ('farmer','super_admin')) then
    return jsonb_build_object('allowed',false,'reason','forbidden');
  end if;
  select * into policy from olivia_private.ai_gateway_policy where singleton for update;
  if not found or not policy.enabled then return jsonb_build_object('allowed',false,'reason','disabled'); end if;
  select * into provider_row from olivia_private.ai_gateway_providers where provider=p_provider;
  if not found or not provider_row.enabled then return jsonb_build_object('allowed',false,'reason','disabled'); end if;
  stamp:=clock_timestamp();
  if provider_row.blocked_until>stamp then return jsonb_build_object('allowed',false,'reason','cooldown','retry_at',provider_row.blocked_until); end if;
  day_start:=date_trunc('day',stamp at time zone 'UTC') at time zone 'UTC';
  select count(*) into used from olivia_private.ai_gateway_usage where requested_at>=day_start;
  if used>=policy.daily_request_limit then return jsonb_build_object('allowed',false,'reason','daily_limit','retry_at',day_start+interval '24 hours'); end if;
  insert into olivia_private.ai_gateway_usage(user_id,provider,requested_at) values(p_user_id,p_provider,stamp) returning id into request_id;
  return jsonb_build_object('allowed',true,'request_id',request_id,'used_today',used+1,'daily_limit',policy.daily_request_limit);
end;
$$;
revoke all on function olivia.ai_gateway_reserve(uuid,text) from public,anon,authenticated;
grant execute on function olivia.ai_gateway_reserve(uuid,text) to service_role;

create or replace function olivia.ai_gateway_complete(p_request_id uuid,p_status integer,p_input_tokens bigint default null,p_output_tokens bigint default null,p_retry_seconds integer default null)
returns boolean language plpgsql security invoker set search_path='' as $$
declare completed_provider text; stamp timestamptz:=clock_timestamp();
begin
  if p_status is null or p_status not between 100 and 599 or p_input_tokens<0 or p_output_tokens<0 then return false; end if;
  perform 1 from olivia_private.ai_gateway_policy where singleton for update;
  update olivia_private.ai_gateway_usage set completed_at=stamp,http_status=p_status,input_tokens=p_input_tokens,output_tokens=p_output_tokens where id=p_request_id and completed_at is null returning provider into completed_provider;
  if not found then return false; end if;
  update olivia_private.ai_gateway_providers set last_http_status=p_status,
    blocked_until=case when p_status in (402,429) then greatest(coalesce(blocked_until,stamp),stamp+make_interval(secs=>least(86400,greatest(900,coalesce(p_retry_seconds,900))))) else blocked_until end
    where provider=completed_provider;
  return true;
end;
$$;
revoke all on function olivia.ai_gateway_complete(uuid,integer,bigint,bigint,integer) from public,anon,authenticated;
grant execute on function olivia.ai_gateway_complete(uuid,integer,bigint,bigint,integer) to service_role;
