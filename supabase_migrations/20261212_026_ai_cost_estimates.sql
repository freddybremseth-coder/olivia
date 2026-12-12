-- Standard USD list-price estimates, versioned and captured once at completion.
-- This is NOT a provider invoice or a hard budget. Unknown usage stays NULL.
alter table olivia_private.ai_gateway_usage add column if not exists estimated_cost_usd numeric check(estimated_cost_usd>=0);
alter table olivia_private.ai_gateway_usage add column if not exists estimate_rate_version text;

create or replace function olivia_private.estimate_ai_cost_usd_20261212(
 p_provider text,p_model text,p_input bigint,p_output bigint,p_details jsonb)
returns numeric language plpgsql immutable security invoker set search_path='' as $$
declare d jsonb:=coalesce(p_details,'{}'::jsonb);
 cached numeric; created numeric; read_cache numeric; c5 numeric; c60 numeric; thoughts numeric;
 input_rate numeric; output_rate numeric; cache_rate numeric;
begin
 if p_input is null or p_output is null or p_input<0 or p_output<0 or jsonb_typeof(d)<>'object' then return null;end if;
 if exists(select 1 from jsonb_each(d) x where jsonb_typeof(x.value)<>'number') then return null;end if;
 if exists(select 1 from jsonb_each(d) x where (x.value::text)::numeric<0 or trunc((x.value::text)::numeric)<>(x.value::text)::numeric) then return null;end if;
 cached:=coalesce((d->>'cached_input_tokens')::numeric,0);
 if cached>p_input then return null;end if;
 if p_provider='openai' and p_model='gpt-6-luna' then
   if coalesce((d->>'audio_input_tokens')::numeric,0)>0 or coalesce((d->>'audio_output_tokens')::numeric,0)>0 or coalesce((d->>'reasoning_tokens')::numeric,0)>p_output then return null;end if;
   if d?'total_tokens' and (d->>'total_tokens')::numeric<>p_input::numeric+p_output::numeric then return null;end if;
   -- Cache writes are not reported by current gateway; base estimate excludes that premium.
   input_rate:=case when p_input>272000 then 0.20 else 0.10 end;
   cache_rate:=case when p_input>272000 then 0.02 else 0.01 end;
   output_rate:=case when p_input>272000 then 0.75 else 0.50 end;
   return ((p_input-cached)*input_rate+cached*cache_rate+p_output*output_rate)/1000000;
 elsif p_provider='claude' and p_model='claude-sonnet-5-5' then
   created:=coalesce((d->>'cache_creation_input_tokens')::numeric,0);
   read_cache:=coalesce((d->>'cache_read_input_tokens')::numeric,0);
   c5:=coalesce((d->>'cache_creation_5m_tokens')::numeric,0);
   c60:=coalesce((d->>'cache_creation_1h_tokens')::numeric,0);
   -- Refuse unknown cache write duration rather than silently understate expense.
   if created<>c5+c60 then return null;end if;
   return (p_input*2+p_output*10+read_cache*0.10+c5*2.50+c60*4)/1000000;
 elsif p_provider='gemini' and p_model='gemini-3.5-flash-lite' then
   thoughts:=coalesce((d->>'thoughts_tokens')::numeric,0);
   if coalesce((d->>'tool_use_prompt_tokens')::numeric,0)>0 then return null;end if;
   -- Require the total to reconcile candidate and thinking tokens.
   if not(d?'total_tokens') or (d->>'total_tokens')::numeric<>p_input::numeric+p_output::numeric+thoughts then return null;end if;
   return ((p_input-cached)*0.30+cached*0.03+(p_output+thoughts)*2.50)/1000000;
 end if;
 return null;
end $$;
revoke all on function olivia_private.estimate_ai_cost_usd_20261212(text,text,bigint,bigint,jsonb) from public,anon,authenticated;
grant execute on function olivia_private.estimate_ai_cost_usd_20261212(text,text,bigint,bigint,jsonb) to service_role;

create or replace function olivia_private.capture_ai_cost_estimate()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.estimate_rate_version is not null then
   new.estimated_cost_usd:=old.estimated_cost_usd;new.estimate_rate_version:=old.estimate_rate_version;return new;
 end if;
 if new.completed_at is not null and new.requested_at>=timestamptz '2026-12-12 00:00:00+00' and new.requested_model is not null then
   new.estimate_rate_version:='standard-usd-2026-12-12';
   if new.http_status between 200 and 299 and new.requested_model=new.reported_model then
     new.estimated_cost_usd:=olivia_private.estimate_ai_cost_usd_20261212(new.provider,new.reported_model,new.input_tokens,new.output_tokens,new.token_details);
   else new.estimated_cost_usd:=null;end if;
 end if;
 return new;
end $$;
revoke all on function olivia_private.capture_ai_cost_estimate() from public,anon,authenticated;
grant execute on function olivia_private.capture_ai_cost_estimate() to service_role;
drop trigger if exists ai_gateway_capture_cost_estimate on olivia_private.ai_gateway_usage;
create trigger ai_gateway_capture_cost_estimate before update of reported_model,token_details on olivia_private.ai_gateway_usage for each row execute function olivia_private.capture_ai_cost_estimate();

create or replace function olivia.ai_gateway_cost_summary()
returns jsonb language sql stable security invoker set search_path='' as $$
 with bounds as (
 select now() as stamp,date_trunc('month',now() at time zone 'UTC') at time zone 'UTC' as month_start,
 (date_trunc('month',now() at time zone 'UTC')+interval '1 month') at time zone 'UTC' as month_end
 ), rows as (
 select u.* from olivia_private.ai_gateway_usage u,bounds b where u.requested_at>=b.month_start and u.requested_at<b.month_end
 ), totals as (
 select count(*) as attempts,count(estimated_cost_usd) as estimated,
 count(*) filter(where completed_at is null) as pending,
 count(*) filter(where completed_at is not null and estimated_cost_usd is null) as unpriced,
 sum(estimated_cost_usd) as estimated_usd from rows
 ), grouped as (
 select provider,request_source,estimate_rate_version,count(*) as attempts,count(estimated_cost_usd) as estimated,sum(estimated_cost_usd) as estimated_usd
 from rows group by provider,request_source,estimate_rate_version
 )
 select jsonb_build_object('as_of',b.stamp,'month_start',b.month_start,'month_end',b.month_end,
 'currency','USD','totals',to_jsonb(t),
 'groups',(select coalesce(jsonb_agg(to_jsonb(g) order by g.provider,g.request_source,g.estimate_rate_version),'[]'::jsonb) from grouped g))
 from bounds b cross join totals t;
$$;
revoke all on function olivia.ai_gateway_cost_summary() from public,anon,authenticated;
grant execute on function olivia.ai_gateway_cost_summary() to service_role;
