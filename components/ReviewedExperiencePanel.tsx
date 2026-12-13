import React,{useEffect,useRef,useState} from 'react';
import {buildExperience,type ExperienceComparison} from '../services/reviewedExperience';
import {fetchReviewedExperiences,saveReviewedExperience} from '../services/reviewedExperienceData';
const input='w-full rounded-xl border border-white/10 bg-[#181818] p-3 text-white';
export default function ReviewedExperiencePanel({parcel,regen,soil}:{parcel:string;regen:ExperienceComparison[]|null;soil:ExperienceComparison[]|null}){
 const choices=[...(regen??[]).map(c=>({kind:'regen' as const,c})),...(soil??[]).map(c=>({kind:'soil' as const,c}))].filter(x=>x.c.delta!==null);
 const [selected,setSelected]=useState(''),[note,setNote]=useState(''),[limits,setLimits]=useState(''),[reviewed,setReviewed]=useState(false);
 const [history,setHistory]=useState<Awaited<ReturnType<typeof fetchReviewedExperiences>>|null>(null),[historyError,setHistoryError]=useState(''),[revision,setRevision]=useState(0),[saving,setSaving]=useState(false),[retry,setRetry]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const pending=useRef<ReturnType<typeof buildExperience>|null>(null),lock=useRef(false);
 useEffect(()=>{let active=true;setHistory(null);setHistoryError('');fetchReviewedExperiences(parcel).then(h=>{if(active)setHistory(h)}).catch(()=>{if(active)setHistoryError('Historikken kunne ikke bekreftes.')});return()=>{active=false}},[parcel,revision]);
 const choice=choices.find(x=>JSON.stringify([x.kind,x.c.key,x.c.before[0]?.id,x.c.after[0]?.id])===selected);
 async function persist(){
  if(lock.current||!pending.current)return;
  lock.current=true;setSaving(true);setError('');setMessage('');
  try{await saveReviewedExperience(pending.current);pending.current=null;setRetry(false);setSelected('');setNote('');setLimits('');setReviewed(false);setRevision(n=>n+1);setMessage('Foreløpig erfaring lagret i kunnskapsbanken. Ingen årsak er bekreftet.')}
  catch(e){setRetry(true);setError(e instanceof Error?e.message:'Lagringen kunne ikke bekreftes.')}
  finally{lock.current=false;setSaving(false)}
 }
 async function save(e:React.FormEvent){
  e.preventDefault();if(!choice||lock.current||pending.current)return;
  try{pending.current=buildExperience({parcel,kind:choice.kind,comparison:choice.c,interpretation:note,limitations:limits,reviewed},crypto.randomUUID());await persist()}catch(e){setError(e instanceof Error?e.message:'Kontroller vurderingen.')}
 }
 return <section className="rounded-xl border border-white/10 p-4 space-y-3">
 <h4 className="font-bold text-white">Dokumenter erfaring</h4>
 <p className="text-xs text-slate-400">Velg en entydig sammenligning. Beskriv tiltak, observasjon og andre mulige forklaringer. Din vurdering lagres som foreløpig, ikke som bevist årsak eller generell anbefaling. Originalmålingene endres ikke.</p>
 {error&&<p role="alert" className="text-red-300 text-sm">{error}</p>}{message&&<p role="status" className="text-green-300 text-sm">{message}</p>}
 {!choices.length?<p className="text-sm text-slate-400">Ingen entydige målepar å dokumentere fra denne sammenligningen.</p>:<form onSubmit={save}><fieldset disabled={saving||retry} className="space-y-3">
 <label className="block text-xs text-slate-400">Målepar<select className={input} value={selected} onChange={e=>{setSelected(e.target.value);setReviewed(false);setNote('');setLimits('')}} required><option value="">Velg målepar</option>{choices.map(x=>{const key=JSON.stringify([x.kind,x.c.key,x.c.before[0]?.id,x.c.after[0]?.id]);return <option key={key} value={key}>{x.c.label} · {x.c.before[0].date} / {x.c.after[0].date}</option>})}</select></label>
 {choice&&<p className="text-sm text-white">{choice.c.before[0].value} → {choice.c.after[0].value} {choice.c.unit} · registrerte verdier</p>}
 <label className="block text-xs text-slate-400">Din vurdering og eventuelt utført tiltak<textarea required maxLength={1000} className={input} value={note} onChange={e=>{setNote(e.target.value);setReviewed(false)}}/></label>
 <label className="block text-xs text-slate-400">Begrensninger og andre mulige forklaringer<textarea required maxLength={1000} className={input} value={limits} onChange={e=>{setLimits(e.target.value);setReviewed(false)}}/></label>
 <label className="flex items-start gap-2 text-sm text-slate-300"><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/> Jeg har gjennomgått disse målingene og ønsker å lagre vurderingen som foreløpig erfaring.</label>
 <button type="submit" disabled={!choice||!reviewed||!note.trim()||!limits.trim()} className="rounded-xl bg-green-500 text-black font-bold px-4 py-3 disabled:opacity-40">{saving?'Lagrer…':'Lagre foreløpig erfaring'}</button>
 </fieldset></form>}
 {retry&&<div className="space-y-2"><p className="text-xs text-amber-300">Uavklart lagring. Samme ID og innhold brukes ved nytt forsøk.</p><button disabled={saving} onClick={()=>void persist()} className="rounded-xl bg-green-500 text-black px-3 py-2 font-bold">Prøv igjen</button><button disabled={saving} className="block underline text-xs" onClick={()=>{if(!lock.current&&window.confirm('Erfaringen kan ha blitt lagret. Kontroller historikken før du oppretter en ny.')){pending.current=null;setRetry(false);setRevision(n=>n+1);setError('')}}}>Avslutt uavklart forsøk</button></div>}
 <h5 className="font-bold text-sm text-white">Lagrede erfaringer på parsellen</h5>
 {historyError?<p role="alert" className="text-amber-300 text-sm">{historyError}</p>:!history?<p className="text-xs text-slate-400">Henter historikk…</p>:<><p className="text-xs text-slate-400">{history.rows.length} av {history.total} erfaringer.</p>{history.rows.map(h=><article key={h.id} className="border-t border-white/10 pt-2 text-sm text-slate-300"><p className="text-xs text-slate-400">{h.status==='provisional'?'Foreløpig':h.status==='verified'?'Bekreftet i kunnskapsbank':h.status==='disputed'?'Omstridt':'Erstattet'} · {String(h.created_at).slice(0,10)}</p><p>{h.statement}</p><p className="text-xs text-slate-500">{h.source_ref}</p></article>)}</>}
 </section>
}
