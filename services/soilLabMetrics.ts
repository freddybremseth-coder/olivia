export const analytes={ph:{label:'pH',units:['pH']},organic_matter:{label:'Organisk materiale',units:['%']},organic_carbon:{label:'Organisk karbon',units:['%']},total_n:{label:'Totalt nitrogen',units:['%','mg/kg']},nitrate_n:{label:'Nitrat-N',units:['mg/kg']},phosphorus:{label:'Fosfor (P)',units:['mg/kg']},potassium:{label:'Kalium (K)',units:['mg/kg']},ec:{label:'Elektrisk ledningsevne (EC)',units:['dS/m','mS/cm','uS/cm']}} as const;
export type Analyte=keyof typeof analytes;
export type SoilResult={id:string;parcel_id:string;site:string;sample_ref:string;lab:string;sampled_on:string;reported_on:string;depth_from_cm:number;depth_to_cm:number;analyte:Analyte;method:string;unit:string;qualifier:'exact'|'below'|'above';value:number;notes:string|null};
export function madridDay(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 return ['year','month','day'].map(k=>parts.find(p=>p.type===k)?.value).join('-');
}
function date(s:string){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s}
const str=(s:unknown,max:number)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const number=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
export function validSoil(o:SoilResult,today=madridDay()){
 if(!o.id||!o.parcel_id||!str(o.site,100)||o.site!==o.site.trim()||!str(o.sample_ref,150)||!str(o.lab,150)||!str(o.method,200)||!date(o.sampled_on)||!date(o.reported_on)||o.sampled_on>o.reported_on||o.reported_on>today||!number(o.depth_from_cm)||!number(o.depth_to_cm)||o.depth_from_cm<0||o.depth_to_cm<=o.depth_from_cm||o.depth_to_cm>1000||!Object.hasOwn(analytes,o.analyte)||!(analytes[o.analyte].units as readonly string[]).includes(o.unit)||!['exact','below','above'].includes(o.qualifier)||!number(o.value)||o.value<0||o.value>1000000000||!(o.notes===null||typeof o.notes==='string'&&o.notes.length<=4000))return false;
 return !(o.analyte==='ph'&&o.value>14||o.unit==='%'&&o.value>100);
}
export function soilSeries(rows:SoilResult[],parcelId:string,today=madridDay()){
 const groups=new Map<string,SoilResult[]>();let excluded=0;
 for(const o of rows){if(o.parcel_id!==parcelId||!validSoil(o,today)){excluded++;continue}
 const key=JSON.stringify([o.site,o.depth_from_cm,o.depth_to_cm,o.analyte,o.lab,o.method,o.unit]);const list=groups.get(key)||[];list.push(o);groups.set(key,list)}
 return {excluded,groups:[...groups].map(([key,points])=>({key,points:points.sort((a,b)=>a.sampled_on.localeCompare(b.sampled_on)||a.id.localeCompare(b.id))}))};
}
export function sameSoil(a:SoilResult,b:SoilResult){
 return (['id','parcel_id','site','sample_ref','lab','sampled_on','reported_on','depth_from_cm','depth_to_cm','analyte','method','unit','qualifier','value','notes'] as const).every(k=>(a[k]??null)===(b[k]??null));
}
