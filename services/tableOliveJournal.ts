import type {Batch} from '../types';

export type SaltBasis='mass_percent'|'g_per_l';
export type JournalEntry={id:string;at:string;recordedAt:string;point:string;method:string;kind:'measurement'|'deviation'|'resolution';ph?:number;salt?:number;saltBasis?:SaltBasis;temperature?:number;note:string;resolves?:string;documentRef?:string};
export type JournalInput={at:string;point:string;method:string;kind:JournalEntry['kind'];ph:string;salt:string;saltBasis:SaltBasis|'';temperature:string;note:string;resolves:string;documentRef:string};
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const validDate=(v:unknown):v is string=>typeof v==='string'&&Number.isFinite(Date.parse(v));
export function readTableJournal(metadata:Batch['metadata']):JournalEntry[]{
 const raw=metadata?.table_olive_journal;
 if(!Array.isArray(raw))return [];
 return raw.filter((r):r is JournalEntry=>!!r&&typeof r.id==='string'&&validDate(r.at)&&validDate(r.recordedAt)&&typeof r.point==='string'&&typeof r.method==='string'&&typeof r.note==='string'&&['measurement','deviation','resolution'].includes(r.kind));
}
export function unresolvedJournalDeviations(rows:JournalEntry[]):JournalEntry[]{
 return rows.filter(r=>r.kind==='deviation'&&!rows.some(x=>x.kind==='resolution'&&x.resolves===r.id&&x.point===r.point&&!!x.documentRef?.trim()&&!!x.note.trim()&&Date.parse(x.at)>=Date.parse(r.at)));
}
export function buildJournalEntry(form:JournalInput,rows:JournalEntry[],harvestDate:string,now=new Date()):JournalEntry{
 const at=new Date(form.at);
 if(!form.at||!Number.isFinite(at.getTime())||at.getTime()>now.getTime()+60000||form.at.slice(0,10)<harvestDate.slice(0,10))throw new Error('Velg faktisk tidspunkt mellom høstedato og nå.');
 const val=(s:string)=>s.trim()===''?undefined:Number(s);
 const ph=form.kind==='measurement'?val(form.ph):undefined,salt=form.kind==='measurement'?val(form.salt):undefined,temperature=form.kind==='measurement'?val(form.temperature):undefined;
 if(ph!==undefined&&(!finite(ph)||ph<0||ph>14))throw new Error('pH må være et gyldig tall mellom 0 og 14.');
 if(salt!==undefined&&(!finite(salt)||salt<0||!['mass_percent','g_per_l'].includes(form.saltBasis)||(form.saltBasis==='mass_percent'&&salt>100)))throw new Error('Registrer gyldig saltmåling og enhet.');
 if(temperature!==undefined&&(!finite(temperature)||temperature< -273.15))throw new Error('Registrer gyldig temperatur i °C.');
 if(!form.point.trim())throw new Error('Registrer prøvepunkt eller beholder.');
 if(form.kind==='measurement'&&(!form.method.trim()||[ph,salt,temperature].every(v=>v===undefined)))throw new Error('Registrer målemetode og minst én faktisk måling.');
 if(form.kind!=='measurement'&&!form.note.trim())throw new Error('Beskriv avvik eller dokumentert avviksbehandling.');
 if(form.kind==='resolution'){
  const target=unresolvedJournalDeviations(rows).find(r=>r.id===form.resolves);
  if(!target||target.point!==form.point.trim()||!form.documentRef.trim()||at.getTime()<Date.parse(target.at))throw new Error('Velg et åpent avvik fra samme prøvepunkt, dokumentreferanse og tidspunkt etter avviket.');
 }
 return {id:crypto.randomUUID(),at:at.toISOString(),recordedAt:now.toISOString(),point:form.point.trim(),method:form.method.trim(),kind:form.kind,ph,salt,saltBasis:salt!==undefined?form.saltBasis as SaltBasis:undefined,temperature,note:form.note.trim(),resolves:form.kind==='resolution'?form.resolves:undefined,documentRef:form.documentRef.trim()||undefined};
}
export function comparableMeasurements(rows:JournalEntry[],point:string,method:string){
 return rows.filter(r=>r.kind==='measurement'&&r.point===point&&r.method===method).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
}
export function phIncreased(rows:JournalEntry[]):boolean{
 const p=rows.filter(r=>finite(r.ph));
 return p.length>=2&&p[p.length-1].ph!>p[p.length-2].ph!;
}
