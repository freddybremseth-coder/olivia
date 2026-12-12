import {createClient} from '@supabase/supabase-js';
import type {IncomingMessage,ServerResponse} from 'node:http';
function send(res:ServerResponse,status:number,data:unknown){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
export default async function handler(req:IncomingMessage & {body?:unknown},res:ServerResponse){
 const origin=req.headers.origin,host=req.headers.host;
 if(origin){try{if(new URL(origin).host.toLowerCase()!==host?.toLowerCase())return send(res,403,{error:'Origin not allowed'})}catch{return send(res,403,{error:'Origin not allowed'})}}
 if(req.method!=='GET'&&req.method!=='POST')return send(res,405,{error:'Method not allowed'});
 const auth=req.headers.authorization;
 if(!auth||!/^Bearer [^\s]+$/.test(auth))return send(res,401,{error:'Login required'});
 const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return send(res,503,{error:'AI control unavailable'});
 try{
  if(new URL(url).origin!=='https://ereapsfcsqtdmzosgnnn.supabase.co')return send(res,503,{error:'AI control unavailable'});
  const sb=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const user=await sb.auth.getUser(auth.slice(7));
  if(user.error||!user.data.user)return send(res,401,{error:'Invalid login'});
  const profile=await sb.schema('olivia').from('user_profiles').select('role').eq('id',user.data.user.id).maybeSingle();
  if(profile.error)return send(res,503,{error:'AI control unavailable'});
  if(!['farmer','super_admin'].includes(profile.data?.role))return send(res,403,{error:'Farm access required'});
  const can_manage=profile.data?.role==='super_admin';
  if(req.method==='POST'){
   if(!can_manage)return send(res,403,{error:'Administrator required'});
   if(!/^application\/json(?:;|$)/i.test(String(req.headers['content-type']||'')))return send(res,415,{error:'JSON required'});
   let body:any;
   try{
    if(Number(req.headers['content-length']||0)>2048)return send(res,413,{error:'Request too large'});
    let raw:string;
    if(req.body!==undefined)raw=typeof req.body==='string'?req.body:Buffer.isBuffer(req.body)?req.body.toString('utf8'):JSON.stringify(req.body);
    else{const chunks:Buffer[]=[];let size=0;for await(const chunk of req){const part=Buffer.from(chunk);size+=part.length;if(size>2048)return send(res,413,{error:'Request too large'});chunks.push(part)}raw=Buffer.concat(chunks).toString('utf8')}
    if(Buffer.byteLength(raw)>2048)return send(res,413,{error:'Request too large'});
    body=JSON.parse(raw);
   }catch{return send(res,400,{error:'Invalid JSON'})}
   if(body&&typeof body==='object'&&!Array.isArray(body)&&body.action==='budget'){
    if(Object.keys(body).some(k=>!['action','enabled','limit_eur','reserve_eur','usd_to_eur','fx_date','expected_version'].includes(k))||
       typeof body.enabled!=='boolean'||typeof body.limit_eur!=='number'||!Number.isFinite(body.limit_eur)||body.limit_eur<0||body.limit_eur>100000||
       typeof body.reserve_eur!=='number'||!Number.isFinite(body.reserve_eur)||body.reserve_eur<=0||body.reserve_eur>100000||
       typeof body.usd_to_eur!=='number'||!Number.isFinite(body.usd_to_eur)||body.usd_to_eur<=0||body.usd_to_eur>10||
       typeof body.fx_date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(body.fx_date)||!Number.isSafeInteger(body.expected_version)||body.expected_version<0)
     return send(res,400,{error:'Invalid budget policy'});
    const result=await sb.schema('olivia').rpc('ai_gateway_update_budget',{p_actor:user.data.user.id,p_enabled:body.enabled,p_limit:body.limit_eur,p_reserve:body.reserve_eur,p_fx:body.usd_to_eur,p_fx_date:body.fx_date,p_expected_version:body.expected_version});
    if(result.error||!result.data)return send(res,503,{error:'Budget policy unavailable'});
    if(!result.data.ok)return send(res,result.data.reason==='conflict'||result.data.reason==='unreserved_history'?409:result.data.reason==='forbidden'?403:result.data.reason==='invalid'?400:503,{error:result.data.reason});
    return send(res,200,{ok:true});
   }
   if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['enabled','daily_limit','expected_enabled','expected_limit'].includes(k))||typeof body.enabled!=='boolean'||typeof body.expected_enabled!=='boolean'||!Number.isInteger(body.daily_limit)||body.daily_limit<0||body.daily_limit>10000||!Number.isInteger(body.expected_limit)||body.expected_limit<0||body.expected_limit>10000)return send(res,400,{error:'Invalid policy'});
   const result=await sb.schema('olivia').rpc('ai_gateway_update_policy',{p_actor:user.data.user.id,p_enabled:body.enabled,p_daily_limit:body.daily_limit,p_expected_enabled:body.expected_enabled,p_expected_limit:body.expected_limit});
   if(result.error||!result.data)return send(res,503,{error:'Policy unavailable'});
   if(!result.data.ok)return send(res,result.data.reason==='conflict'?409:result.data.reason==='forbidden'?403:result.data.reason==='invalid'?400:503,{error:result.data.reason});
   return send(res,200,{ok:true});
  }
  const summary=await sb.schema('olivia').rpc('ai_gateway_summary');
  const usage=summary.error||!summary.data?null:summary.data;
  const monthlyResult=await sb.schema('olivia').rpc('ai_gateway_monthly_summary');
  const modelResult=await sb.schema('olivia').rpc('ai_gateway_model_summary');
  const costResult=await sb.schema('olivia').rpc('ai_gateway_cost_summary');
  const monthly=monthlyResult.error||!monthlyResult.data?null:{...monthlyResult.data,models:modelResult.error||!modelResult.data?null:modelResult.data.models,cost:costResult.error||!costResult.data?null:costResult.data};
  const budgetResult=await sb.schema('olivia').rpc('ai_gateway_budget_summary');
  const budget=budgetResult.error||!budgetResult.data?null:budgetResult.data;
  const configured=(v:unknown)=>({configured:!!v,ok:false});
  return send(res,200,{usage,usage_available:!!usage,monthly,budget,can_manage,gemini:configured(process.env.GEMINI_API_KEY||process.env.GOOGLE_API_KEY||process.env.API_KEY),anthropic:configured(process.env.ANTHROPIC_API_KEY||process.env.CLAUDE_API_KEY),openai:configured(process.env.OPENAI_API_KEY)});
 }catch{return send(res,503,{error:'AI control unavailable'})}
}
