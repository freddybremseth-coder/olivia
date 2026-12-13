import {supabase} from './supabaseClient';
import {sameMilestoneLink,type MilestoneLink,type SavedMilestoneLink} from './investmentMilestoneLinks';
const columns='planned_id,completed_id,plan_id,scenario_id,parcel_id,rationale,created_at';
export async function fetchMilestoneLinks(planId:string,scenarioId?:string,parcelId?:string){
 let query=supabase.from('investment_milestone_links').select(columns,{count:'exact'}).eq('plan_id',planId);
 if(scenarioId!==undefined)query=query.eq('scenario_id',scenarioId);
 if(parcelId!==undefined)query=query.eq('parcel_id',parcelId);
 const {data,error,count}=await query.order('planned_id').limit(1000);
 if(error||!data||count!==data.length)throw Error('Kunne ikke bekrefte komplette milepælkoblinger.');
 return data as SavedMilestoneLink[];
}
export async function saveMilestoneLink(row:MilestoneLink){
 const write=await supabase.from('investment_milestone_links').upsert(row,{onConflict:'planned_id',ignoreDuplicates:true});
 if(write.error)throw Error('Kobling ikke bekreftet. Oppdater journalen og kontroller begge poster.');
 const read=await supabase.from('investment_milestone_links').select(columns).eq('planned_id',row.planned_id).single();
 if(read.error||!read.data||!sameMilestoneLink(row,read.data as SavedMilestoneLink))throw Error('Kobling ikke bekreftet. En tidligere kobling kan eksistere.');
}
