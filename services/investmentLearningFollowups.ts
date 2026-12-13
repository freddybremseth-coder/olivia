import type {SavedProjectLearning} from './investmentProjectLearning';
import {projectMetrics,type MetricKey} from './investmentProjectMetrics';
import {learningEvidence} from './investmentProjectLearning';
import type {MetricGroup} from './investmentMetricDashboard';
export type LearningFollowup={id:string;learning_id:string;plan_id:string;scenario_id:string;parcel_id:string;metric:MetricKey;due_date:string;control_note:string};
export type SavedLearningFollowup=LearningFollowup&{created_at:string};
const day=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
export function buildLearningFollowup(id:string,experience:SavedProjectLearning,groups:MetricGroup[]|null,due:string,note:string,confirmed:boolean,today:string):LearningFollowup{
 const evidence=learningEvidence(experience,groups);
 const after=groups?.flatMap(g=>g.rows).find(r=>r.id===experience.after_id);
 const control_note=note.trim();
 if(!id||!confirmed||!evidence||!after||!day(due)||!day(today)||due<today||due<=after.period_end||due>'2100-12-31'||!control_note||control_note.length>1000)throw Error('Bekreft datagrunnlaget, en ny kontrolldato og beskriv kontrollen.');
 return {id,learning_id:experience.id,plan_id:experience.plan_id,scenario_id:experience.scenario_id,parcel_id:experience.parcel_id,metric:evidence.metric,due_date:due,control_note};
}
export function sameLearningFollowup(a:LearningFollowup,b:LearningFollowup){return (Object.keys(a) as (keyof LearningFollowup)[]).every(k=>a[k]===b[k]);}
export function groupFollowups(rows:SavedLearningFollowup[],planId:string,today:string){
 if(!day(today)||new Set(rows.map(r=>r.id)).size!==rows.length||new Set(rows.map(r=>r.learning_id)).size!==rows.length||rows.some(r=>r.plan_id!==planId||!day(r.due_date)||!Object.prototype.hasOwnProperty.call(projectMetrics,r.metric)||!r.control_note.trim()))return null;
 const end=new Date(today+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+30);const through=end.toISOString().slice(0,10);
 const sorted=[...rows].sort((a,b)=>a.due_date.localeCompare(b.due_date)||a.id.localeCompare(b.id));
 return {past:sorted.filter(r=>r.due_date<today),today:sorted.filter(r=>r.due_date===today),upcoming:sorted.filter(r=>r.due_date>today&&r.due_date<=through),later:sorted.filter(r=>r.due_date>through).length};
}
