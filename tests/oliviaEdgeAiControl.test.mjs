import assert from 'node:assert/strict';
import {test} from 'node:test';
import {authorize,providers,meteredFetch,referenceImage,validateDocument,readJson} from '../supabase/functions/_shared/oliviaAiControl.ts';
const root='https://ereapsfcsqtdmzosgnnn.supabase.co';
const url='https://api.openai.com/v1/chat/completions';
const ctx={source:'olivia-vision',userId:'11111111-1111-4111-8111-111111111111',adminHeaders:{Authorization:'Bearer mock'},origin:root};
const req=new Request(root+'/functions/v1/olivia-vision',{method:'POST',headers:{Authorization:'Bearer mock-user'}});
const json=(value,status=200,headers={})=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json',...headers}});
test('automatic provider order never uses Gemini and explicit choices are not substituted',()=>{
 assert.deepEqual(providers(undefined,['openai','claude','gemini']),['openai','claude']);
 assert.deepEqual(providers('auto',['claude','gemini'],true),['claude']);
 assert.deepEqual(providers('gemini',['openai','claude','gemini']),['gemini']);
 assert.throws(()=>providers('openai',['claude','gemini']),{status:422});
 assert.throws(()=>providers('off',['openai','claude','gemini']),{status:503});
});
test('authorization verifies user and internal role before any provider call',async()=>{
 const originalFetch=globalThis.fetch,originalDeno=globalThis.Deno;
 globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?root:k==='SUPABASE_SERVICE_ROLE_KEY'?'mock-admin':undefined}};
 let calls=[],role='customer';
 globalThis.fetch=async (input,init)=>{const u=String(input);calls.push(u);
 if(u===root+'/auth/v1/user'){assert.equal(init.headers.Authorization,'Bearer mock-user');return json({id:ctx.userId})}
 if(u.startsWith(root+'/rest/v1/user_profiles?'))return json([{role}]);
 throw Error('Unexpected network');
 };
 try{
 await assert.rejects(()=>authorize(req,'olivia-vision'),{status:403});
 assert.equal(calls.length,2);
 role='farmer';assert.equal((await authorize(req,'olivia-vision')).userId,ctx.userId);
 await assert.rejects(()=>authorize(new Request(root),'olivia-vision'),{status:401});
 }finally{globalThis.fetch=originalFetch;globalThis.Deno=originalDeno}
});
test('reservation gates every provider call and quota responses record retry delay',async()=>{
 const original=globalThis.fetch;let events=[],decision={allowed:false,reason:'disabled'},status=200;
 globalThis.fetch=async(input,init)=>{
 const u=String(input);
 if(u.endsWith('/rpc/ai_gateway_reserve_model')){events.push('reserve');assert.equal(JSON.parse(init.body).p_provider,'openai');assert.equal(JSON.parse(init.body).p_model,'gpt-4o-mini');assert.equal(JSON.parse(init.body).p_source,'olivia-vision');return json(decision)}
 if(u===url){events.push('provider');return status===429?json({error:'private body'},429,{'retry-after':'1200'}):json({model:'gpt-4o-mini-2024-07-18',usage:{prompt_tokens:5,completion_tokens:2,prompt_tokens_details:{cached_tokens:1}}})}
 if(u.endsWith('/rpc/ai_gateway_complete_model')){events.push('complete');const p=JSON.parse(init.body);assert.equal(p.p_status,status);assert.equal(p.p_input_tokens,status===200?5:null);assert.equal(p.p_reported_model,status===200?'gpt-4o-mini-2024-07-18':null);assert.deepEqual(p.p_token_details,status===200?{cached_input_tokens:1}:null);assert.equal(p.p_retry_seconds,status===429?1200:null);return json(true)}
 throw Error('Unexpected network');
 };
 try{
 await assert.rejects(()=>meteredFetch(ctx,'openai',url,{method:'POST',body:JSON.stringify({model:'gpt-4o-mini'})}),{status:503});assert.deepEqual(events,['reserve']);
 events=[];decision={allowed:false,reason:'daily_limit'};
 await assert.rejects(()=>meteredFetch(ctx,'openai',url,{method:'POST',body:JSON.stringify({model:'gpt-4o-mini'})}),{status:429});assert.deepEqual(events,['reserve']);
 events=[];decision={allowed:true,request_id:'req-test'};
 assert.equal((await meteredFetch(ctx,'openai',url,{method:'POST',body:JSON.stringify({model:'gpt-4o-mini'})})).status,200);assert.deepEqual(events,['reserve','provider','complete']);
 events=[];status=429;const response=await meteredFetch(ctx,'openai',url,{method:'POST',body:JSON.stringify({model:'gpt-4o-mini'})});assert.equal(response.status,429);assert.doesNotMatch(await response.text(),/private body/);assert.deepEqual(events,['reserve','provider','complete']);
 events=[];await assert.rejects(()=>meteredFetch(ctx,'openai','https://example.org',{method:'POST'}),{status:400});assert.deepEqual(events,[]);
 }finally{globalThis.fetch=original}
});
test('reference images reject external and non-farm URLs before fetching',async()=>{
 await assert.rejects(()=>referenceImage('http://127.0.0.1/test'),{status:400});
 await assert.rejects(()=>referenceImage(root+'/storage/v1/object/public/unrelated/a.jpg'),{status:400});
 assert.throws(()=>validateDocument('abc','application/octet-stream'),{status:422});
 await assert.rejects(()=>readJson(new Request(root,{method:'POST',body:'[]'})),{status:400});
});
