import {guardInvestmentNavigation} from '../services/investmentDraftGuard';
import React,{useEffect,useRef,useState} from 'react';
import InvestmentPerformancePanel from './InvestmentPerformancePanel';
import InvestmentDecisionPanel from './InvestmentDecisionPanel';
import OperationalInvestmentPanel from './OperationalInvestmentPanel';
import {buildStrategicPlan,strategicPlanResult,type StrategicPlan,type SavedStrategicPlan} from '../services/strategicInvestmentPlan';
import {fetchStrategicPlans,fetchStrategicPlan,saveStrategicPlan} from '../services/strategicInvestmentPlanData';
import type {PlanEntry} from '../services/investmentPlanner';
import type {FundingInput} from '../services/investmentFunding';
const field='w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white';
export default function StrategicPlanArchive({entries,funding,confirmed,fundingConfirmed,onRestore}:{entries:PlanEntry[];funding:FundingInput;confirmed:boolean;fundingConfirmed:boolean;onRestore:(p:SavedStrategicPlan)=>void}){
 const [open,setOpen]=useState(false),[name,setName]=useState(''),[notes,setNotes]=useState(''),[history,setHistory]=useState<Awaited<ReturnType<typeof fetchStrategicPlans>>|null>(null),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[retry,setRetry]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const pending=useRef<StrategicPlan|null>(null),lock=useRef(false);
 useEffect(()=>{if(!open)return;let active=true;setHistory(null);fetchStrategicPlans().then(x=>{if(active)setHistory(x)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[open,revision]);
 async function persist(){
  if(lock.current||!pending.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{await saveStrategicPlan(pending.current);pending.current=null;setRetry(false);setRevision(n=>n+1);setNotice('Ny versjon lagret. Tidligere planer er uendret.')}
  catch(e){setRetry(true);setError(e instanceof Error?e.message:'Uavklart lagring.')}
  finally{lock.current=false;setBusy(false)}
 }
 async function save(){
  if(lock.current||pending.current)return;
  try{pending.current=buildStrategicPlan(crypto.randomUUID(),name,notes,entries,funding,confirmed,fundingConfirmed);await persist()}catch(e){setError(e instanceof Error?e.message:'Kontroller planen.')}
 }
 async function restore(id:string){
  if(lock.current||retry||!window.confirm('Åpne en lagret versjon? Dagens arbeidsutkast erstattes.'))return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{const row=await fetchStrategicPlan(id);if(!strategicPlanResult(row))throw Error('Ugyldig eller ukjent beregningsversjon.');onRestore(row);setName(row.name);setNotes(row.notes);setNotice('Versjon åpnet som arbeidsutkast. Kontroller og bekreft forutsetningene på nytt.')}
  catch(e){setError(e instanceof Error?e.message:'Kunne ikke åpne planen.')}
  finally{lock.current=false;setBusy(false)}
 }
 return <section className="rounded-xl border border-white/10 p-4 space-y-3">
 <button type="button" disabled={busy||retry} className="w-full text-left font-bold text-white" aria-expanded={open} onClick={()=>{if(!open||guardInvestmentNavigation())setOpen(x=>!x)}}>Utviklingsplaner – permanent historikk {open?'−':'+'}</button>
 {open&&<div className="space-y-3">
 <p className="text-xs text-slate-400">Lagre komplette, bekreftede prosjekt- og finansieringsforutsetninger som egne versjoner. Historikken endrer ikke regnskapet eller godkjenner investeringer.</p>
 {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}{notice&&<p role="status" className="text-sm text-green-300">{notice}</p>}
 <fieldset disabled={busy||retry} className="space-y-2"><label className="block text-xs text-slate-400">Plannavn<input className={field} maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label><label className="block text-xs text-slate-400">Versjonsnotater og grunnlag<textarea className={field} maxLength={2000} value={notes} onChange={e=>setNotes(e.target.value)}/></label><button type="button" disabled={!confirmed||!fundingConfirmed||!name.trim()||!notes.trim()} className="rounded-lg bg-green-500 text-black px-3 py-2 font-bold disabled:opacity-40" onClick={()=>void save()}>Lagre ny planversjon</button></fieldset>
 {retry&&<div className="space-y-2"><p className="text-xs text-amber-300">Uavklart lagring. Samme ID og innhold brukes ved nytt forsøk.</p><button disabled={busy} type="button" className="underline" onClick={()=>void persist()}>Prøv igjen</button><button type="button" disabled={busy} className="block text-xs underline" onClick={()=>{if(!lock.current&&window.confirm('Planen kan være lagret. Kontroller historikken.')){pending.current=null;setRetry(false);setError('');setRevision(n=>n+1)}}}>Avslutt uavklart forsøk</button></div>}
 <button type="button" disabled={busy||retry} className="text-xs underline text-green-300" onClick={()=>{if(guardInvestmentNavigation())setRevision(n=>n+1)}}>Oppdater historikk</button>
 {history&&<><p className="text-xs text-slate-400">Viser {history.rows.length} av {history.total} versjoner.</p>{history.rows.map(p=><article key={p.id} className="rounded-lg border border-white/10 p-3"><strong className="text-sm text-white">{p.name}</strong><p className="text-xs text-slate-400">{p.created_at.slice(0,10)} · modell {p.model_version}</p><p className="text-xs text-slate-300 whitespace-pre-wrap break-words">{p.notes}</p><button disabled={busy||retry||p.model_version!==1} type="button" className="text-xs underline text-green-300" onClick={()=>void restore(p.id)}>Åpne som arbeidsutkast</button></article>)}</>}
 <InvestmentPerformancePanel plans={history?.rows??[]}/>
 <InvestmentDecisionPanel plans={history?.rows??[]}/>
 <OperationalInvestmentPanel plans={history?.rows??[]}/>
 </div>}
 </section>
}
