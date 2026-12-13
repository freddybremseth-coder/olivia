import {compareMetricPoints,type MetricGroup} from './investmentMetricDashboard';
export type ProjectLearning={id:string;plan_id:string;scenario_id:string;parcel_id:string;before_id:string;after_id:string;interpretation:string;limitations:string;follow_up:string;model_version:1};
export type SavedProjectLearning=ProjectLearning&{created_at:string};
export function buildProjectLearning(id:string,group:MetricGroup,a:string,b:string,interpretation:string,limitations:string,followUp:string,confirmed:boolean):ProjectLearning{
 const result=compareMetricPoints(group,a,b,confirmed),row=group.rows.find(r=>r.id===a);
 const notes=[interpretation,limitations,followUp].map(s=>s.trim());
 if(!id||!result||!row||notes.some(s=>!s||s.length>1000))throw Error('Bekreft måleparet og beskriv vurdering, begrensninger og neste kontroll.');
 return {id,plan_id:row.plan_id,scenario_id:row.scenario_id,parcel_id:row.parcel_id,before_id:a,after_id:b,interpretation:notes[0],limitations:notes[1],follow_up:notes[2],model_version:1};
}
export function sameProjectLearning(a:ProjectLearning,b:ProjectLearning){return (Object.keys(a) as (keyof ProjectLearning)[]).every(k=>a[k]===b[k]);}
export function learningEvidence(row:ProjectLearning,groups:MetricGroup[]|null){
 if(row.model_version!==1||!groups)return null;
 const g=groups.find(g=>g.rows.some(r=>r.id===row.before_id&&r.plan_id===row.plan_id&&r.scenario_id===row.scenario_id&&r.parcel_id===row.parcel_id));
 const result=g?compareMetricPoints(g,row.before_id,row.after_id,true):null;
 if(!result||!g)return null;
 // Deliberately omit user text, scope, IDs and source references.
 return {metric:g.metric,method:g.method,denominator:g.denominator,...result};
}
export type LearningEvidence=NonNullable<ReturnType<typeof learningEvidence>>;
export function projectLearningPrompt(e:LearningEvidence){
 return 'Du vurderer én brukerbekreftet, foreløpig målesammenligning på en olivengård. Svar kort på norsk med mulige alternative forklaringer som hypoteser, hvilke ekstra målinger som mangler, og forslag til neste kontroll. Ingen påstand om årsak, ingen nye tall, ingen anbefaling om behandling, investering eller vanning. Estimert grunnlag er ikke målt resultat. Data: '+JSON.stringify(e);
}
