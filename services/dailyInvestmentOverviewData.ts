import {supabase} from './supabaseClient';
import {fetchFollowupResults} from './investmentFollowupResultsData';
import {fetchLearningFollowups} from './investmentLearningFollowupsData';
import {fetchMilestoneLinks} from './investmentMilestoneLinksData';
import {fetchStrategicPlan} from './strategicInvestmentPlanData';
import type {SavedProjectLog} from './investmentProjectLog';
export async function fetchDailyInvestmentOverview(planId:string){
 const [plan,logs,metrics,learning,parcels,links,followups,followupResults]=await Promise.all([
 fetchStrategicPlan(planId),
 supabase.from('investment_project_log').select('id,plan_id,scenario_id,parcel_id,kind,event_date,title,evidence,created_at',{count:'exact'}).eq('plan_id',planId).order('event_date').order('id').limit(1000),
 supabase.from('investment_project_metrics').select('id',{count:'exact',head:true}).eq('plan_id',planId),
 supabase.from('investment_project_learning').select('id',{count:'exact',head:true}).eq('plan_id',planId),
 supabase.from('parcels').select('id,name',{count:'exact'}).order('id').limit(1000),
 fetchMilestoneLinks(planId),
 fetchLearningFollowups(planId).catch(()=>null),
 fetchFollowupResults(planId).catch(()=>null)
 ]);
 if(logs.error||!logs.data||logs.count!==logs.data.length||parcels.error||!parcels.data||parcels.count!==parcels.data.length)throw Error('Kunne ikke bekrefte komplett prosjektjournal og parsellgrunnlag.');
 const count=(r:{error:unknown;count:number|null})=>r.error||r.count===null?null:r.count;
 return {plan,links,followups,followupResults,logs:logs.data as SavedProjectLog[],total:logs.count,metrics:count(metrics),learning:count(learning),parcels:parcels.data as {id:string;name:string}[]};
}
