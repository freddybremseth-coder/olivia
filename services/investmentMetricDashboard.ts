import {projectMetrics,metricMethods,survivalPct,type SavedProjectMetric,type MetricKey} from './investmentProjectMetrics';
export type MetricHistory={rows:SavedProjectMetric[];total:number};
const day=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const duration=(r:SavedProjectMetric)=>Math.round((Date.parse(r.period_end)-Date.parse(r.period_start))/86400000)+1;
const groupKey=(r:SavedProjectMetric)=>JSON.stringify([r.plan_id,r.scenario_id,r.parcel_id,r.metric,r.method,r.scope_note.trim(),r.denominator]);
export function metricHistoryGroups(history:MetricHistory,planId:string,scenarioId:string,parcelId:string,today:string){
 if(history.total!==history.rows.length||!day(today)||new Set(history.rows.map(r=>r.id)).size!==history.rows.length)return null;
 const groups=new Map<string,SavedProjectMetric[]>();
 for(const r of history.rows){
  if(r.plan_id!==planId||r.scenario_id!==scenarioId||r.parcel_id!==parcelId||!Object.prototype.hasOwnProperty.call(projectMetrics,r.metric)||!Object.prototype.hasOwnProperty.call(metricMethods,r.method)||!day(r.period_start)||!day(r.period_end)||r.period_start>r.period_end||r.period_end>today||typeof r.value!=='number'||!Number.isFinite(r.value)||r.value<0||r.value>1e9||!r.scope_note.trim()||!r.evidence.trim())return null;
  const def=projectMetrics[r.metric];
  if(def.point&&r.period_start!==r.period_end||def.decimals===0&&!Number.isInteger(r.value)||r.metric==='tree_survival'&&survivalPct(r)===null||r.metric!=='tree_survival'&&r.denominator!==null)return null;
  const key=groupKey(r),g=groups.get(key)??[];g.push(r);groups.set(key,g);
 }
 return [...groups].map(([key,rows])=>{
  rows.sort((a,b)=>a.period_start.localeCompare(b.period_start)||a.period_end.localeCompare(b.period_end)||a.id.localeCompare(b.id));
  const ambiguous=rows.some((a,i)=>rows.slice(0,i).some(b=>b.period_end>=a.period_start));
  return {key,metric:rows[0].metric as MetricKey,method:rows[0].method,scope:rows[0].scope_note.trim(),denominator:rows[0].denominator,rows,ambiguous};
 });
}
export type MetricGroup=NonNullable<ReturnType<typeof metricHistoryGroups>>[number];
export function compareMetricPoints(group:MetricGroup,aId:string,bId:string,confirmed:boolean){
 if(!confirmed||group.ambiguous)return null;
 const a=group.rows.find(r=>r.id===aId),b=group.rows.find(r=>r.id===bId);
 if(!a||!b||a.period_end>=b.period_start||groupKey(a)!==groupKey(b)||duration(a)!==duration(b))return null;
 const survival=a.metric==='tree_survival',x=survival?survivalPct(a):a.value,y=survival?survivalPct(b):b.value;
 if(x===null||y===null)return null;
 return {before:x,after:y,delta:y-x,unit:survival?'prosentpoeng':projectMetrics[a.metric].unit,valueUnit:survival?'%':projectMetrics[a.metric].unit,days:duration(a),estimated:a.method==='estimated'};
}
