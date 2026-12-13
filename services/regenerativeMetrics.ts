export const REGEN_TITLE='Regenerativt · Fast feltkontroll';
export type RegenObservation={id:string;parcel_id:string;title:string;category:string;observed_at:string;notes:string|null;regen_site:string;regen_protocol:'fixed_points_v1';regen_points:number;regen_cover_points:number|null;regen_erosion_points:number|null};
export function validRegen(o:RegenObservation,now=new Date()):boolean{
 const n=o.regen_points;
 const count=(v:number|null)=>v===null||(Number.isInteger(v)&&v>=0&&v<=n);
 const t=Date.parse(o.observed_at);
 return typeof o.id==='string'&&!!o.id&&typeof o.parcel_id==='string'&&!!o.parcel_id&&o.title===REGEN_TITLE&&o.category==='soil'&&typeof o.regen_site==='string'&&o.regen_site===o.regen_site.trim()&&o.regen_site.length>0&&o.regen_site.length<=100&&o.regen_protocol==='fixed_points_v1'&&Number.isInteger(n)&&n>=1&&n<=10000&&count(o.regen_cover_points)&&count(o.regen_erosion_points)&&(o.regen_cover_points!==null||o.regen_erosion_points!==null)&&Number.isFinite(t)&&t<=now.getTime();
}
export function regenSeries(rows:RegenObservation[],parcelId:string,now=new Date()){
 const groups=new Map<string,RegenObservation[]>();let excluded=0;
 for(const o of rows){if(o.parcel_id!==parcelId||!validRegen(o,now)){excluded++;continue}
 const key=JSON.stringify([o.regen_site,o.regen_protocol,o.regen_points]);const list=groups.get(key)||[];list.push(o);groups.set(key,list)}
 return {excluded,groups:[...groups].map(([key,points])=>({key,points:points.sort((a,b)=>Date.parse(a.observed_at)-Date.parse(b.observed_at)||a.id.localeCompare(b.id))}))};
}
export function sameRegen(a:RegenObservation,b:RegenObservation){
 return Date.parse(a.observed_at)===Date.parse(b.observed_at)&&(['id','parcel_id','title','category','notes','regen_site','regen_protocol','regen_points','regen_cover_points','regen_erosion_points'] as const).every(k=>(a[k]??null)===(b[k]??null));
}
export function percent(count:number|null,total:number){return count===null?null:100*count/total}
