import {supabase} from './supabaseClient';
import type {FarmObservation} from '../types/farmIoT';

export const PLANT_HEALTH_PREFIX='Plantehelse · ';
export type PlantHealthObservation=Pick<FarmObservation,'id'|'parcel_id'|'category'|'title'|'notes'|'observed_at'>;

export function samePlantObservation(a:PlantHealthObservation,b:PlantHealthObservation):boolean{
 return a.id===b.id&&a.parcel_id===b.parcel_id&&a.category===b.category&&a.title===b.title&&a.notes===b.notes&&Date.parse(a.observed_at)===Date.parse(b.observed_at);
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
 const {data,error:readError}=await supabase.from('farm_observations').select('id,parcel_id,category,title,notes,observed_at').eq('id',observation.id).single();
 if(readError||!data)throw Error('Lagring kunne ikke bekreftes. Prøv igjen med samme observasjon.');
 if(!samePlantObservation(observation,data as PlantHealthObservation))throw Error('Observasjons-ID finnes allerede med annet innhold. Ingen overskriving utført.');
}
