export const circularLabels={prunings_collected:'Beskjæringsrester samlet',compost_prepared:'Kompost klargjort',material_stored:'Organisk materiale lagt på lager',poultry_rotation:'Avsluttet hønserotasjon'} as const;
export type CircularKind=keyof typeof circularLabels;
export type CircularEvent={id:string;parcel_id:string;title:string;event_type:'other';event_status:'completed';verified:true;date_precision:'exact';scope:'parcel';occurred_on:string;source_kind:'regenerative_manual';description:string|null;circular_kind:CircularKind;circular_material:string|null;circular_kg:number|null;circular_mass_basis:'measured'|'estimated'|null;circular_start:string|null;circular_birds:number|null};
export function madridDate(now=new Date()){
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 return ['year','month','day'].map(k=>p.find(x=>x.type===k)?.value).join('-');
}
function date(v:unknown):v is string{
 return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
}
export function validCircular(o:CircularEvent,today=madridDate()){
 if(!o.id||!o.parcel_id||o.event_type!=='other'||o.event_status!=='completed'||o.verified!==true||o.date_precision!=='exact'||o.scope!=='parcel'||o.source_kind!=='regenerative_manual'||!date(o.occurred_on)||o.occurred_on>today||!Object.hasOwn(circularLabels,o.circular_kind)||o.title!==circularLabels[o.circular_kind])return false;
 if(o.circular_kind==='poultry_rotation')return o.circular_material===null&&o.circular_kg===null&&o.circular_mass_basis===null&&date(o.circular_start)&&o.circular_start<=o.occurred_on&&Number.isInteger(o.circular_birds)&&o.circular_birds!>=1&&o.circular_birds!<=100000;
 return typeof o.circular_material==='string'&&o.circular_material.trim().length>0&&o.circular_material.length<=150&&o.circular_start===null&&o.circular_birds===null&&((o.circular_kg===null&&o.circular_mass_basis===null)||(typeof o.circular_kg==='number'&&Number.isFinite(o.circular_kg)&&o.circular_kg>=0&&o.circular_kg<=100000000&&['measured','estimated'].includes(o.circular_mass_basis||'')));
}
export function sameCircular(a:CircularEvent,b:CircularEvent){
 return (['id','parcel_id','title','event_type','event_status','verified','date_precision','scope','occurred_on','source_kind','description','circular_kind','circular_material','circular_kg','circular_mass_basis','circular_start','circular_birds'] as const).every(k=>(a[k]??null)===(b[k]??null));
}
