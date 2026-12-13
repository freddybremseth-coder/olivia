import {supabase} from './supabaseClient';
import {validSoil,sameSoil,type SoilResult} from './soilLabMetrics';
const columns='id,parcel_id,site,sample_ref,lab,sampled_on,reported_on,depth_from_cm,depth_to_cm,analyte,method,unit,qualifier,value,notes';
export async function saveSoil(o:SoilResult){
 if(!validSoil(o))throw Error('Kontroller prøvedata.');
 const {error}=await supabase.from('soil_lab_results').upsert(o,{onConflict:'id',ignoreDuplicates:true});
 if(error)throw Error('Lagring kunne ikke bekreftes. Prøv samme registrering igjen.');
 const read=await supabase.from('soil_lab_results').select(columns).eq('id',o.id).single();
 if(read.error||!read.data||!sameSoil(o,read.data as SoilResult))throw Error('Lagringen er ikke bekreftet. Ingen eksisterende resultat overskrives.');
}
export async function fetchSoil(parcelId:string,year:number){
 if(!parcelId||!Number.isInteger(year)||year<2000||year>2100)throw Error('Ugyldig historikkvalg.');
 const {data,error,count}=await supabase.from('soil_lab_results').select(columns,{count:'exact'}).eq('parcel_id',parcelId).gte('sampled_on',year+'-01-01').lt('sampled_on',(year+1)+'-01-01').order('sampled_on',{ascending:false}).order('id',{ascending:false}).limit(500);
 if(error||!data||count===null)throw Error('Kunne ikke hente laboratoriehistorikk.');
 return {rows:data as SoilResult[],total:count,truncated:count>data.length};
}
