import React,{useEffect,useRef,useState} from 'react';
import {buildMilestoneCorrection,type MilestoneCorrection} from '../services/investmentMilestoneCorrections';
import {fetchMilestoneCorrections,saveMilestoneCorrection} from '../services/investmentMilestoneCorrectionsData';
import type {SavedMilestoneLink} from '../services/investmentMilestoneLinks';
import type {SavedProjectLog} from '../services/investmentProjectLog';
const field='w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white';
export default function MilestoneCorrectionPanel({links,rows,planId,scenarioId,parcelId,onChanged,disabled}:{links:SavedMilestoneLink[];rows:SavedProjectLog[];planId:string;scenarioId:string;parcelId:string;onChanged:()=>void;disabled:boolean}){
 const [id,setId]=useState(''),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[revision,setRevision]=useState(0);
 const [history,setHistory]=useState<Awaited<ReturnType<typeof fetchMilestoneCorrections>>|null>(null),[historyError,setHistoryError]=useState('');
 const pending=useRef<MilestoneCorrection|null>(null),lock=useRef(false);
 useEffect(()=>{let active=true;setHistory(null);setHistoryError('');fetchMilestoneCorrections(planId,scenarioId,parcelId).then(x=>{if(active)setHistory(x)}).catch(e=>{if(active)setHistoryError(e.message)});return()=>{active=false}},[planId,scenarioId,parcelId,revision]);
 const link=links.find(l=>JSON.stringify([l.planned_id,l.completed_id,l.created_at])===id);
 const title=(id:string)=>rows.find(r=>r.id===id)?.title??id;
 async function persist(){
  if(lock.current||!pending.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{await saveMilestoneCorrection(pending.current);pending.current=null;setId('');setReason('');setConfirmed(false);setRevision(n=>n+1);setNotice('Koblingen er opphevet og originalen arkivert. Oppdater dagsoversikten.');onChanged()}
  catch(e){setError(e instanceof Error?e.message:'Uavklart korrigering.')}
  finally{lock.current=false;setBusy(false)}
 }
 async function save(){
  if(!link||disabled||lock.current||pending.current)return;
  try{pending.current=buildMilestoneCorrection(crypto.randomUUID(),link,reason,confirmed);await persist()}catch(e){setError(e instanceof Error?e.message:'Kontroller korrigeringen.')}
 }
 return <section className="rounded border border-white/10 p-3 space-y-3">
 <h5 className="text-sm font-bold text-white">Korriger feilaktig milepælkobling</h5>
 <p className="text-xs text-slate-400">Opphev bare en feil kobling, ikke selve arbeidet. Begge journalposter bevares, og tidligere kobling med begrunnelse arkiveres. Etterpå kan riktig kobling registreres.</p>
 {error&&<p role="alert" className="text-xs text-amber-300">{error}</p>}{notice&&<p role="status" className="text-xs text-green-300">{notice}</p>}
 <fieldset disabled={disabled||busy||!!pending.current} className="space-y-2">
 <label className="block text-xs text-slate-400">Aktiv kobling<select className={field} value={id} onChange={e=>{setId(e.target.value);setConfirmed(false)}}><option value="">Velg kobling</option>{links.map(l=>{const key=JSON.stringify([l.planned_id,l.completed_id,l.created_at]);return <option key={key} value={key}>{title(l.planned_id)} → {title(l.completed_id)}</option>})}</select></label>
 {link&&<p className="text-xs text-slate-300 whitespace-pre-wrap break-words">Tidligere begrunnelse: {link.rationale}</p>}
 <label className="block text-xs text-slate-400">Hvorfor er koblingen feil?<textarea className={field} maxLength={1000} value={reason} onChange={e=>{setReason(e.target.value);setConfirmed(false)}}/></label>
 <label className="flex items-start gap-2 text-xs text-slate-300"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Jeg har kontrollert koblingen og vil oppheve den. Journalpostene beholdes.</label>
 <button type="button" disabled={!link||!confirmed||!reason.trim()} className="rounded-lg border border-amber-300/30 px-3 py-2 text-xs font-bold text-amber-300 disabled:opacity-40" onClick={()=>void save()}>Opphev og arkiver kobling</button></fieldset>
 {pending.current&&<div className="space-y-2"><button type="button" disabled={busy} className="text-xs underline" onClick={()=>void persist()}>Prøv samme korrigering igjen</button><button type="button" disabled={busy} className="block text-xs underline" onClick={()=>{if(!lock.current&&window.confirm('Kontroller historikken. Korrigeringen kan være lagret.')){pending.current=null;setConfirmed(false);setError('');setRevision(n=>n+1);onChanged()}}}>Avslutt uavklart forsøk</button></div>}
 <h6 className="text-xs font-bold text-white">Korrigeringshistorikk</h6>
 {historyError?<p role="alert" className="text-xs text-amber-300">{historyError}</p>:!history?<p className="text-xs text-slate-400">Henter historikk…</p>:<><p className="text-xs text-slate-400">{history.rows.length} av {history.total} korrigeringer.</p>{history.rows.map(r=><article key={r.id} className="rounded border border-white/10 p-2 text-xs text-slate-300 whitespace-pre-wrap break-words"><p>{title(r.planned_id)} → {title(r.completed_id)}</p><p>Opprinnelig begrunnelse: {r.original_link.rationale}</p><p>Opphevet {new Date(r.created_at).toLocaleString('no-NO',{timeZone:'Europe/Madrid'})}: {r.reason}</p></article>)}</>}
 </section>
}
