import type {SavedStrategicPlan} from './strategicInvestmentPlan';
export type ProjectLogKind='planned'|'completed'|'observation';
export const projectLogLabels:Record<ProjectLogKind,string>={planned:'Planlagt milepæl',completed:'Utført milepæl',observation:'Observasjon'};
export type ProjectLogInput={kind:ProjectLogKind;event_date:string;title:string;evidence:string};
export type ProjectLog=ProjectLogInput&{id:string;plan_id:string;scenario_id:string;parcel_id:string};
export type SavedProjectLog=ProjectLog&{created_at:string};
function validDay(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
export function buildProjectLog(id:string,plan:SavedStrategicPlan,scenarioId:string,parcelId:string,parcelIds:string[],input:ProjectLogInput,confirmed:boolean,today:string):ProjectLog{
 if(!confirmed||!id||!plan.id||plan.model_version!==1||!plan.entries.some(e=>e.scenario.id===scenarioId)||!parcelId||!parcelIds.includes(parcelId))throw Error('Bekreft prosjekt og parsell.');
 const title=input.title.trim(),evidence=input.evidence.trim();
 if(!Object.prototype.hasOwnProperty.call(projectLogLabels,input.kind)||!validDay(input.event_date)||input.event_date<'2000-01-01'||input.event_date>'2100-12-31'||!validDay(today)||(input.kind!=='planned'&&input.event_date>today)||!title||title.length>150||!evidence||evidence.length>2000)throw Error('Kontroller dato, type, tittel og dokumentasjonsgrunnlag.');
 return {id,plan_id:plan.id,scenario_id:scenarioId,parcel_id:parcelId,kind:input.kind,event_date:input.event_date,title,evidence};
}
export function sameProjectLog(a:ProjectLog,b:ProjectLog){return (['id','plan_id','scenario_id','parcel_id','kind','event_date','title','evidence'] as const).every(k=>a[k]===b[k]);}
