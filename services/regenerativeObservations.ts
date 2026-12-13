import {supabase} from './supabaseClient';
import {REGEN_TITLE,validRegen,sameRegen,type RegenObservation} from './regenerativeMetrics';
const columns='id,parcel_id,title,category,observed_at,notes,regen_site,regen_protocol,regen_points,regen_cover_points,regen_erosion_points';
export async function saveRegen(o:RegenObservation){
 if(!validRegen(o))throw Error('Kontroller feltregistreringen.');
 const {error}=await supabase.from('farm_observations').upsert(o,{onConflict:'id',ignoreDuplicates:true});
 if(error)throw Error('Lagring kunne ikke bekreftes. Prøv samme registrering igjen.');
 const read=await supabase.from('farm_observations').select(columns).eq('id',o.id).single();
 if(read.error||!read.data||!sameRegen(o,read.data as RegenObservation))throw Error('Lagringen er ikke bekreftet. Ingen eksisterende observasjon overskrives.');
}
export async function fetchRegen(parcelId:string,year:number){
 if(!parcelId||!Number.isInteger(year)||year<2000||year>2100)throw Error('Ugyldig historikkvalg.');
 const {data,error,count}=await supabase.from('farm_observations').select(columns,{count:'exact'}).eq('parcel_id',parcelId).eq('title',REGEN_TITLE).gte('observed_at',year+'-01-01T00:00:00+01:00').lt('observed_at',(year+1)+'-01-01T00:00:00+01:00').order('observed_at',{ascending:false}).order('id',{ascending:false}).limit(500);
 if(error||!data||count===null)throw Error('Kunne ikke hente regenerativ historikk.');
 return {rows:data as RegenObservation[],total:count,truncated:count>data.length};
}
