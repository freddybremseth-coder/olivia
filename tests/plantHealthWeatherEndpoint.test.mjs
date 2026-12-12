import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/plant-health-weather.ts';

function response(){return {status:0,body:null,writeHead(status){this.status=status;return this},end(data){this.body=data}}}
async function call(headers={},url='/api/plant-health-weather?parcel_id=parcel-1',method='GET'){const res=response();await handler({method,url,headers},res);return res}
test('weather API verifies farm role, never calls unlicensed endpoint, and uses stored coordinates',async()=>{
 const original=globalThis.fetch,env={...process.env};let role='customer',events=[];
 process.env.SUPABASE_URL='https://ereapsfcsqtdmzosgnnn.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='mock-service';delete process.env.OPEN_METEO_API_KEY;
 const json=value=>new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}});
 globalThis.fetch=async(input,init)=>{
  const u=new URL(String(input instanceof Request?input.url:input));
  if(u.pathname==='/auth/v1/user'){events.push('auth');return json({id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'})}
  if(u.pathname==='/rest/v1/user_profiles'){events.push('role');return json([{role}])}
  if(u.pathname==='/rest/v1/parcels'){events.push('parcel');assert.equal(u.searchParams.get('id'),'eq.parcel-1');return json([{lat:38.62,lon:-0.76}])}
  if(u.hostname==='customer-api.open-meteo.com'){events.push('weather');assert.equal(u.searchParams.get('apikey'),'mock-commercial');assert.equal(u.searchParams.get('latitude'),'38.62');assert.equal(u.searchParams.get('longitude'),'-0.76');return json({hourly:{time:[1],temperature_2m:[22],relative_humidity_2m:[65],precipitation:[0]}})}
  throw Error('Unexpected mocked request');
 };
 try{
 const auth={authorization:'Bearer mock-user'};
 assert.equal((await call()).status,401);assert.deepEqual(events,[]);
 assert.equal((await call(auth)).status,403);assert.deepEqual(events,['auth','role']);
 role='farmer';events=[];
 const noKey=await call(auth);assert.equal(noKey.status,503);assert.match(noKey.body,/ikke konfigurert/);assert.deepEqual(events,['auth','role']);
 process.env.OPEN_METEO_API_KEY='mock-commercial';events=[];
 const result=await call(auth);assert.equal(result.status,200);assert.deepEqual(events,['auth','role','parcel','weather']);assert.doesNotMatch(result.body,/mock-commercial/);
 }finally{globalThis.fetch=original;for(const k of ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','OPEN_METEO_API_KEY']){if(env[k]===undefined)delete process.env[k];else process.env[k]=env[k]}}
});
