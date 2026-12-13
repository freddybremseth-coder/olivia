import {supabase} from './supabaseClient';
import {sameProjectLearning,type ProjectLearning,type SavedProjectLearning} from './investmentProjectLearning';
const columns='id,plan_id,scenario_id,parcel_id,before_id,after_id,interpretation,limitations,follow_up,model_version,created_at';
export async function saveProjectLearning(row:ProjectLearning){
 const write=await supabase.from('investment_project_learning').upsert(row,{onConflict:'id',ignoreDuplicates:true});
 if(write.error)throw Error('Lagring ikke bekreftet. Prøv samme erfaring igjen.');
 const read=await supabase.from('investment_project_learning').select(columns).eq('id',row.id).single();
 if(read.error||!read.data||!sameProjectLearning(row,read.data as SavedProjectLearning))throw Error('Lagring ikke bekreftet. Ingen historikk overskrevet.');
}
export async function fetchProjectLearning(planId:string,scenarioId:string,parcelId:string){
 const {data,error,count}=await supabase.from('investment_project_learning').select(columns,{count:'exact'}).eq('plan_id',planId).eq('scenario_id',scenarioId).eq('parcel_id',parcelId).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100);
 if(error||!data||count===null)throw Error('Kunne ikke hente prosjekterfaringer.');
 return {rows:data as SavedProjectLearning[],total:count};
}
