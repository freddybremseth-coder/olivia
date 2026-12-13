import {supabase} from './supabaseClient';
import {sameLearningFollowup,type LearningFollowup,type SavedLearningFollowup} from './investmentLearningFollowups';
const columns='id,learning_id,plan_id,scenario_id,parcel_id,metric,due_date,control_note,created_at';
export async function fetchLearningFollowups(planId:string,scenarioId?:string,parcelId?:string){
 let query=supabase.from('investment_learning_followups').select(columns,{count:'exact'}).eq('plan_id',planId);
 if(scenarioId!==undefined)query=query.eq('scenario_id',scenarioId);
 if(parcelId!==undefined)query=query.eq('parcel_id',parcelId);
 const {data,error,count}=await query.order('due_date').order('id').limit(1000);
 if(error||!data||count!==data.length)throw Error('Kunne ikke bekrefte komplett kontrollplan.');
 return data as SavedLearningFollowup[];
}
export async function saveLearningFollowup(row:LearningFollowup){
 const prior=await supabase.from('investment_learning_followups').select(columns).eq('id',row.id).maybeSingle();
 if(!prior.error&&prior.data&&sameLearningFollowup(row,prior.data as SavedLearningFollowup))return;
 await supabase.from('investment_learning_followups').insert(row);
 const read=await supabase.from('investment_learning_followups').select(columns).eq('id',row.id).single();
 if(read.error||!read.data||!sameLearningFollowup(row,read.data as SavedLearningFollowup))throw Error('Lagring ikke bekreftet. Kontroller om erfaringen allerede har et kontrollpunkt.');
}
