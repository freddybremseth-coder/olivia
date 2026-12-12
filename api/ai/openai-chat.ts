// GENERATED from server/aiGateway.ts; do not edit directly.
import {createClient} from '@supabase/supabase-js';
import type {IncomingMessage,ServerResponse} from 'node:http';
type Provider='openai'|'claude'|'gemini';
const MAX_BYTES=4*1024*1024;
const MAX_OUTPUT=4096;
const configs={
 openai:{path:'/v1/chat/completions',url:'https://api.openai.com/v1/chat/completions',models:['gpt-4o-mini','gpt-6-luna'],key:()=>process.env.OPENAI_API_KEY},
 claude:{path:'/v1/messages',url:'https://api.anthropic.com/v1/messages',models:['claude-sonnet-5-5','claude-sonnet-4-5-20250929','claude-3-5-sonnet-20241022','claude-3-5-haiku-20241022','claude-3-haiku-20240307'],key:()=>process.env.ANTHROPIC_API_KEY||process.env.CLAUDE_API_KEY},
 gemini:{path:'/v1beta/models/gemini-2.5-flash:generateContent',url:'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',models:['gemini-3.5-flash-lite'],key:()=>process.env.GEMINI_API_KEY||process.env.GOOGLE_API_KEY||process.env.API_KEY}
};
function send(res:ServerResponse,status:number,body:unknown){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body))}
const fail=(res:ServerResponse,status:number,message:string)=>send(res,status,{error:{message}});
function header(value:string|string[]|undefined){return Array.isArray(value)?value[0]||'':value||''}
async function readJson(req:IncomingMessage & {body?:unknown}):Promise<any>{
 if(Number(header(req.headers['content-length']))>MAX_BYTES)throw Error('size');
 if(req.body!==undefined){const raw=typeof req.body==='string'?req.body:Buffer.isBuffer(req.body)?req.body.toString('utf8'):JSON.stringify(req.body);if(Buffer.byteLength(raw)>MAX_BYTES)throw Error('size');return JSON.parse(raw)}
 const chunks:Buffer[]=[];let size=0;
 for await(const chunk of req){const b=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);size+=b.length;if(size>MAX_BYTES)throw Error('size');chunks.push(b)}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function normalizeRequest(provider:Provider,body:any){
 if(!body||typeof body!=='object'||Array.isArray(body)||body.stream===true)throw Error('Invalid request');
 const bounded=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0?Math.min(n,MAX_OUTPUT):MAX_OUTPUT;
 if(provider==='gemini'){
   if(!Array.isArray(body.contents)||!body.contents.length||body.tools||body.toolConfig||body.cachedContent)throw Error('Unsupported request');
   return {contents:body.contents,generationConfig:{maxOutputTokens:bounded(body.generationConfig?.maxOutputTokens),...(body.generationConfig?.responseMimeType==='application/json'?{responseMimeType:'application/json'}:{})}};
 }
 if(!configs[provider].models.includes(body.model)||!Array.isArray(body.messages)||!body.messages.length||body.tools||body.functions)throw Error('Unsupported model or request');
 if(provider==='claude')return {model:'claude-sonnet-5-5',messages:body.messages,max_tokens:bounded(body.max_tokens),thinking:{type:'between_tools'},output_config:{effort:'low'}};
 return {model:'gpt-6-luna',messages:body.messages,max_completion_tokens:bounded(body.max_completion_tokens??body.max_tokens),reasoning_effort:'none',...(body.response_format?.type==='json_object'?{response_format:{type:'json_object'}}:{})};
}
export function tokenUsage(provider:Provider,data:any){
 const u=provider==='gemini'?data?.usageMetadata:data?.usage;
 const safe=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:null;
 return {input:safe(provider==='gemini'?u?.promptTokenCount:provider==='openai'?u?.prompt_tokens:u?.input_tokens),output:safe(provider==='gemini'?u?.candidatesTokenCount:provider==='openai'?u?.completion_tokens:u?.output_tokens)};
}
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
async function guardedAiProxy(provider:Provider,req:IncomingMessage & {url?:string;body?:unknown},res:ServerResponse){
 const origin=header(req.headers.origin),host=header(req.headers.host);
 if(origin){try{if(new URL(origin).host.toLowerCase()!==host.toLowerCase())return fail(res,403,'Origin not allowed')}catch{return fail(res,403,'Origin not allowed')}}
 if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization, anthropic-version, x-goog-api-key','Cache-Control':'no-store'});return res.end()}
 if(req.method!=='POST')return fail(res,405,'Only POST is allowed');
 const config=configs[provider],prefix='/api/ai/'+(provider==='claude'?'anthropic':provider);
 const path=(req.url||'').split('?')[0];
 const alias=provider==='openai'?'/api/ai/openai-chat':provider==='claude'?'/api/ai/anthropic-messages':'/api/ai/gemini-vision';
 const modernGeminiPath=provider==='gemini'&&path===prefix+'/v1beta/models/gemini-3.5-flash-lite:generateContent';
 if(path!==prefix+config.path&&path!==alias&&!modernGeminiPath)return fail(res,404,'Unsupported AI endpoint');
 const bearer=header(req.headers.authorization);
 if(!/^Bearer [^\s]+$/.test(bearer))return fail(res,401,'Login required');
 const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL;
 const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!serviceKey)return fail(res,503,'AI control unavailable');
 try{if(new URL(url).origin!=='https://ereapsfcsqtdmzosgnnn.supabase.co')return fail(res,503,'AI control unavailable')}catch{return fail(res,503,'AI control unavailable')}
 const key=config.key();if(!key)return fail(res,503,'AI provider not configured');
 let body:any;
 try{body=normalizeRequest(provider,await readJson(req))}catch(e){return fail(res,(e as Error).message==='size'?413:400,'Invalid or unsupported AI request')}
 const supabase=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const db=supabase.schema('olivia');
 let userId:string;
 try{const a=await supabase.auth.getUser(bearer.slice(7));if(a.error||!a.data.user)return fail(res,401,'Invalid login');userId=a.data.user.id;}catch{return fail(res,503,'Login validation unavailable')}
 let requestId:string;
 try{
   const q=await db.rpc('ai_gateway_reserve_model',{p_user_id:userId,p_provider:provider,p_model:provider==='gemini'?'gemini-3.5-flash-lite':body.model,p_source:'vercel'});
   if(q.error||!q.data)return fail(res,503,'AI control unavailable');
   if(!q.data.allowed){const reason=q.data.reason;return fail(res,reason==='forbidden'?403:reason==='disabled'?503:429,reason==='forbidden'?'Farm access required':reason==='disabled'?'AI disabled':'AI request limit reached; try later')}
   requestId=q.data.request_id;
   if(!requestId)return fail(res,503,'AI reservation unavailable');
 }catch{return fail(res,503,'AI control unavailable')}
 let status=502,data:any=null,retry:number|null=null;
 try{
   const headers:Record<string,string>={'Content-Type':'application/json'};
   if(provider==='openai')headers.Authorization='Bearer '+key;
   else if(provider==='claude'){headers['x-api-key']=key;headers['anthropic-version']='2023-06-01'}
   else headers['x-goog-api-key']=key;
   const upstream=await fetch(config.url,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(45000),redirect:'error'});
   status=upstream.status;const retryHeader=upstream.headers.get('retry-after');
   if(retryHeader){const seconds=Number(retryHeader);retry=Number.isFinite(seconds)?Math.max(0,Math.ceil(seconds)):Math.max(0,Math.ceil((Date.parse(retryHeader)-Date.now())/1000));if(!Number.isFinite(retry))retry=null;else retry=Math.min(86400,retry)}
   data=await upstream.json().catch(()=>null);
   if(upstream.ok&&!data)status=502;
 }catch{status=502}
 const usage=tokenUsage(provider,data);
 const billing=billingMetadata(provider,data);
 try{const done=await db.rpc('ai_gateway_complete_model',{p_request_id:requestId,p_status:status,p_input_tokens:usage.input,p_output_tokens:usage.output,p_retry_seconds:retry,p_reported_model:billing.reported_model,p_token_details:billing.token_details});if(done.error||done.data!==true)console.error('[ai-gateway] outcome accounting failed',provider)}catch{console.error('[ai-gateway] outcome accounting unavailable',provider)}
 if(status>=200&&status<300&&data)return send(res,status,data);
 return fail(res,status>=400&&status<=599?status:502,status===429||status===402?'AI provider quota reached':status===404?'AI model not available':'AI provider unavailable');
}

export default async function handler(req:IncomingMessage & {url?:string;body?:unknown},res:ServerResponse){return guardedAiProxy('openai',req,res)}
