// Shared Olivia-only edge authorization and accounting. Never log document contents.
export type Provider='openai'|'claude'|'gemini';
export type EdgeSource='olivia-vision'|'olivia-farm-scan'|'olivia-expense-scan';
export type Context={source:EdgeSource;userId:string;adminHeaders:Record<string,string>;origin:string};
export class GatewayError extends Error{constructor(public status:number,message:string){super(message)}}
const ROOT='https://ereapsfcsqtdmzosgnnn.supabase.co';
const MAX_BODY=20*1024*1024;
const MAX_IMAGE=3_000_000;
const providerUrls:Record<Provider,string>={
 openai:'https://api.openai.com/v1/chat/completions',
 claude:'https://api.anthropic.com/v1/messages',
 gemini:'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'
};
export async function authorize(req:Request,source:EdgeSource):Promise<Context>{
 const auth=req.headers.get('authorization')||'';
 if(!/^Bearer [^\s]+$/.test(auth))throw new GatewayError(401,'Login required');
 const root=Deno.env.get('SUPABASE_URL')||'';
 const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
 if(!key||root.replace(/\/$/,'')!==ROOT)throw new GatewayError(503,'AI control unavailable');
 const adminHeaders={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json','Accept-Profile':'olivia','Content-Profile':'olivia'};
 const user=await fetch(ROOT+'/auth/v1/user',{headers:{apikey:key,Authorization:auth},redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!user.ok)throw new GatewayError(user.status===401||user.status===403?401:503,'Login validation failed');
 const data=await user.json();
 if(typeof data.id!=='string'||!/^[a-f0-9-]{36}$/i.test(data.id))throw new GatewayError(401,'Invalid login');
 const profile=await fetch(ROOT+'/rest/v1/user_profiles?select=role&id=eq.'+encodeURIComponent(data.id),{headers:adminHeaders,redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!profile.ok)throw new GatewayError(503,'Farm access unavailable');
 const rows=await profile.json();
 if(!Array.isArray(rows)||!['farmer','super_admin'].includes(rows[0]?.role))throw new GatewayError(403,'Farm access required');
 return{source,userId:data.id,adminHeaders,origin:ROOT};
}
export function providers(mode:unknown,available:Provider[],preferClaude=false):Provider[]{
 if(mode!==undefined&&!['auto','off','openai','claude','gemini'].includes(String(mode)))throw new GatewayError(400,'Invalid AI mode');
 if(mode==='off')throw new GatewayError(503,'Valgfri AI er deaktivert');
 const order:Provider[]=mode===undefined||mode==='auto'?(preferClaude?['claude','openai']:['openai','claude']):[mode as Provider];
 const selected=order.filter(p=>available.includes(p));
 if(!selected.length)throw new GatewayError(422,'Valgt AI-leverandør støtter ikke denne dokumenttypen');
 return selected;
}
export async function readBounded(stream:ReadableStream<Uint8Array>|null,max:number):Promise<Uint8Array>{
 if(!stream)throw new GatewayError(400,'Missing body');
 const reader=stream.getReader();const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new GatewayError(413,'Dokumentet er for stort')};chunks.push(value)}}
 finally{reader.releaseLock()}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength}return bytes;
}
export async function readJson(req:Request){
 if(Number(req.headers.get('content-length'))>MAX_BODY)throw new GatewayError(413,'Dokumentet er for stort');
 const raw=await readBounded(req.body,MAX_BODY);
 let data:any;try{data=JSON.parse(new TextDecoder().decode(raw))}catch{throw new GatewayError(400,'Invalid JSON')}
 if(!data||typeof data!=='object'||Array.isArray(data))throw new GatewayError(400,'Invalid body');
 return data;
}
export function validImageMime(mime:string){return ['image/jpeg','image/png','image/webp','image/gif'].includes(mime)}
export function validateDocument(file:string|null,mime:string|null){
 if(!file)return;
 if(!mime||!(mime==='application/pdf'||validImageMime(mime)))throw new GatewayError(422,'Filtypen støttes ikke for AI-skanning');
 if(file.length>MAX_BODY||! /^[A-Za-z0-9+/]+={0,2}$/.test(file))throw new GatewayError(400,'Ugyldige eller for store fildata');
}
export async function referenceImage(raw:string):Promise<{bytes:Uint8Array;mime:string}>{
 let u:URL;try{u=new URL(raw)}catch{throw new GatewayError(400,'Invalid reference URL')}
 if(u.origin!==ROOT||u.username||u.password||!u.pathname.startsWith('/storage/v1/object/public/olivia-field-observations/'))throw new GatewayError(400,'Referansebildet må ligge i gårdens bildearkiv');
 const res=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw new GatewayError(422,'Referansebildet kunne ikke hentes');
 const mime=(res.headers.get('content-type')||'').split(';')[0];
 if(!validImageMime(mime))throw new GatewayError(422,'Ugyldig referansebilde');
 if(Number(res.headers.get('content-length'))>MAX_IMAGE)throw new GatewayError(413,'Referansebildet er for stort');
 return{bytes:await readBounded(res.body,MAX_IMAGE),mime};
}
async function rpc(ctx:Context,name:'ai_gateway_reserve_model'|'ai_gateway_complete_model',body:unknown){
 const res=await fetch(ctx.origin+'/rest/v1/rpc/'+name,{method:'POST',headers:ctx.adminHeaders,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw new GatewayError(503,'AI control unavailable');
 return await res.json();
}
const token=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:null;
function billingMetadata(provider:Provider,data:any){
 const u=provider==='gemini'?data?.usageMetadata:data?.usage;
 const safe=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:null;
 const model=provider==='gemini'?data?.modelVersion:data?.model;
 const fields:Record<string,unknown>=provider==='openai'?{
 cached_input_tokens:u?.prompt_tokens_details?.cached_tokens,
 reasoning_tokens:u?.completion_tokens_details?.reasoning_tokens,
 audio_input_tokens:u?.prompt_tokens_details?.audio_tokens,
 audio_output_tokens:u?.completion_tokens_details?.audio_tokens,
 accepted_prediction_tokens:u?.completion_tokens_details?.accepted_prediction_tokens,
 rejected_prediction_tokens:u?.completion_tokens_details?.rejected_prediction_tokens,total_tokens:u?.total_tokens
 }:provider==='claude'?{
 cache_creation_input_tokens:u?.cache_creation_input_tokens,cache_read_input_tokens:u?.cache_read_input_tokens,
 cache_creation_5m_tokens:u?.cache_creation?.ephemeral_5m_input_tokens,cache_creation_1h_tokens:u?.cache_creation?.ephemeral_1h_input_tokens
 }:{
 cached_input_tokens:u?.cachedContentTokenCount,thoughts_tokens:u?.thoughtsTokenCount,tool_use_prompt_tokens:u?.toolUsePromptTokenCount,total_tokens:u?.totalTokenCount
 };
 const details=Object.fromEntries(Object.entries(fields).filter(([,n])=>safe(n)!==null));
 return {reported_model:typeof model==='string'&&model.length<=128&&/^[A-Za-z0-9._:/-]+$/.test(model)?model:null,token_details:Object.keys(details).length?details:null};
}
export async function meteredFetch(ctx:Context,provider:Provider,url:string,init:RequestInit):Promise<Response>{
 // Fixed upstream destination; credentials already supplied by provider adapter.
 const upstream=new URL(url);
 if(upstream.origin+upstream.pathname!==providerUrls[provider])throw new GatewayError(400,'Unsupported provider route');
 let model:string;
 try{model=provider==='gemini'?'gemini-3.5-flash-lite':JSON.parse(String(init.body)).model;if(typeof model!=='string')throw Error('Missing model')}catch{throw new GatewayError(400,'Invalid model')}
 const r=await rpc(ctx,'ai_gateway_reserve_model',{p_user_id:ctx.userId,p_provider:provider,p_model:model,p_source:ctx.source});
 if(r?.allowed!==true||typeof r.request_id!=='string'){
  if(r?.reason==='forbidden')throw new GatewayError(403,'Farm access required');
  if(r?.reason==='disabled')throw new GatewayError(503,'AI disabled');
  if(r?.reason==='cooldown'||r?.reason==='daily_limit')throw new GatewayError(429,'AI request limit reached');
  throw new GatewayError(503,'AI control unavailable');
 }
 let status=502,raw='',retry:number|null=null,usage:any=null,data:any=null;
 try{
  const res=await fetch(url,{...init,redirect:'error',signal:AbortSignal.timeout(45000)});
  status=res.status;
  const h=res.headers.get('retry-after');if(h){const n=Number(h);retry=Number.isFinite(n)?Math.ceil(n):Math.ceil((Date.parse(h)-Date.now())/1000);if(!Number.isFinite(retry))retry=null;else retry=Math.max(0,Math.min(86400,retry))}
  raw=await res.text();
  try{data=JSON.parse(raw);usage=provider==='gemini'?data.usageMetadata:data.usage}catch{if(res.ok)status=502}
 }catch{status=502}
 const input=token(provider==='openai'?usage?.prompt_tokens:provider==='claude'?usage?.input_tokens:usage?.promptTokenCount);
 const output=token(provider==='openai'?usage?.completion_tokens:provider==='claude'?usage?.output_tokens:usage?.candidatesTokenCount);
 const billing=billingMetadata(provider,data);
 try{const result=await rpc(ctx,'ai_gateway_complete_model',{p_request_id:r.request_id,p_status:status,p_input_tokens:input,p_output_tokens:output,p_retry_seconds:retry,p_reported_model:billing.reported_model,p_token_details:billing.token_details});if(result!==true)throw Error('Missing outcome')}
 catch{console.error('[olivia-edge-ai] outcome accounting failed',provider);throw new GatewayError(503,'AI outcome could not be recorded')}
 // Return sanitized errors instead of provider payloads.
 if(status<200||status>=300)return new Response(JSON.stringify({error:'Provider unavailable'}),{status:status>=400&&status<=599?status:502,headers:{'Content-Type':'application/json'}});
 return new Response(raw,{status,headers:{'Content-Type':'application/json'}});
}
export function errorStatus(e:unknown){return e instanceof GatewayError?e.status:502}
export function errorMessage(e:unknown){return e instanceof GatewayError?e.message:'AI-analyse utilgjengelig. Dokumentet må kontrolleres manuelt.'}
