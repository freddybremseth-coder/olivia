import {createClient} from '@supabase/supabase-js';
import type {IncomingMessage,ServerResponse} from 'node:http';
function send(res:ServerResponse,status:number,data:unknown){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
export default async function handler(req:IncomingMessage,res:ServerResponse){
 const origin=req.headers.origin,host=req.headers.host;
 if(origin){try{if(new URL(origin).host.toLowerCase()!==host?.toLowerCase())return send(res,403,{error:'Origin not allowed'})}catch{return send(res,403,{error:'Origin not allowed'})}}
 if(req.method!=='GET')return send(res,405,{error:'Method not allowed'});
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
  const summary=await sb.schema('olivia').rpc('ai_gateway_summary');
  const usage=summary.error||!summary.data?null:summary.data;
  const configured=(v:unknown)=>({configured:!!v,ok:false});
  return send(res,200,{usage,usage_available:!!usage,gemini:configured(process.env.GEMINI_API_KEY||process.env.GOOGLE_API_KEY||process.env.API_KEY),anthropic:configured(process.env.ANTHROPIC_API_KEY||process.env.CLAUDE_API_KEY),openai:configured(process.env.OPENAI_API_KEY)});
 }catch{return send(res,503,{error:'AI control unavailable'})}
}
