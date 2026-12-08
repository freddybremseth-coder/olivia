import {createClient} from '@supabase/supabase-js';
import {createHash,timingSafeEqual} from 'node:crypto';
type Req={method?:string;headers:Record<string,string|string[]|undefined>;body?:unknown};
type Res={status:(n:number)=>Res;json:(body:unknown)=>void;setHeader:(k:string,v:string)=>void};
const digest=(s:string)=>createHash('sha256').update(s).digest();
export default async function handler(req:Req,res:Res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Method not allowed'})}
 const secret=process.env.SENSOR_INGEST_SECRET;
 const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!secret||secret.length<32||!url||!key||new URL(url).hostname!=='ereapsfcsqtdmzosgnnn.supabase.co')return res.status(503).json({error:'Sensor ingestion not configured'});
 const auth=req.headers.authorization;
 if(typeof auth!=='string'||!auth.startsWith('Bearer ')||!timingSafeEqual(digest(auth.slice(7)),digest(secret)))return res.status(401).json({error:'Unauthorized'});
 let raw=req.body;
 if(typeof raw==='string'){if(raw.length>4096)return res.status(413).json({error:'Payload too large'});try{raw=JSON.parse(raw)}catch{return res.status(400).json({error:'Invalid JSON'})}}
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return res.status(400).json({error:'Invalid payload'});
 const p=raw as Record<string,unknown>;
 if(Object.keys(p).some(k=>!['sensor_id','value','measured_at','reading_id'].includes(k)))return res.status(400).json({error:'Unknown field'});
 const {sensor_id,value,measured_at,reading_id}=p;
 if(typeof sensor_id!=='string'||!sensor_id.trim()||sensor_id.length>128||typeof value!=='number'||!Number.isFinite(value)||typeof reading_id!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(reading_id)||typeof measured_at!=='string'||!/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(measured_at))return res.status(400).json({error:'sensor_id, reading_id, numeric value and ISO timestamp with offset required'});
 const time=Date.parse(measured_at);
 if(!Number.isFinite(time)||time>Date.now()+300000)return res.status(400).json({error:'Invalid measurement time'});
 try{
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}).schema('olivia');
 const d=await db.from('sensor_devices').select('sensor_id,type,unit,parcel_id,zone_id,tree_group_id,tree_group,depth_cm').eq('sensor_id',sensor_id).maybeSingle();
 if(d.error)return res.status(503).json({error:'Sensor lookup failed'});
 if(!d.data)return res.status(404).json({error:'Unknown sensor'});
 if((d.data.unit==='%'&&(value<0||value>100))||(d.data.unit==='pH'&&(value<0||value>14)))return res.status(422).json({error:'Measurement outside allowed range'});
 const id='station-'+createHash('sha256').update(JSON.stringify([sensor_id,reading_id])).digest('hex');
 const q=await db.from('sensor_readings').insert({...d.data,id,value,measured_at:new Date(time).toISOString(),source:'api'});
 if(q.error?.code==='23505'){
 const existing=await db.from('sensor_readings').select('sensor_id,value,measured_at').eq('id',id).single();
 if(existing.error)return res.status(503).json({error:'Duplicate check failed'});
 if(existing.data.sensor_id!==sensor_id||Number(existing.data.value)!==value||Date.parse(existing.data.measured_at)!==time)return res.status(409).json({error:'Reading ID reused with different data'});
 return res.status(200).json({ok:true,id,duplicate:true});
 }
 if(q.error)return res.status(503).json({error:'Measurement storage failed'});
 return res.status(201).json({ok:true,id});
 }catch{return res.status(503).json({error:'Sensor ingestion unavailable'})}
}
