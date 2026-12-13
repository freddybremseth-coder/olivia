import type {SavedMilestoneLink} from './investmentMilestoneLinks';
export type MilestoneCorrection={id:string;planned_id:string;completed_id:string;plan_id:string;scenario_id:string;parcel_id:string;expected_created_at:string;reason:string};
export type SavedMilestoneCorrection=MilestoneCorrection&{original_link:SavedMilestoneLink;created_at:string};
export function buildMilestoneCorrection(id:string,link:SavedMilestoneLink,reason:string,confirmed:boolean):MilestoneCorrection{
 const note=reason.trim();
 if(!id||!confirmed||!note||note.length>1000||!link.planned_id||!link.completed_id||link.planned_id===link.completed_id||!link.plan_id||!link.scenario_id||!link.parcel_id||!Number.isFinite(Date.parse(link.created_at)))throw Error('Bekreft korrekt kobling og oppgi begrunnelse.');
 return {id,planned_id:link.planned_id,completed_id:link.completed_id,plan_id:link.plan_id,scenario_id:link.scenario_id,parcel_id:link.parcel_id,expected_created_at:link.created_at,reason:note};
}
export function sameMilestoneCorrection(a:MilestoneCorrection,b:SavedMilestoneCorrection){
 return (Object.keys(a) as (keyof MilestoneCorrection)[]).every(k=>a[k]===b[k])
 &&b.original_link?.planned_id===a.planned_id&&b.original_link.completed_id===a.completed_id&&b.original_link.plan_id===a.plan_id&&b.original_link.scenario_id===a.scenario_id&&b.original_link.parcel_id===a.parcel_id
 &&Date.parse(b.original_link.created_at)===Date.parse(a.expected_created_at);
}
