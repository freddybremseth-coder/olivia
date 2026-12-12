-- Expand the metering allowlist before rolling out updated provider adapters.
create or replace function olivia.ai_gateway_reserve_model(p_user_id uuid,p_provider text,p_model text,p_source text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
 if p_source is null or p_source not in ('vercel','olivia-vision','olivia-farm-scan','olivia-expense-scan')
 or p_provider is null or p_model is null or not (
 (p_provider='openai' and p_model in ('gpt-4o-mini','gpt-6-luna')) or
 (p_provider='claude' and p_model in ('claude-sonnet-4-5-20250929','claude-3-5-sonnet-20241022','claude-3-5-haiku-20241022','claude-3-haiku-20240307','claude-sonnet-5-5')) or
 (p_provider='gemini' and p_model in ('gemini-2.5-flash','gemini-3.5-flash-lite'))
 ) then return jsonb_build_object('allowed',false,'reason','invalid'); end if;
 result:=olivia.ai_gateway_reserve(p_user_id,p_provider);
 if result->>'allowed'='true' then
 update olivia_private.ai_gateway_usage set requested_model=p_model,request_source=p_source where id=(result->>'request_id')::uuid;
 end if;
 return result;
end $$;
revoke all on function olivia.ai_gateway_reserve_model(uuid,text,text,text) from public,anon,authenticated;
grant execute on function olivia.ai_gateway_reserve_model(uuid,text,text,text) to service_role;

