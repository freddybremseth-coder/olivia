import assert from 'node:assert/strict';
import {test} from 'node:test';
import gateway,{normalizeRequest,tokenUsage} from '../server/aiGateway.ts';
const payload={model:'gpt-4o-mini',messages:[{role:'user',content:'test'}],max_tokens:8000};
const path='/api/ai/openai/v1/chat/completions';
function response(){return {status:0,body:null,writeHead(status){this.status=status;return this},end(data){this.body=data}}}
async function call(req={}){const res=response();await gateway('openai',{method:'POST',url:path,headers:{},body:payload,...req},res);return res}
test('request limits and model allowlist',()=>{
 assert.equal(normalizeRequest('openai',payload).max_completion_tokens,4096);
 assert.equal(normalizeRequest('openai',payload).model,'gpt-6-luna');
 assert.equal(normalizeRequest('openai',payload).reasoning_effort,'none');
 assert.equal(normalizeRequest('openai',{...payload,max_completion_tokens:1234}).max_completion_tokens,1234);
 const claude=normalizeRequest('claude',{model:'claude-sonnet-4-5-20250929',messages:payload.messages,temperature:0});
 assert.equal(claude.model,'claude-sonnet-5-5');assert.deepEqual(claude.thinking,{type:'between_tools'});assert.equal(claude.temperature,undefined);
 assert.throws(()=>normalizeRequest('openai',{...payload,model:'unapproved'}));
 assert.throws(()=>normalizeRequest('openai',{...payload,stream:true}));
 assert.throws(()=>normalizeRequest('gemini',{contents:[{}],tools:[{}]}));
 assert.equal(normalizeRequest('gemini',{contents:[{}],generationConfig:{maxOutputTokens:99999}}).generationConfig.maxOutputTokens,4096);
 assert.deepEqual(tokenUsage('openai',{usage:{prompt_tokens:4,completion_tokens:2}}),{input:4,output:2});
 assert.deepEqual(tokenUsage('claude',{}),{input:null,output:null});
});
test('anonymous, cross-origin and arbitrary paths fail before upstream',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async()=>{throw Error('Unexpected network request')};
 try{
 assert.equal((await call()).status,401);
 assert.equal((await call({method:'GET'})).status,405);
 assert.equal((await call({url:'/api/ai/openai/v1/files'})).status,404);
 assert.equal((await call({headers:{origin:'https://elsewhere.test',host:'olivia.test'}})).status,403);
 assert.equal((await call({url:'/api/ai/openai-chat'})).status,401);
 }finally{globalThis.fetch=original}
});
test('server auth, reservation and completion use mock network only',async()=>{
 const original=globalThis.fetch;const env={...process.env};let reason='forbidden',upstreamStatus=200;let events=[];
 process.env.SUPABASE_URL='https://ereapsfcsqtdmzosgnnn.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='mock-service-key';process.env.OPENAI_API_KEY='mock-provider-key';
 const json=(obj,status=200,headers={})=>new Response(JSON.stringify(obj),{status,headers:{'content-type':'application/json',...headers}});
 globalThis.fetch=async(input,init)=>{
  const url=String(input instanceof Request?input.url:input);
  if(url.endsWith('/auth/v1/user')){events.push('auth');return json({id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});}
  if(url.endsWith('/rest/v1/rpc/ai_gateway_reserve_model')){events.push('reserve');const p=JSON.parse(init.body);assert.equal(p.p_model,'gpt-6-luna');assert.equal(p.p_source,'vercel');return json(reason?{allowed:false,reason}:{allowed:true,request_id:'22222222-2222-4222-8222-222222222222'});}
  if(url==='https://api.openai.com/v1/chat/completions'){events.push('upstream');assert.equal(JSON.parse(init.body).max_completion_tokens,4096);assert.equal(JSON.parse(init.body).model,'gpt-6-luna');assert.equal(JSON.parse(init.body).max_tokens,undefined);return upstreamStatus===429?json({error:{message:'private upstream payload'}},429,{'retry-after':'1800'}):json({model:'gpt-6-luna',choices:[{message:{content:'ok'}}],usage:{prompt_tokens:7,completion_tokens:3,prompt_tokens_details:{cached_tokens:2}}});}
  if(url.endsWith('/rest/v1/rpc/ai_gateway_complete_model')){const b=JSON.parse(init.body);events.push('complete');assert.equal(b.p_status,upstreamStatus);assert.equal(b.p_input_tokens,upstreamStatus===200?7:null);assert.equal(b.p_reported_model,upstreamStatus===200?'gpt-6-luna':null);assert.deepEqual(b.p_token_details,upstreamStatus===200?{cached_input_tokens:2}:null);assert.equal(b.p_retry_seconds,upstreamStatus===429?1800:null);return json(true);}
  throw Error('Unexpected mock URL: '+url);
 };
 try{
 const auth={authorization:'Bearer mock-user-token'};
 assert.equal((await call({headers:auth})).status,403);assert.deepEqual(events,['auth','reserve']);
 events=[];reason='cooldown';assert.equal((await call({headers:auth})).status,429);assert.deepEqual(events,['auth','reserve']);
 events=[];reason='';assert.equal((await call({headers:auth})).status,200);assert.deepEqual(events,['auth','reserve','upstream','complete']);
 events=[];upstreamStatus=429;const result=await call({headers:auth});assert.equal(result.status,429);assert.doesNotMatch(result.body,/private upstream payload/);assert.deepEqual(events,['auth','reserve','upstream','complete']);
 }finally{globalThis.fetch=original;for(const k of ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','OPENAI_API_KEY']){if(env[k]===undefined)delete process.env[k];else process.env[k]=env[k]}}
});
