import {supabase} from './supabaseClient';
import {sameMilestoneCorrection,type MilestoneCorrection,type SavedMilestoneCorrection} from './investmentMilestoneCorrections';
const columns='id,planned_id,completed_id,plan_id,scenario_id,parcel_id,expected_created_at,reason,original_link,created_at';
export async function saveMilestoneCorrection(row:MilestoneCorrection){
 // Plain insert: an existing request ID must never release a different association.
 await supabase.from('investment_milestone_corrections').insert(row);
 const read=await supabase.from('investment_milestone_corrections').select(columns).eq('id',row.id).single();
 if(read.error||!read.data||!sameMilestoneCorrection(row,read.data as SavedMilestoneCorrection))throw Error('Korrigering ikke bekreftet. Oppdater historikken eller prøv samme forespørsel.');
}
export async function fetchMilestoneCorrections(planId:string,scenarioId:string,parcelId:string){
 const {data,error,count}=await supabase.from('investment_milestone_corrections').select(columns,{count:'exact'}).eq('plan_id',planId).eq('scenario_id',scenarioId).eq('parcel_id',parcelId).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100);
 if(error||!data||count===null)throw Error('Kunne ikke hente korrigeringshistorikken.');
 return {rows:data as SavedMilestoneCorrection[],total:count};
}
