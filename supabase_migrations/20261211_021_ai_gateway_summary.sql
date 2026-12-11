-- Read-only operational snapshot. No user identifiers, prompt contents or credentials.
create or replace function olivia.ai_gateway_summary()
returns jsonb language sql stable security invoker set search_path='' as $$
 with bounds as (
   select now() as stamp, date_trunc('day',now() at time zone 'UTC') at time zone 'UTC' as day_start
 ), totals as (
   select count(*) as attempts, count(completed_at) as completed,
     count(*) filter(where http_status between 200 and 299) as successful,
     count(*) filter(where http_status in (402,429)) as quota_errors,
     count(*) filter(where input_tokens is not null and output_tokens is not null) as token_reports,
     sum(input_tokens) as input_tokens, sum(output_tokens) as output_tokens
   from olivia_private.ai_gateway_usage,bounds
   where requested_at>=day_start and requested_at<day_start+interval '24 hours'
 ), per_provider as (
   select p.provider,p.enabled,p.blocked_until,p.last_http_status,
     count(u.id) as attempts,count(u.completed_at) as completed,
     count(u.id) filter(where u.http_status between 200 and 299) as successful,
     count(u.id) filter(where u.http_status in (402,429)) as quota_errors,
     count(u.id) filter(where u.input_tokens is not null and u.output_tokens is not null) as token_reports,
     sum(u.input_tokens) as input_tokens,sum(u.output_tokens) as output_tokens
   from olivia_private.ai_gateway_providers p cross join bounds b
   left join olivia_private.ai_gateway_usage u on u.provider=p.provider and u.requested_at>=b.day_start and u.requested_at<b.day_start+interval '24 hours'
   group by p.provider,p.enabled,p.blocked_until,p.last_http_status
 )
 select jsonb_build_object('as_of',b.stamp,'day_start',b.day_start,'reset_at',b.day_start+interval '24 hours',
    'enabled',p.enabled,'daily_limit',p.daily_request_limit,'remaining',greatest(0,p.daily_request_limit-t.attempts),
    'totals',to_jsonb(t),'providers',(select jsonb_agg(to_jsonb(s) order by s.provider) from per_provider s))
 from bounds b cross join totals t cross join olivia_private.ai_gateway_policy p where p.singleton;
$$;
revoke all on function olivia.ai_gateway_summary() from public,anon,authenticated;
grant execute on function olivia.ai_gateway_summary() to service_role;
