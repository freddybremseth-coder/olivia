import {supabase} from './supabaseClient';
import {samePerformanceReview,type PerformanceReview,type SavedPerformanceReview} from './investmentExperience';
const columns='id,plan_id,scenario_id,year,actual,model_version,created_at';
export async function savePerformanceReview(row:PerformanceReview){
 const write=await supabase.from('investment_performance_reviews').upsert(row,{onConflict:'id',ignoreDuplicates:true});
 if(write.error)throw Error('Lagring ikke bekreftet. Prøv samme versjon igjen.');
 const read=await supabase.from('investment_performance_reviews').select(columns).eq('id',row.id).single();
 if(read.error||!read.data||!samePerformanceReview(row,read.data as SavedPerformanceReview))throw Error('Lagring ikke bekreftet. Tidligere versjoner er uendret.');
}
export async function fetchPerformanceReviews(planId:string,scenarioId:string,year:number){
 const {data,error,count}=await supabase.from('investment_performance_reviews').select(columns,{count:'exact'}).eq('plan_id',planId).eq('scenario_id',scenarioId).eq('year',year).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(30);
 if(error||!data||count===null)throw Error('Kunne ikke hente erfaringshistorikk.');
 return {rows:data as SavedPerformanceReview[],total:count};
}

export async function fetchPlanExperience(planId:string){
 const {data,error,count}=await supabase.from('investment_performance_reviews').select(columns,{count:'exact'}).eq('plan_id',planId).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(30);
 if(error||!data||count===null)throw Error('Kunne ikke hente erfaringsgrunnlag.');
 return {rows:data as SavedPerformanceReview[],total:count};
}
