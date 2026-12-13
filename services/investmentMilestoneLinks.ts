import type {SavedProjectLog} from './investmentProjectLog';
export type MilestoneLink={planned_id:string;completed_id:string;plan_id:string;scenario_id:string;parcel_id:string;rationale:string};
export type SavedMilestoneLink=MilestoneLink&{created_at:string};
export function resolveMilestones(rows:SavedProjectLog[],links:MilestoneLink[]){
 const byId=new Map(rows.map(r=>[r.id,r])),resolved=new Map<string,SavedProjectLog>(),used=new Set<string>();
 if(byId.size!==rows.length)return null;
 for(const l of links){
  const p=byId.get(l.planned_id),c=byId.get(l.completed_id);
  if(!p||!c||p.kind!=='planned'||c.kind!=='completed'||p.id===c.id||resolved.has(p.id)||used.has(c.id)||!l.rationale.trim())return null;
  if(p.plan_id!==l.plan_id||c.plan_id!==l.plan_id||p.scenario_id!==l.scenario_id||c.scenario_id!==l.scenario_id||p.parcel_id!==l.parcel_id||c.parcel_id!==l.parcel_id)return null;
  resolved.set(p.id,c);used.add(c.id);
 }
 return {resolved,used};
}
export function buildMilestoneLink(rows:SavedProjectLog[],links:MilestoneLink[],plannedId:string,completedId:string,rationale:string,confirmed:boolean){
 const p=rows.find(r=>r.id===plannedId),c=rows.find(r=>r.id===completedId),status=resolveMilestones(rows,links),note=rationale.trim();
 if(!confirmed||!p||!c||!status||status.resolved.has(plannedId)||status.used.has(completedId)||!note||note.length>1000)throw Error('Kontroller begge poster og begrunn koblingen.');
 const link={planned_id:plannedId,completed_id:completedId,plan_id:p.plan_id,scenario_id:p.scenario_id,parcel_id:p.parcel_id,rationale:note};
 if(!resolveMilestones(rows,[...links,link]))throw Error('Postene må gjelde samme prosjekt og parsell, og være planlagt og utført.');
 return link;
}
export function sameMilestoneLink(a:MilestoneLink,b:MilestoneLink){return (Object.keys(a) as (keyof MilestoneLink)[]).every(k=>a[k]===b[k]);}
