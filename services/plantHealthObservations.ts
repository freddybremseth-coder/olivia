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
