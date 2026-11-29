import React,{useEffect,useRef,useState} from 'react';
import {REVIEW_TOPICS,fetchReferenceReviews,submitOliveReference,decideOliveReference,safeReferenceUrl,type ReviewTopic,type ReviewedReference,type ReviewStatus} from '../services/oliveReferenceReviews';

const statusLabel:Record<ReviewStatus,string>={pending:'Til vurdering',approved:'Godkjent internt',rejected:'Avvist',withdrawn:'Trukket tilbake'};
const inputClass='w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white';
const buttonClass='rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-bold text-white disabled:opacity-40';
const emptyForm={summary:'',relevance:'',limitations:'',note:'',readSource:false};
function ReferenceReviewCard({row,onChange}:{row:ReviewedReference;onChange:()=>void}){
 const [form,setForm]=useState({...emptyForm});
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 const set=(key:'summary'|'relevance'|'limitations'|'note',value:string)=>setForm(f=>({...f,[key]:value}));
 let link:string|undefined;try{link=safeReferenceUrl(row.source_url);}catch{}
 async function act(decision:'approved'|'rejected'|'withdrawn'){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');
  try{await decideOliveReference(row.id,{decision,...form});onChange();}
  catch(e){setError(e instanceof Error?e.message:'Kunne ikke lagre vurderingen. Oppdater før nytt forsøk.');}
  finally{lock.current=false;setBusy(false);}
 }
 const canApprove=form.readSource&&form.summary.trim().length>=20&&form.relevance.trim().length>=10&&form.limitations.trim().length>=10;
 return <article className="rounded-xl border border-white/10 p-3 space-y-3">
 <p className="text-xs text-cyan-300">{statusLabel[row.status]} · {REVIEW_TOPICS[row.topic]} · {row.source_date||'Publikasjonsdato ukjent'}</p>
 {link?<a href={link} target="_blank" rel="noreferrer" className="text-sm font-bold text-white underline">{row.title}</a>:<p className="text-sm font-bold text-white">{row.title} (ugyldig kildelenke)</p>}
 {row.status==='pending'?<details><summary className="cursor-pointer font-bold text-sm text-green-200">Vurder kilden</summary><div className="space-y-3 mt-3">
 <label className="block text-xs text-slate-400">Dokumentert faglig funn (ikke lim inn hele artikkelen)<textarea className={inputClass} rows={4} maxLength={2000} value={form.summary} onChange={e=>set('summary',e.target.value)}/></label>
 <label className="block text-xs text-slate-400">Relevans for Biar og dyrkingssystemet<textarea className={inputClass} rows={2} maxLength={1000} value={form.relevance} onChange={e=>set('relevance',e.target.value)}/></label>
 <label className="block text-xs text-slate-400">Begrensninger: studietype, klima, sort, målinger og usikkerhet<textarea className={inputClass} rows={3} maxLength={1500} value={form.limitations} onChange={e=>set('limitations',e.target.value)}/></label>
 <label className="flex items-start gap-2 text-xs text-slate-300"><input className="mt-1" type="checkbox" checked={form.readSource} onChange={e=>setForm(f=>({...f,readSource:e.target.checked}))}/>Jeg har lest kilden og kontrollert at sammendraget og begrensningene stemmer. Godkjenning er intern faglig vurdering, ikke myndighetsgodkjenning.</label>
 <label className="block text-xs text-slate-400">Vurderingsnotat / avslagsgrunn<textarea className={inputClass} maxLength={1000} value={form.note} onChange={e=>set('note',e.target.value)}/></label>
 <div className="flex flex-wrap gap-2"><button type="button" className={buttonClass+' bg-green-500/15'} disabled={busy||!canApprove||!link} onClick={()=>void act('approved')}>Godkjenn som tilleggskunnskap</button><button type="button" className={buttonClass} disabled={busy||form.note.trim().length<5} onClick={()=>void act('rejected')}>Avvis</button></div>
 </div></details>:<div className="space-y-2 text-sm text-slate-300">
 {row.summary&&<p><b>Funn:</b> {row.summary}</p>}
 {row.relevance&&<p><b>Relevans:</b> {row.relevance}</p>}
 {row.limitations&&<p><b>Begrensninger:</b> {row.limitations}</p>}
 {row.review_note&&<p><b>Vurdering:</b> {row.review_note}</p>}
 {row.reviewed_at&&<p className="text-xs text-slate-400">Vurdert {new Date(row.reviewed_at).toLocaleString('nb-NO',{timeZone:'Europe/Madrid'})}</p>}
 {row.status==='approved'&&<details><summary className="cursor-pointer text-xs text-amber-300">Trekk tilbake referansen</summary><label className="block text-xs text-slate-400 mt-2">Begrunnelse<textarea className={inputClass} maxLength={1000} value={form.note} onChange={e=>set('note',e.target.value)}/></label><button type="button" className={buttonClass} disabled={busy||form.note.trim().length<5} onClick={()=>void act('withdrawn')}>Trekk tilbake</button></details>}
 </div>}
 {error&&<p role="alert" className="text-xs text-amber-300">{error}</p>}
 </article>;
}
export default function OliveReferenceReviewPanel({revision=0}:{revision?:number}){
 const [rows,setRows]=useState<ReviewedReference[]>([]),[filter,setFilter]=useState<ReviewStatus>('pending');
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [title,setTitle]=useState(''),[url,setUrl]=useState(''),[topic,setTopic]=useState<ReviewTopic>('cultivation'),[date,setDate]=useState('');
 const [saving,setSaving]=useState(false);
 const seq=useRef(0),lock=useRef(false);
 async function load(){
  const id=++seq.current;setLoading(true);setError('');
  try{const data=await fetchReferenceReviews(filter);if(id===seq.current)setRows(data);}
  catch(e){if(id===seq.current){setRows([]);setError(e instanceof Error?e.message:'Kunne ikke hente faglige vurderinger.');}}
  finally{if(id===seq.current)setLoading(false);}
 }
 useEffect(()=>{void load();return()=>{seq.current++;};},[filter,revision]);
 async function add(){
  if(lock.current)return;
  lock.current=true;setSaving(true);setError('');setNotice('');
  try{const row=await submitOliveReference({url,title,topic,date});setNotice('Kilden er registrert · '+statusLabel[row.status]+'. Samme lenke opprettes ikke på nytt.');setUrl('');setTitle('');setDate('');if(filter!==row.status)setFilter(row.status);else await load();}
  catch(e){setError(e instanceof Error?e.message:'Kunne ikke registrere kilden.');}
  finally{lock.current=false;setSaving(false);}
 }
 return <section className="rounded-2xl border border-cyan-500/20 p-4 space-y-4">
 <h3 className="font-bold text-white">Faglig vurdering og godkjenning</h3>
 <p className="text-xs text-slate-400">Registrer kilder fra forskningsoversikten, kunnskapsvakten eller myndighetene. Bare internt godkjent materiale kan brukes som tillegg til fagbiblioteket. Ikke registrer private gårdsopplysninger her. Tilleggsmateriale overstyrer ikke sikkerhetskrav eller gjeldende regelverk.</p>
 <details><summary className="cursor-pointer font-bold text-sm text-cyan-200">Legg til kilde manuelt</summary>
 <div className="space-y-2 mt-3"><label className="block text-xs text-slate-400">Tittel<input className={inputClass} value={title} maxLength={500} onChange={e=>setTitle(e.target.value)}/></label><label className="block text-xs text-slate-400">Offentlig HTTPS-kildelenke<input className={inputClass} type="url" value={url} maxLength={1000} onChange={e=>setUrl(e.target.value)}/></label><label className="block text-xs text-slate-400">Fagområde<select className={inputClass+' bg-slate-900'} value={topic} onChange={e=>setTopic(e.target.value as ReviewTopic)}>{Object.entries(REVIEW_TOPICS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label className="block text-xs text-slate-400">Kildedato (hvis kjent)<input className={inputClass} value={date} maxLength={30} onChange={e=>setDate(e.target.value)}/></label><button type="button" className={buttonClass} disabled={saving||title.trim().length<3||!url.trim()} onClick={()=>void add()}>Legg til vurdering</button></div></details>
 {notice&&<p role="status" className="text-sm text-green-300">{notice}</p>}
 {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}
 <label className="block text-xs text-slate-400">Vis status<select className={inputClass+' bg-slate-900'} value={filter} onChange={e=>setFilter(e.target.value as ReviewStatus)}>{Object.entries(statusLabel).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <div className="flex items-center justify-between"><p className="text-xs text-slate-400">{loading?'Henter …':rows.length+' vist · maks 150'}</p><button className={buttonClass} type="button" disabled={loading} onClick={()=>void load()}>Oppdater</button></div>
 {!loading&&!rows.length&&!error&&<p className="text-sm text-slate-400">Ingen referanser med denne statusen.</p>}
 {!loading&&rows.map(row=><ReferenceReviewCard key={row.id+':'+row.status} row={row} onChange={()=>void load()}/>)}
 </section>;
}
