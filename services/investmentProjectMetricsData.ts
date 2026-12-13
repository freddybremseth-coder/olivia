import {supabase} from './supabaseClient';
import {sameProjectMetric,type ProjectMetric,type SavedProjectMetric} from './investmentProjectMetrics';
const columns='id,plan_id,scenario_id,parcel_id,metric,period_start,period_end,value,denominator,method,scope_note,evidence,created_at';
export async function saveProjectMetric(row:ProjectMetric){
 const write=await supabase.from('investment_project_metrics').upsert(row,{onConflict:'id',ignoreDuplicates:true});
 if(write.error)throw Error('Lagring ikke bekreftet. Prøv samme måling igjen.');
 const read=await supabase.from('investment_project_metrics').select(columns).eq('id',row.id).single();
 if(read.error||!read.data||!sameProjectMetric(row,read.data as SavedProjectMetric))throw Error('Lagring ikke bekreftet. Ingen historikk overskrevet.');
}
export async function fetchProjectMetrics(planId:string,scenarioId:string,parcelId:string){
 const {data,error,count}=await supabase.from('investment_project_metrics').select(columns,{count:'exact'}).eq('plan_id',planId).eq('scenario_id',scenarioId).eq('parcel_id',parcelId).order('period_end',{ascending:false}).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100);
 if(error||!data||count===null)throw Error('Kunne ikke hente prosjektmålingene.');
 return {rows:data as SavedProjectMetric[],total:count};
}
