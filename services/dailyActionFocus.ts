import type {dailyInvestmentOverview} from './dailyInvestmentOverview';
import type {groupFollowups} from './investmentLearningFollowups';
import {projectMetrics} from './investmentProjectMetrics';
export type ActionFocus={scenarioId:string;parcelId:string;section:'journal'|'experience';experienceId?:string};
export type DailyAction=ActionFocus&{id:string;date:string;title:string;detail:string;period:'past'|'today'|'upcoming'};
export function dailyActionFocus(report:NonNullable<ReturnType<typeof dailyInvestmentOverview>>,controls:ReturnType<typeof groupFollowups>,parcelIds:string[]){
 const actions:DailyAction[]=[];
 const periods=['past','today','upcoming'] as const;
 for(const period of periods){
  for(const r of report[period])actions.push({id:'journal:'+r.id,date:r.event_date,title:r.title,detail:'Planlagt milepæl – avklar status',period,scenarioId:r.scenario_id,parcelId:r.parcel_id,section:'journal'});
  for(const r of controls?.[period]??[])actions.push({id:'control:'+r.id,date:r.due_date,title:projectMetrics[r.metric].label,detail:r.control_note,period,scenarioId:r.scenario_id,parcelId:r.parcel_id,section:'experience',experienceId:r.learning_id});
 }
 if(new Set(actions.map(a=>a.id)).size!==actions.length||actions.some(a=>!report.projects.has(a.scenarioId)||!parcelIds.includes(a.parcelId)||a.section==='experience'&&!a.experienceId))return null;
 actions.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 return {actions,past:actions.filter(a=>a.period==='past').length,today:actions.filter(a=>a.period==='today').length,upcoming:actions.filter(a=>a.period==='upcoming').length,complete:controls!==null};
}
