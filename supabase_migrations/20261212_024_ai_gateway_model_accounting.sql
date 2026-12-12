-- Additive model-level metering; old clients remain compatible until deployment.
alter table olivia_private.ai_gateway_usage add column if not exists requested_model text;
alter table olivia_private.ai_gateway_usage add column if not exists reported_model text;
alter table olivia_private.ai_gateway_usage add column if not exists request_source text;
alter table olivia_private.ai_gateway_usage add column if not exists token_details jsonb;

create or replace function olivia.ai_gateway_reserve_model(p_user_id uuid,p_provider text,p_model text,p_source text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
 if p_source is null or p_source not in ('vercel','olivia-vision','olivia-farm-scan','olivia-expense-scan')
 or p_model is null or not (
 (p_provider='openai' and p_model='gpt-4o-mini') or
 (p_provider='claude' and p_model in ('claude-sonnet-4-5-20250929','claude-3-5-sonnet-20241022','claude-3-5-haiku-20241022','claude-3-haiku-20240307')) or
 (p_provider='gemini' and p_model='gemini-2.5-flash')
 ) then return jsonb_build_object('allowed',false,'reason','invalid'); end if;
 result:=olivia.ai_gateway_reserve(p_user_id,p_provider);
 if result->>'allowed'='true' then
 update olivia_private.ai_gateway_usage set requested_model=p_model,request_source=p_source where id=(result->>'request_id')::uuid;
 end if;
 return result;
end $$;
revoke all on function olivia.ai_gateway_reserve_model(uuid,text,text,text) from public,anon,authenticated;
grant execute on function olivia.ai_gateway_reserve_model(uuid,text,text,text) to service_role;

create or replace function olivia.ai_gateway_complete_model(p_request_id uuid,p_status integer,p_input_tokens bigint,p_output_tokens bigint,p_retry_seconds integer,p_reported_model text,p_token_details jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare ok boolean; item record;
begin
 -- Only narrowly scoped numeric metadata; no raw response, prompt, or image.
 if p_reported_model is not null and (length(p_reported_model)>128 or p_reported_model !~ '^[A-Za-z0-9._:/-]+$') then return false; end if;
 if p_token_details is not null then
 if jsonb_typeof(p_token_details)<>'object' then return false; end if;
 for item in select key,value from jsonb_each(p_token_details) loop
 if item.key not in ('cached_input_tokens','cache_creation_input_tokens','cache_read_input_tokens','cache_creation_5m_tokens','cache_creation_1h_tokens','reasoning_tokens','thoughts_tokens','tool_use_prompt_tokens','total_tokens','audio_input_tokens','audio_output_tokens','accepted_prediction_tokens','rejected_prediction_tokens') or jsonb_typeof(item.value)<>'number' then return false; end if;
 if (item.value::text)::numeric<0 or (item.value::text)::numeric>9007199254740991 or trunc((item.value::text)::numeric)<>(item.value::text)::numeric then return false; end if;
 end loop;
 end if;
 ok:=olivia.ai_gateway_complete(p_request_id,p_status,p_input_tokens,p_output_tokens,p_retry_seconds);
 if not ok then return false; end if;
 update olivia_private.ai_gateway_usage set reported_model=p_reported_model,token_details=p_token_details where id=p_request_id;
 return true;
end $$;
revoke all on function olivia.ai_gateway_complete_model(uuid,integer,bigint,bigint,integer,text,jsonb) from public,anon,authenticated;
grant execute on function olivia.ai_gateway_complete_model(uuid,integer,bigint,bigint,integer,text,jsonb) to service_role;

create or replace function olivia.ai_gateway_model_summary()
returns jsonb language sql stable security invoker set search_path='' as $$
 with bounds as (
 select now() as stamp,date_trunc('month',now() at time zone 'UTC') at time zone 'UTC' as month_start,
 (date_trunc('month',now() at time zone 'UTC')+interval '1 month') at time zone 'UTC' as month_end
 ), grouped as (
 select provider,requested_model,reported_model,request_source,
 count(*) as attempts,count(completed_at) as completed,
 count(*) filter(where input_tokens is not null and output_tokens is not null) as token_reports,
 sum(input_tokens) as input_tokens,sum(output_tokens) as output_tokens
 from olivia_private.ai_gateway_usage,bounds
 where requested_at>=month_start and requested_at<month_end group by provider,requested_model,reported_model,request_source
 )
 select jsonb_build_object('as_of',stamp,'month_start',month_start,'month_end',month_end,
 'models',(select coalesce(jsonb_agg(to_jsonb(g) order by g.provider,g.requested_model,g.request_source,g.reported_model),'[]'::jsonb) from grouped g))
 from bounds;
$$;
revoke all on function olivia.ai_gateway_model_summary() from public,anon,authenticated;
grant execute on function olivia.ai_gateway_model_summary() to service_role;
