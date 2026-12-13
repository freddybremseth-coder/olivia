import {compareInvestmentPerformance,madridCalendarYear,performanceFields,type PerformanceActual} from './investmentPerformance';
import type {SavedStrategicPlan} from './strategicInvestmentPlan';
export type PerformanceReview={id:string;plan_id:string;scenario_id:string;year:number;actual:PerformanceActual;model_version:1};
export type SavedPerformanceReview=PerformanceReview&{created_at:string};
export function buildPerformanceReview(id:string,plan:SavedStrategicPlan,scenarioId:string,year:number,actual:PerformanceActual,confirmed:boolean,currentYear=madridCalendarYear()):PerformanceReview{
 const entry=plan.entries.find(e=>e.scenario.id===scenarioId);
 if(!id||!plan.id||plan.model_version!==1||!entry||!compareInvestmentPerformance(entry,year,actual,confirmed,currentYear))throw Error('Fullfør og bekreft et avsluttet prosjektår.');
 if(performanceFields.some(k=>actual[k].trim().length>40))throw Error('Beløpene må være på maksimalt 40 tegn.');
 const copy={...actual,source:actual.source.trim()};
 for(const k of performanceFields)copy[k]=copy[k].trim();
 return {id,plan_id:plan.id,scenario_id:scenarioId,year,actual:copy,model_version:1};
}
export function samePerformanceReview(a:PerformanceReview,b:PerformanceReview){
 return a.id===b.id&&a.plan_id===b.plan_id&&a.scenario_id===b.scenario_id&&a.year===b.year&&a.model_version===b.model_version&&[...performanceFields,'source' as const].every(k=>a.actual[k]===b.actual[k]);
}
export function performanceReviewResult(review:SavedPerformanceReview,plan:SavedStrategicPlan,currentYear=madridCalendarYear()){
 if(review.plan_id!==plan.id||review.model_version!==1||plan.model_version!==1)return null;
 const entry=plan.entries.find(e=>e.scenario.id===review.scenario_id);
 return entry?compareInvestmentPerformance(entry,review.year,review.actual,true,currentYear):null;
}
