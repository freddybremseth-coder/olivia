import {supabase} from './supabaseClient';
import type {FarmObservation} from '../types/farmIoT';

export const PLANT_HEALTH_PREFIX='Plantehelse · ';
export type PlantHealthObservation=Pick<FarmObservation,'id'|'parcel_id'|'category'|'title'|'notes'|'observed_at'|'plant_kind'|'plant_count'|'plant_sample'|'plant_trap_id'|'plant_monitoring_days'|'plant_certainty'>;

export function samePlantObservation(a:PlantHealthObservation,b:PlantHealthObservation):boolean{
 return a.id===b.id&&a.parcel_id===b.parcel_id&&a.category===b.category&&a.title===b.title&&a.notes===b.notes&&Date.parse(a.observed_at)===Date.parse(b.observed_at)&&(['plant_kind','plant_count','plant_sample','plant_trap_id','plant_monitoring_days','plant_certainty'] as const).every(k=>(a[k]??null)===(b[k]??null));
}

export async function fetchPlantHealthObservations():Promise<FarmObservation[]>{
 const {data,error}=await supabase.from('farm_observations').select('*').like('title',PLANT_HEALTH_PREFIX+'%').order('observed_at',{ascending:false}).order('id',{ascending:false}).limit(100);
 if(error)throw Error('Kunne ikke hente plantehelseobservasjoner.');
 return (data??[]) as FarmObservation[];
}

export async function savePlantHealthObservation(observation:PlantHealthObservation):Promise<void>{
 // Do not change an existing observation, even if a previous request completed after a network failure.
 const {error}=await supabase.from('farm_observations').upsert(observation,{onConflict:'id',ignoreDuplicates:true});
 if(error)throw Error('Lagring kunne ikke bekreftes. Prøv igjen med samme observasjon.');
 const {data,error:readError}=await supabase.from('farm_observations').select('id,parcel_id,category,title,notes,observed_at,plant_kind,plant_count,plant_sample,plant_trap_id,plant_monitoring_days,plant_certainty').eq('id',observation.id).single();
 if(readError||!data)throw Error('Lagring kunne ikke bekreftes. Prøv igjen med samme observasjon.');
 if(!samePlantObservation(observation,data as PlantHealthObservation))throw Error('Observasjons-ID finnes allerede med annet innhold. Ingen overskriving utført.');
}

export async function fetchPlantHealthDailyBasis(){
 const [observations,parcels]=await Promise.all([
  fetchPlantHealthObservations(),
  supabase.from('parcels').select('id,name').order('name').limit(1000)
 ]);
 if(parcels.error||!parcels.data||parcels.data.length>=1000)throw Error('Kunne ikke bekrefte fullstendig parsellgrunnlag.');
 return {observations,parcels:parcels.data.map(p=>({id:String(p.id),name:String(p.name||p.id)}))};
}

export async function fetchPlantHealthSeries(parcelId:string,year:number){
 if(!parcelId||!Number.isInteger(year)||year<2000||year>2100)throw Error('Ugyldig historikkvalg.');
 // January 1 in mainland Spain is CET in this supported year range.
 const from=year+'-01-01T00:00:00+01:00',to=(year+1)+'-01-01T00:00:00+01:00';
 const {data,error,count}=await supabase.from('farm_observations').select('*',{count:'exact'}).eq('parcel_id',parcelId).like('title',PLANT_HEALTH_PREFIX+'%').gte('observed_at',from).lt('observed_at',to).order('observed_at',{ascending:false}).order('id',{ascending:false}).limit(500);
 if(error||!data||count===null)throw Error('Kunne ikke hente plantehelsehistorikk.');
 return {rows:data as FarmObservation[],total:count,truncated:count>data.length};
}

export async function fetchPlantActionContext(parcelId:string,year:number){
 if(!parcelId||!Number.isInteger(year)||year<2000||year>2100)throw Error('Ugyldig historikkvalg.');
 const todayParts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const today=['year','month','day'].map(k=>todayParts.find(p=>p.type===k)?.value).join('-');
 const from=year+'-01-01',to=(year+1)+'-01-01';
 const [events,operations]=await Promise.all([
  supabase.from('farm_events').select('id,parcel_id,title,event_type,event_status,occurred_on,date_precision,scope,verified',{count:'exact'}).eq('parcel_id',parcelId).eq('verified',true).eq('event_status','completed').eq('date_precision','exact').eq('scope','parcel').in('event_type',['pruning','cultivation','desuckering','soil_work','fertilization','irrigation','spraying','pest_control','disease_control']).gte('occurred_on',from).lt('occurred_on',to).lte('occurred_on',today).order('occurred_on',{ascending:false}).order('id',{ascending:false}).limit(250),
  supabase.from('field_operations').select('id,parcel_id,date,operation_type,product_name',{count:'exact'}).eq('parcel_id',parcelId).in('operation_type',['phytosanitary','fertilization']).gte('date',from).lt('date',to).lte('date',today).order('date',{ascending:false}).order('id',{ascending:false}).limit(250)
 ]);
 if(events.error||operations.error||!events.data||!operations.data||events.count===null||operations.count===null)throw Error('Kunne ikke bekrefte tiltak fra driftsjournalen.');
 return {events:events.data,operations:operations.data,truncated:events.count>events.data.length||operations.count>operations.data.length};
}

export async function fetchPlantWaterContext(parcelId:string,year:number){
 if(!parcelId||!Number.isInteger(year)||year<2000||year>2100)throw Error('Ugyldig historikkvalg.');
 const from=year+'-01-01',to=(year+1)+'-01-01',start=from+'T00:00:00+01:00',end=to+'T00:00:00+01:00';
 const [rain,soil,irrigation]=await Promise.all([
  supabase.from('rain_measurements').select('id,parcel_id,measured_on,mm,source',{count:'exact'}).eq('parcel_id',parcelId).gte('measured_on',from).lt('measured_on',to).order('measured_on',{ascending:false}).order('id',{ascending:false}).limit(500),
  supabase.from('sensor_readings').select('id,parcel_id,sensor_id,zone_id,tree_group_id,measured_at,depth_cm,type,source,unit,value,quality_score',{count:'exact'}).eq('parcel_id',parcelId).eq('type','soil_moisture').gte('measured_at',start).lt('measured_at',end).order('measured_at',{ascending:false}).order('id',{ascending:false}).limit(500),
  supabase.from('irrigation_events').select('id,parcel_id,started_at,ended_at,measured_liters,estimated_liters',{count:'exact'}).eq('parcel_id',parcelId).gte('started_at',start).lt('started_at',end).order('started_at',{ascending:false}).order('id',{ascending:false}).limit(500)
 ]);
 const result=(r:typeof rain|typeof soil|typeof irrigation)=>r.error||!r.data||r.count===null?null:{rows:r.data,total:r.count,truncated:r.count>r.data.length};
 return {rain:result(rain),soil:result(soil),irrigation:result(irrigation)};
}
