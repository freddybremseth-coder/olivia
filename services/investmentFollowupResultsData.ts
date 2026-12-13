import {supabase} from './supabaseClient';
import {sameFollowupResult,type FollowupResult,type SavedFollowupResult} from './investmentFollowupResults';
const columns='followup_id,measurement_id,plan_id,scenario_id,parcel_id,review_note,created_at';
export async function fetchFollowupResults(planId:string,scenarioId?:string,parcelId?:string){
 let query=supabase.from('investment_followup_results').select(columns,{count:'exact'}).eq('plan_id',planId);
 if(scenarioId!==undefined)query=query.eq('scenario_id',scenarioId);
 if(parcelId!==undefined)query=query.eq('parcel_id',parcelId);
 const {data,error,count}=await query.order('followup_id').limit(1000);
 if(error||!data||count!==data.length)throw Error('Kunne ikke bekrefte komplette kontrollresultater.');
 return data as SavedFollowupResult[];
}
export async function saveFollowupResult(row:FollowupResult){
 await supabase.from('investment_followup_results').insert(row);
 const read=await supabase.from('investment_followup_results').select(columns).eq('followup_id',row.followup_id).single();
 if(read.error||!read.data||!sameFollowupResult(row,read.data as SavedFollowupResult))throw Error('Kobling ikke bekreftet. Kontroller historikken.');
}
