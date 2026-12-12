create or replace function olivia.ai_gateway_monthly_summary()
returns jsonb language sql stable security invoker set search_path='' as $$
 with bounds as (
 select now() as stamp,date_trunc('month',now() at time zone 'UTC') at time zone 'UTC' as month_start,
 (date_trunc('month',now() at time zone 'UTC')+interval '1 month') at time zone 'UTC' as month_end
 ), daily as (
 select (u.requested_at at time zone 'UTC')::date as day,count(*) as attempts,count(*) filter(where u.http_status between 200 and 299) as successful
 from olivia_private.ai_gateway_usage u cross join bounds b where u.requested_at>=b.month_start and u.requested_at<b.month_end group by 1
 ), providers as (
 select p.provider,count(u.id) as attempts,count(u.completed_at) as completed,
 count(u.id) filter(where u.http_status between 200 and 299) as successful,
 count(u.id) filter(where u.http_status in(402,429)) as quota_errors,
 count(u.id) filter(where u.input_tokens is not null and u.output_tokens is not null) as token_reports,
 sum(u.input_tokens) as input_tokens,sum(u.output_tokens) as output_tokens
 from olivia_private.ai_gateway_providers p cross join bounds b left join olivia_private.ai_gateway_usage u on u.provider=p.provider and u.requested_at>=b.month_start and u.requested_at<b.month_end group by p.provider
 )
 select jsonb_build_object('as_of',b.stamp,'month_start',b.month_start,'month_end',b.month_end,
 'providers',(select coalesce(jsonb_agg(to_jsonb(p) order by p.provider),'[]'::jsonb) from providers p),
 'daily',(select coalesce(jsonb_agg(to_jsonb(d) order by d.day),'[]'::jsonb) from daily d))
 from bounds b;
$$;
revoke all on function olivia.ai_gateway_monthly_summary() from public,anon,authenticated;
grant execute on function olivia.ai_gateway_monthly_summary() to service_role;
