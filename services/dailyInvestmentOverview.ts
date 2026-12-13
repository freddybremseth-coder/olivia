import type {SavedStrategicPlan} from './strategicInvestmentPlan';
import type {SavedProjectLog} from './investmentProjectLog';
import {resolveMilestones,type MilestoneLink} from './investmentMilestoneLinks';
const day=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
export function dailyInvestmentOverview(plan:SavedStrategicPlan,rows:SavedProjectLog[],total:number,today:string,links:MilestoneLink[]=[]){
 if(plan.model_version!==1||!day(today)||total!==rows.length||new Set(rows.map(r=>r.id)).size!==rows.length)return null;
 const projects=new Map(plan.entries.map(e=>[e.scenario.id,e.project]));
 if(projects.size!==plan.entries.length||rows.some(r=>r.plan_id!==plan.id||!projects.has(r.scenario_id)||!r.parcel_id||!day(r.event_date)||!['planned','completed','observation'].includes(r.kind)||r.kind!=='planned'&&r.event_date>today))return null;
 const status=resolveMilestones(rows,links);if(!status)return null;
 const end=new Date(today+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+30);const through=end.toISOString().slice(0,10);
 const planned=rows.filter(r=>r.kind==='planned'&&!status.resolved.has(r.id)).sort((a,b)=>a.event_date.localeCompare(b.event_date)||a.id.localeCompare(b.id));
 return {linked:rows.filter(r=>status.resolved.has(r.id)).map(r=>({planned:r,completed:status.resolved.get(r.id)!})),projectCount:projects.size,past:planned.filter(r=>r.event_date<today),today:planned.filter(r=>r.event_date===today),upcoming:planned.filter(r=>r.event_date>today&&r.event_date<=through),later:planned.filter(r=>r.event_date>through).length,completed:rows.filter(r=>r.kind==='completed').length,observations:rows.filter(r=>r.kind==='observation').length,through,projects};
}
