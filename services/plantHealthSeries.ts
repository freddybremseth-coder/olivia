import type {FarmObservation} from '../types/farmIoT';
export type PlantKind='fly'|'fruit'|'repilo';
export type PlantPoint={id:string;at:string;kind:PlantKind;count:number;denominator:number;value:number;trapId:string|null;certainty:'unverified'|'visual'|'confirmed'};
export function plantMeasurement(o:FarmObservation,now=new Date()):PlantPoint|null{
 const k=o.plant_kind,c=o.plant_count;
 const at=Date.parse(o.observed_at);
 if(!Number.isFinite(at)||at>now.getTime()||typeof c!=='number'||!Number.isSafeInteger(c)||c<0||!o.parcel_id)return null;
 if(!['unverified','visual','confirmed'].includes(o.plant_certainty||''))return null;
 const certainty=o.plant_certainty!;
 if(k==='fly'){
  const d=o.plant_monitoring_days,t=o.plant_trap_id?.trim();
  if(o.title!=='Plantehelse · Olivenflue – fellefangst'||o.category!=='pest'||!t||t.length>100||typeof d!=='number'||!Number.isFinite(d)||d<0.01||d>366||o.plant_sample!=null)return null;
  return {id:o.id,at:o.observed_at,kind:k,count:c,denominator:d,value:c/d,trapId:t,certainty};
 }
 if(k==='fruit'||k==='repilo'){
  const n=o.plant_sample;
  if(o.title!==(k==='fruit'?'Plantehelse · Olivenflue – fruktprøve':'Plantehelse · Repilo – bladprøve')||o.category!==(k==='fruit'?'pest':'disease')||typeof n!=='number'||!Number.isSafeInteger(n)||n<=0||c>n||o.plant_trap_id!=null||o.plant_monitoring_days!=null)return null;
  return {id:o.id,at:o.observed_at,kind:k,count:c,denominator:n,value:100*c/n,trapId:null,certainty};
 }
 return null;
}
export function plantSeries(rows:FarmObservation[],now=new Date()){
 const groups=new Map<string,PlantPoint[]>();let excluded=0;
 for(const row of rows){
  const p=plantMeasurement(row,now);if(!p){excluded++;continue}
  const key=p.kind==='fly'?'fly:'+p.trapId:p.kind;
  const list=groups.get(key)||[];list.push(p);groups.set(key,list);
 }
 return {excluded,groups:Array.from(groups,([key,points])=>({key,points:points.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.id.localeCompare(b.id))})).sort((a,b)=>a.key.localeCompare(b.key))};
}
