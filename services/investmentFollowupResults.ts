import type {SavedLearningFollowup} from './investmentLearningFollowups';
import type {SavedProjectLearning} from './investmentProjectLearning';
import type {SavedProjectMetric} from './investmentProjectMetrics';
export type FollowupResult={followup_id:string;measurement_id:string;plan_id:string;scenario_id:string;parcel_id:string;review_note:string};
export type SavedFollowupResult=FollowupResult&{created_at:string};
const day=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
export function eligibleFollowupMeasurements(f:SavedLearningFollowup,e:SavedProjectLearning,rows:SavedProjectMetric[],total:number,today:string){
 if(total!==rows.length||new Set(rows.map(r=>r.id)).size!==rows.length||!day(today)||!Number.isFinite(Date.parse(f.created_at))||f.learning_id!==e.id||e.model_version!==1||f.plan_id!==e.plan_id||f.scenario_id!==e.scenario_id||f.parcel_id!==e.parcel_id)return [];
 const same=(m:SavedProjectMetric)=>m.plan_id===f.plan_id&&m.scenario_id===f.scenario_id&&m.parcel_id===f.parcel_id&&m.metric===f.metric;
 const base=rows.find(m=>m.id===e.after_id&&same(m));if(!base||!day(base.period_end))return [];
 const created=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(f.created_at));
 return rows.filter(m=>same(m)&&['measured','documented'].includes(m.method)&&day(m.period_start)&&day(m.period_end)&&m.period_start<=m.period_end&&m.period_start>base.period_end&&m.period_end>=created&&m.period_end<=today);
}
export function buildFollowupResult(f:SavedLearningFollowup,e:SavedProjectLearning,rows:SavedProjectMetric[],total:number,id:string,note:string,confirmed:boolean,today:string):FollowupResult{
 const review_note=note.trim();
 if(!confirmed||!review_note||review_note.length>1000||!eligibleFollowupMeasurements(f,e,rows,total,today).some(m=>m.id===id))throw Error('Bekreft en ny dokumentert måling og beskriv vurderingen.');
 return {followup_id:f.id,measurement_id:id,plan_id:f.plan_id,scenario_id:f.scenario_id,parcel_id:f.parcel_id,review_note};
}
export function sameFollowupResult(a:FollowupResult,b:FollowupResult){return (Object.keys(a) as (keyof FollowupResult)[]).every(k=>a[k]===b[k]);}
export function resolveFollowupResults(rows:SavedLearningFollowup[],results:SavedFollowupResult[]){
 const byId=new Map(rows.map(r=>[r.id,r])),resolved=new Map<string,SavedFollowupResult>(),used=new Set<string>();
 if(byId.size!==rows.length)return null;
 for(const r of results){const f=byId.get(r.followup_id);if(!f||!r.measurement_id||!r.review_note.trim()||resolved.has(r.followup_id)||used.has(r.measurement_id)||r.plan_id!==f.plan_id||r.scenario_id!==f.scenario_id||r.parcel_id!==f.parcel_id)return null;resolved.set(r.followup_id,r);used.add(r.measurement_id);}
 return resolved;
}
