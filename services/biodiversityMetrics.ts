export const BIO_TITLE='Regenerativt · Biologisk mangfold';
export const bioLabels={flower_visits:'Insektbesøk på blomster',beneficial_sightings:'Observasjoner av mulige nyttedyr',earthworms:'Meitemark i undersøkt jordprøve'} as const;
export type BioKind=keyof typeof bioLabels;
export type BioObservation={id:string;parcel_id:string;title:string;category:string;observed_at:string;notes:string|null;bio_site:string;bio_kind:BioKind;bio_count:number;bio_minutes:number|null;bio_area_cm2:number|null;bio_depth_cm:number|null;bio_certainty:'unverified'|'visual'|'confirmed'};
const integer=(n:unknown,min:number,max:number)=>typeof n==='number'&&Number.isInteger(n)&&n>=min&&n<=max;
export function validBio(o:BioObservation,now=new Date()){
 const t=Date.parse(o.observed_at);
 return !!o.id&&!!o.parcel_id&&o.title===BIO_TITLE&&o.category==='soil'&&typeof o.bio_site==='string'&&o.bio_site.trim()===o.bio_site&&o.bio_site.length>0&&o.bio_site.length<=100&&integer(o.bio_count,0,1000000)&&['unverified','visual','confirmed'].includes(o.bio_certainty)&&Number.isFinite(t)&&t<=now.getTime()&&(
 (['flower_visits','beneficial_sightings'].includes(o.bio_kind)&&integer(o.bio_minutes,1,240)&&o.bio_area_cm2===null&&o.bio_depth_cm===null)||
 (o.bio_kind==='earthworms'&&o.bio_minutes===null&&integer(o.bio_area_cm2,1,100000)&&integer(o.bio_depth_cm,1,100)));
}
export function bioSeries(rows:BioObservation[],parcelId:string,now=new Date()){
 const groups=new Map<string,BioObservation[]>();let excluded=0;
 for(const o of rows){if(o.parcel_id!==parcelId||!validBio(o,now)){excluded++;continue}
 const key=JSON.stringify([o.bio_site,o.bio_kind,o.bio_minutes,o.bio_area_cm2,o.bio_depth_cm,o.bio_certainty]);const list=groups.get(key)||[];list.push(o);groups.set(key,list)}
 return {excluded,groups:[...groups].map(([key,points])=>({key,points:points.sort((a,b)=>Date.parse(a.observed_at)-Date.parse(b.observed_at)||a.id.localeCompare(b.id))}))};
}
export function sameBio(a:BioObservation,b:BioObservation){
 return Date.parse(a.observed_at)===Date.parse(b.observed_at)&&(['id','parcel_id','title','category','notes','bio_site','bio_kind','bio_count','bio_minutes','bio_area_cm2','bio_depth_cm','bio_certainty'] as const).every(k=>(a[k]??null)===(b[k]??null));
}
