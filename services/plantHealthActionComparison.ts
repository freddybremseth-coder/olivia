import type {FarmObservation} from '../types/farmIoT';
import {plantMeasurement,type PlantPoint} from './plantHealthSeries';

export type PlantAction={id:string;parcelId:string;day:string;title:string;source:'journal'|'field_operations'};
export type ActionPair={key:string;before:PlantPoint|null;after:PlantPoint|null};
const DAY=86400000;
export const ACTION_COMPARE_DAYS=30;
const madridDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'});
function dayAt(value:string):string|null{
 const d=new Date(value);if(!Number.isFinite(d.getTime()))return null;
 const parts=madridDay.formatToParts(d);
 const get=(k:string)=>parts.find(p=>p.type===k)?.value;
 return get('year')+'-'+get('month')+'-'+get('day');
}
function ordinal(day:string):number{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return NaN;
 const t=Date.parse(day+'T00:00:00Z');
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===day?t/DAY:NaN;
}
export function normalizePlantActions(events:any[],operations:any[],parcelId:string,now=new Date()):PlantAction[]{
 const today=dayAt(now.toISOString())!;
 const valid=(r:any,day:string)=>r.parcel_id===parcelId&&typeof r.id==='string'&&Number.isFinite(ordinal(day))&&day<=today;
 const actions:PlantAction[]=[];
 for(const e of events){
  if(e.verified!==true||e.event_status!=='completed'||e.date_precision!=='exact'||e.scope!=='parcel'||!valid(e,e.occurred_on))continue;
  if(!['pruning','cultivation','desuckering','soil_work','fertilization','irrigation','spraying','pest_control','disease_control'].includes(e.event_type))continue;
  actions.push({id:'journal:'+e.id,parcelId,day:e.occurred_on,title:e.title||e.event_type,source:'journal'});
 }
 for(const o of operations){
  if(!valid(o,o.date)||!['phytosanitary','fertilization'].includes(o.operation_type))continue;
  actions.push({id:'operation:'+o.id,parcelId,day:o.date,title:(o.operation_type==='phytosanitary'?'Plantevern: ':'Gjødsling: ')+(o.product_name||'Produkt ikke registrert'),source:'field_operations'});
 }
 return actions.sort((a,b)=>b.day.localeCompare(a.day)||a.id.localeCompare(b.id));
}
export function comparePlantAction(action:PlantAction,rows:FarmObservation[],now=new Date()):ActionPair[]{
 const target=ordinal(action.day);if(!Number.isFinite(target))return [];
 const groups=new Map<string,ActionPair>();
 for(const row of rows){
  if(row.parcel_id!==action.parcelId)continue;
  const point=plantMeasurement(row,now);if(!point)continue;
  const date=dayAt(point.at);if(!date)continue;
  const gap=ordinal(date)-target;
  if(gap===0||Math.abs(gap)>ACTION_COMPARE_DAYS)continue;
  // A catch integrates the preceding monitoring interval. Exclude after-points
  // whose interval could contain the action day, even if measured later.
  if(point.kind==='fly'&&gap>0){
    const first=dayAt(new Date(Date.parse(point.at)-point.denominator*DAY).toISOString());
    if(!first||ordinal(first)<=target)continue;
  }
  const key=(point.kind==='fly'?'fly:'+point.trapId:point.kind)+'|'+point.certainty;
  const pair=groups.get(key)||{key,before:null,after:null};
  if(gap<0&&(!pair.before||Date.parse(point.at)>Date.parse(pair.before.at)))pair.before=point;
  if(gap>0&&(!pair.after||Date.parse(point.at)<Date.parse(pair.after.at)))pair.after=point;
  groups.set(key,pair);
 }
 return [...groups.values()].sort((a,b)=>a.key.localeCompare(b.key));
}
