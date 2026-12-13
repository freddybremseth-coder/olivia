import {regenSeries,percent,type RegenObservation} from './regenerativeMetrics';
import {soilSeries,madridDay,analytes,type SoilResult} from './soilLabMetrics';
import {harvestEvidence,type HarvestEvidence,type BatchEvidence} from './harvestEvidence';
export type History<T>={rows:T[];total:number;truncated:boolean};
type Point={id:string;date:string;value:number;qualifier:'exact'|'below'|'above';ref?:string};
type Series={key:string;label:string;unit:string;points:Point[]};
type Comparison={key:string;label:string;unit:string;before:Point[];after:Point[];delta:number|null};
function complete<T>(source:History<T>|null):source is History<T>{return !!source&&!source.truncated&&source.total===source.rows.length}
function compare(before:Series[],after:Series[]):Comparison[]{
 const a=new Map(before.map(x=>[x.key,x])),b=new Map(after.map(x=>[x.key,x]));
 return [...new Set([...a.keys(),...b.keys()])].sort().map(key=>{
  const x=a.get(key),y=b.get(key),meta=x||y!;
  const left=x?.points??[],right=y?.points??[];
  // A single exact result on both sides permits an arithmetic difference,
  // not a trend estimate. Keep repeated samples and censored results intact.
  const delta=left.length===1&&right.length===1&&left[0].qualifier==='exact'&&right[0].qualifier==='exact'&&left[0].id!==right[0].id&&(!left[0].ref||left[0].ref!==right[0].ref)?right[0].value-left[0].value:null;
  return {key,label:meta.label,unit:meta.unit,before:left,after:right,delta};
 });
}
export function compareRegen(a:History<RegenObservation>|null,b:History<RegenObservation>|null,parcel:string,yearA:number,yearB:number,now=new Date()){
 if(!complete(a)||!complete(b))return null;
 const series=(rows:RegenObservation[],year:number):Series[]=>regenSeries(rows.filter(o=>Number.isFinite(Date.parse(o.observed_at))&&madridDay(new Date(o.observed_at)).startsWith(year+'-')),parcel,now).groups.flatMap(g=>{
  const first=g.points[0];
  return (['regen_cover_points','regen_erosion_points'] as const).flatMap(metric=>{
   const months=new Map<string,Point[]>();
   for(const o of g.points){
    const value=percent(o[metric],o.regen_points);if(value===null)continue;
    const date=madridDay(new Date(o.observed_at)),month=date.slice(5,7);
    const list=months.get(month)||[];list.push({id:o.id,date,value,qualifier:'exact'});months.set(month,list);
   }
   return [...months].map(([month,points])=>({key:JSON.stringify([g.key,metric,month]),label:first.regen_site+' · '+first.regen_points+' punkter · '+(metric==='regen_cover_points'?'Levende plantedekke':'Synlige erosjonstegn')+' · måned '+month,unit:'%',points}));
  });
 });
 return compare(series(a.rows,yearA),series(b.rows,yearB));
}
export function compareSoil(a:History<SoilResult>|null,b:History<SoilResult>|null,parcel:string,yearA:number,yearB:number,now=new Date()){
 if(!complete(a)||!complete(b))return null;
 const series=(rows:SoilResult[],year:number):Series[]=>soilSeries(rows.filter(o=>typeof o.sampled_on==='string'&&o.sampled_on.startsWith(year+'-')),parcel,madridDay(now)).groups.flatMap(g=>{
  const first=g.points[0],months=new Map<string,Point[]>();
  for(const o of g.points){const month=o.sampled_on.slice(5,7),list=months.get(month)||[];list.push({id:o.id,date:o.sampled_on,value:o.value,qualifier:o.qualifier,ref:o.sample_ref});months.set(month,list);}
  return [...months].map(([month,points])=>({key:JSON.stringify([g.key,month]),label:analytes[first.analyte].label+' · '+first.site+' · '+first.depth_from_cm+'–'+first.depth_to_cm+' cm · '+first.lab+' · '+first.method+' · måned '+month,unit:first.unit,points}));
 });
 return compare(series(a.rows,yearA),series(b.rows,yearB));
}
export function compareHarvest(rows:HarvestEvidence[],batches:BatchEvidence[],parcel:string,seasonA:string,seasonB:string,now=new Date(),coverage=true){
 if(!coverage)return null;
 const a=harvestEvidence(rows,batches,seasonA,now,true).groups.filter(x=>x.parcelId===parcel);
 const b=harvestEvidence(rows,batches,seasonB,now,true).groups.filter(x=>x.parcelId===parcel);
 return [...new Set([...a,...b].map(x=>x.variety))].map(variety=>({variety,before:a.find(x=>x.variety===variety)??null,after:b.find(x=>x.variety===variety)??null}));
}
