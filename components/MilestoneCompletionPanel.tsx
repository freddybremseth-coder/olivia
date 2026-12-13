import React,{useEffect,useRef,useState} from 'react';
import MilestoneCorrectionPanel from './MilestoneCorrectionPanel';
import {buildMilestoneLink,resolveMilestones,type MilestoneLink,type SavedMilestoneLink} from '../services/investmentMilestoneLinks';
import {fetchMilestoneLinks,saveMilestoneLink} from '../services/investmentMilestoneLinksData';
import type {SavedProjectLog} from '../services/investmentProjectLog';
const field='w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white';
export default function MilestoneCompletionPanel({rows,total,planId,scenarioId,parcelId}:{rows:SavedProjectLog[];total:number;planId:string;scenarioId:string;parcelId:string}){
 const [links,setLinks]=useState<SavedMilestoneLink[]|null>(null),[rev,setRev]=useState(0),[a,setA]=useState(''),[b,setB]=useState(''),[note,setNote]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const pending=useRef<MilestoneLink|null>(null),lock=useRef(false);
 useEffect(()=>{let active=true;setLinks(null);setConfirmed(false);fetchMilestoneLinks(planId,scenarioId,parcelId).then(x=>{if(active)setLinks(x)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[planId,scenarioId,parcelId,rev]);
 const status=links&&rows.length===total&&rows.every(r=>r.plan_id===planId&&r.scenario_id===scenarioId&&r.parcel_id===parcelId)?resolveMilestones(rows,links):null;
 const planned=status?rows.filter(r=>r.kind==='planned'&&!status.resolved.has(r.id)):[],completed=status?rows.filter(r=>r.kind==='completed'&&!status.used.has(r.id)):[];
 async function persist(){
  if(lock.current||!pending.current)return;lock.current=true;setBusy(true);setError('');setNotice('');
  try{await saveMilestoneLink(pending.current);pending.current=null;setA('');setB('');setNote('');setConfirmed(false);setRev(n=>n+1);setNotice('Kobling bekreftet. Begge journalposter er uendret.')}
  catch(e){setError(e instanceof Error?e.message:'Uavklart kobling.')}
  finally{lock.current=false;setBusy(false)}
 }
 async function save(){
  if(!status||!links||lock.current||pending.current)return;
  try{pending.current=buildMilestoneLink(rows,links,a,b,note,confirmed);await persist()}catch(e){setError(e instanceof Error?e.message:'Kontroller koblingen.')}
 }
 return <section className="rounded-lg border border-white/10 p-3 space-y-3">
 <h5 className="font-bold text-white">Koble plan til utført milepæl</h5>
 <p className="text-xs text-slate-400">Velg to eksisterende poster som dokumenterer samme milepæl. Én utført post kan bare brukes én gang. Koblingen lagres med historikk. Feil kobling kan oppheves med begrunnelse.</p>
 {error&&<p role="alert" className="text-xs text-amber-300">{error}</p>}{notice&&<p role="status" className="text-xs text-green-300">{notice}</p>}
 {!status?<p className="text-xs text-slate-400">Krever komplett journal og koblingshistorikk (maks 100 journalposter i denne visningen).</p>:<>
 <p className="text-xs text-slate-400">{status.resolved.size} koblede milepæler. Ukoblet betyr ikke nødvendigvis uutført.</p>
 {links?.map(l=><div key={l.planned_id} className="rounded border border-white/10 p-2 text-xs text-slate-300"><p>{rows.find(r=>r.id===l.planned_id)?.title} → {rows.find(r=>r.id===l.completed_id)?.title}</p><p>Utført {status.resolved.get(l.planned_id)?.event_date}</p><p className="whitespace-pre-wrap break-words">{l.rationale}</p></div>)}
 <fieldset disabled={busy||!!pending.current} className="space-y-2">
 <label className="block text-xs text-slate-400">Planlagt post<select className={field} value={a} onChange={e=>{setA(e.target.value);setConfirmed(false)}}><option value="">Velg planlagt</option>{planned.map(r=><option key={r.id} value={r.id}>{r.event_date} · {r.title}</option>)}</select></label>
 <label className="block text-xs text-slate-400">Utført post<select className={field} value={b} onChange={e=>{setB(e.target.value);setConfirmed(false)}}><option value="">Velg utført</option>{completed.map(r=><option key={r.id} value={r.id}>{r.event_date} · {r.title}</option>)}</select></label>
 {rows.filter(r=>r.id===a||r.id===b).map(r=><p key={r.id} className="text-xs text-slate-300 whitespace-pre-wrap break-words">{r.title}: {r.evidence}</p>)}
 <label className="block text-xs text-slate-400">Hvorfor gjelder postene samme milepæl?<textarea className={field} maxLength={1000} value={note} onChange={e=>{setNote(e.target.value);setConfirmed(false)}}/></label>
 <label className="flex items-start gap-2 text-xs text-slate-300"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Jeg har kontrollert dokumentasjonen og bekrefter at milepælen er gjennomført.</label>
 <button type="button" disabled={!a||!b||!note.trim()||!confirmed} onClick={()=>void save()} className="rounded-lg bg-green-500 text-black font-bold px-3 py-2 disabled:opacity-40">Lagre permanent kobling</button></fieldset></>}
 {pending.current&&<div className="space-y-2"><button type="button" disabled={busy} className="underline" onClick={()=>void persist()}>Prøv samme kobling igjen</button><button type="button" disabled={busy} className="block text-xs underline" onClick={()=>{if(!lock.current&&window.confirm('Koblingen kan være lagret. Kontroller historikken.')){pending.current=null;setConfirmed(false);setRev(n=>n+1);setError('')}}}>Avslutt uavklart forsøk</button></div>}
 <button type="button" disabled={busy||!!pending.current} className="text-xs underline text-green-300" onClick={()=>{setError('');setRev(n=>n+1)}}>Oppdater koblinger</button>
 <MilestoneCorrectionPanel links={status&&links?links:[]} rows={rows} planId={planId} scenarioId={scenarioId} parcelId={parcelId} disabled={!status||busy||!!pending.current} onChanged={()=>{setA('');setB('');setConfirmed(false);setRev(n=>n+1)}}/>
 </section>
}
