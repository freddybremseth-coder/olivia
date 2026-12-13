import {supabase} from './supabaseClient';
import {sameProjectLog,type ProjectLog,type SavedProjectLog} from './investmentProjectLog';
const columns='id,plan_id,scenario_id,parcel_id,kind,event_date,title,evidence,created_at';
export async function saveProjectLog(row:ProjectLog){
 const write=await supabase.from('investment_project_log').upsert(row,{onConflict:'id',ignoreDuplicates:true});
 if(write.error)throw Error('Lagring ikke bekreftet. Prøv samme registrering igjen.');
 const read=await supabase.from('investment_project_log').select(columns).eq('id',row.id).single();
 if(read.error||!read.data||!sameProjectLog(row,read.data as SavedProjectLog))throw Error('Lagring ikke bekreftet. Ingen historikk overskrevet.');
}
export async function fetchProjectLog(planId:string,scenarioId:string,parcelId:string){
 const {data,error,count}=await supabase.from('investment_project_log').select(columns,{count:'exact'}).eq('plan_id',planId).eq('scenario_id',scenarioId).eq('parcel_id',parcelId).order('event_date',{ascending:false}).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100);
 if(error||!data||count===null)throw Error('Kunne ikke hente prosjektjournalen.');
 return {rows:data as SavedProjectLog[],total:count};
}
