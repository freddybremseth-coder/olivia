import type {SavedStrategicPlan} from './strategicInvestmentPlan';
export const projectMetrics={
 trees_planted:{label:'Plantede trær ved kontrolltidspunkt',unit:'trær',point:true,decimals:0},
 tree_survival:{label:'Overlevende trær i opprinnelig gruppe',unit:'trær',point:true,decimals:0},
 height_cm:{label:'Trehøyde (oppgi individ eller utvalg)',unit:'cm',point:true,decimals:3},
 water_liters:{label:'Vannforbruk i perioden',unit:'liter',point:false,decimals:3},
 labor_hours:{label:'Arbeidstimer i perioden',unit:'timer',point:false,decimals:3},
 energy_kwh:{label:'Energiforbruk i perioden',unit:'kWh',point:false,decimals:3},
 establishment_eur:{label:'Etableringskostnad i perioden',unit:'EUR',point:false,decimals:2},
 harvest_kg:{label:'Høstet mengde i perioden',unit:'kg',point:false,decimals:3}
} as const;
export type MetricKey=keyof typeof projectMetrics;
export type MetricMethod='measured'|'documented'|'estimated';
export const metricMethods:Record<MetricMethod,string>={measured:'Målt',documented:'Dokumentert',estimated:'Estimert'};
export type MetricDraft={metric:MetricKey;period_start:string;period_end:string;value:string;denominator:string;method:MetricMethod;scope_note:string;evidence:string};
export type ProjectMetric=Omit<MetricDraft,'value'|'denominator'>&{id:string;plan_id:string;scenario_id:string;parcel_id:string;value:number;denominator:number|null};
export type SavedProjectMetric=ProjectMetric&{created_at:string};
function validDay(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
function parse(v:string,decimals:number){const s=v.trim().replace(',','.');if(!/^\d+(?:\.\d+)?$/.test(s)||(s.split('.')[1]?.length??0)>decimals)return null;const n=Number(s);return Number.isFinite(n)&&n>=0&&n<=1e9?n:null;}
export function buildProjectMetric(id:string,plan:SavedStrategicPlan,scenarioId:string,parcelId:string,parcelIds:string[],d:MetricDraft,confirmed:boolean,today:string):ProjectMetric{
 if(!confirmed||!id||!plan.id||plan.model_version!==1||!plan.entries.some(e=>e.scenario.id===scenarioId)||!parcelIds.includes(parcelId)||!parcelId)throw Error('Bekreft prosjekt og parsell.');
 if(!Object.prototype.hasOwnProperty.call(projectMetrics,d.metric)||!Object.prototype.hasOwnProperty.call(metricMethods,d.method))throw Error('Ugyldig måletype.');
 const m=projectMetrics[d.metric],start=d.period_start,end=m.point?start:d.period_end;
 const value=parse(d.value,m.decimals),denominator=d.metric==='tree_survival'?parse(d.denominator,0):null;
 if(!validDay(today)||!validDay(start)||!validDay(end)||start<'2000-01-01'||end>'2100-12-31'||start>end||end>today||value===null||d.metric==='tree_survival'&&(denominator===null||denominator<1||value>denominator))throw Error('Kontroller periode, måleverdi og eventuelt opprinnelig antall trær.');
 const scope_note=d.scope_note.trim(),evidence=d.evidence.trim();
 if(!scope_note||scope_note.length>500||!evidence||evidence.length>2000)throw Error('Oppgi måleomfang og dokumentasjon.');
 return {id,plan_id:plan.id,scenario_id:scenarioId,parcel_id:parcelId,metric:d.metric,period_start:start,period_end:end,value,denominator,method:d.method,scope_note,evidence};
}
export function sameProjectMetric(a:ProjectMetric,b:ProjectMetric){return (['id','plan_id','scenario_id','parcel_id','metric','period_start','period_end','value','denominator','method','scope_note','evidence'] as const).every(k=>a[k]===b[k]);}
export function survivalPct(row:ProjectMetric){return row.metric==='tree_survival'&&Number.isInteger(row.denominator)&&row.denominator!>0&&Number.isInteger(row.value)&&row.value>=0&&row.value<=row.denominator!?100*row.value/row.denominator!:null;}
