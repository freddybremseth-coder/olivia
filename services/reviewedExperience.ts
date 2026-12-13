export type ExperiencePoint={id:string;date:string;value:number;qualifier:'exact'|'below'|'above';ref?:string};
export type ExperienceComparison={key:string;label:string;unit:string;before:ExperiencePoint[];after:ExperiencePoint[];delta:number|null};
export type ExperienceDraft={parcel:string;kind:'regen'|'soil';comparison:ExperienceComparison;interpretation:string;limitations:string;reviewed:boolean};
export function buildExperience(d:ExperienceDraft,id:string){
 const c=d.comparison,a=c.before[0],b=c.after[0],note=d.interpretation.trim(),limits=d.limitations.trim();
 if(!d.reviewed||!d.parcel||!id||!['regen','soil'].includes(d.kind)||!note||note.length>1000||!limits||limits.length>1000||c.before.length!==1||c.after.length!==1||!a||!b||!a.id||!b.id||a.id===b.id||a.qualifier!=='exact'||b.qualifier!=='exact'||!Number.isFinite(a.value)||!Number.isFinite(b.value)||!Number.isFinite(c.delta)||c.delta!==b.value-a.value||a.date>=b.date||a.ref&&a.ref===b.ref)throw Error('Krever to entydige målinger og din vurdering med begrensninger.');
 return {id,knowledge_key:'reviewed-experience.'+id,subject_type:'parcel',subject_id:d.parcel,category:'reviewed_experience',statement:'Foreløpig gårdserfaring (ikke dokumentert årsak): '+c.label+' · '+a.date+': '+a.value+' '+c.unit+'; '+b.date+': '+b.value+' '+c.unit+'. Brukerens tolkning: '+note+'. Begrensninger: '+limits, value_json:{version:1,kind:d.kind,comparison:c,interpretation:note,limitations:limits,reviewed:true},confidence:0.5,status:'provisional',learned_from:'user_answer',source_ref:'Sesongsammenligning: '+a.id+' / '+b.id};
}
export function sameExperience(a:ReturnType<typeof buildExperience>,b:Record<string,unknown>){
 const canonical=(v:unknown):string=>v&&typeof v==='object'?(Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical((v as Record<string,unknown>)[k])).join(',')+'}'):JSON.stringify(v)??'null';
 return Object.entries(a).every(([k,v])=>canonical(v)===canonical(b[k]));
}
