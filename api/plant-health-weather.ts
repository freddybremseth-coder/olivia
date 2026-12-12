import {createClient} from '@supabase/supabase-js';
import type {IncomingMessage,ServerResponse} from 'node:http';
function send(res:ServerResponse,status:number,body:unknown){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'private, no-store'});res.end(JSON.stringify(body))}
const num=(v:unknown)=>typeof v==='number'?v:typeof v==='string'&&v.trim()?Number(v):NaN;
export default async function handler(req:IncomingMessage,res:ServerResponse){
 if(req.method!=='GET')return send(res,405,{error:'Method not allowed'});
 if(req.headers.origin){try{if(new URL(req.headers.origin).host.toLowerCase()!==req.headers.host?.toLowerCase())return send(res,403,{error:'Origin not allowed'})}catch{return send(res,403,{error:'Origin not allowed'})}}
 const auth=req.headers.authorization;
 if(!auth||!/^Bearer [^\s]+$/.test(auth))return send(res,401,{error:'Login required'});
 const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL;
 const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!serviceKey)return send(res,503,{error:'Værtilgang utilgjengelig'});
 try{
  if(new URL(url).origin!=='https://ereapsfcsqtdmzosgnnn.supabase.co')return send(res,503,{error:'Værtilgang utilgjengelig'});
  const parcelId=new URL(req.url||'', 'https://olivia.local').searchParams.get('parcel_id');
  if(!parcelId||parcelId.length>128||!/^[-A-Za-z0-9._]+$/.test(parcelId))return send(res,400,{error:'Ugyldig parsell'});
  const sb=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const user=await sb.auth.getUser(auth.slice(7));
  if(user.error||!user.data.user)return send(res,401,{error:'Invalid login'});
  const db=sb.schema('olivia');
  const profile=await db.from('user_profiles').select('role').eq('id',user.data.user.id).maybeSingle();
  if(profile.error)return send(res,503,{error:'Værtilgang utilgjengelig'});
  if(!['farmer','super_admin'].includes(profile.data?.role))return send(res,403,{error:'Farm access required'});
  // Never silently fall back to the public non-commercial endpoint.
  const key=process.env.OPEN_METEO_API_KEY?.trim();
  if(!key)return send(res,503,{error:'Værleverandør ikke konfigurert. Feltregistrering er fortsatt tilgjengelig.'});
  const p=await db.from('parcels').select('lat,lon').eq('id',parcelId).maybeSingle();
  if(p.error)return send(res,503,{error:'Parsell utilgjengelig'});
  if(!p.data)return send(res,404,{error:'Parsell ikke funnet'});
  const lat=num(p.data.lat),lon=num(p.data.lon);
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||(lat===0&&lon===0))return send(res,422,{error:'Parsellens koordinater mangler'});
  const endpoint=new URL('https://customer-api.open-meteo.com/v1/forecast');
  endpoint.search=new URLSearchParams({latitude:String(lat),longitude:String(lon),hourly:'temperature_2m,relative_humidity_2m,precipitation',forecast_days:'4',timezone:'GMT',timeformat:'unixtime',apikey:key}).toString();
  const upstream=await fetch(endpoint,{signal:AbortSignal.timeout(15000),redirect:'error'});
  if(!upstream.ok)return send(res,502,{error:'Værleverandør utilgjengelig'});
  const data=await upstream.json(),h=data?.hourly;
  if(!h||!Array.isArray(h.time)||h.time.length>100||!['temperature_2m','relative_humidity_2m','precipitation'].every(k=>Array.isArray(h[k])&&h[k].length===h.time.length))return send(res,502,{error:'Ufullstendig værvarsel'});
  return send(res,200,{hourly:{time:h.time,temperature_2m:h.temperature_2m,relative_humidity_2m:h.relative_humidity_2m,precipitation:h.precipitation}});
 }catch{return send(res,503,{error:'Værvarsel utilgjengelig'})}
}
