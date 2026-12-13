import React,{useEffect,useRef,useState} from 'react';
import {buildProjectLog,projectLogLabels,type ProjectLog,type ProjectLogInput,type ProjectLogKind} from '../services/investmentProjectLog';
import {fetchProjectLog,saveProjectLog} from '../services/investmentProjectLogData';
import MilestoneCompletionPanel from './MilestoneCompletionPanel';
import {useInvestmentDraftGuard,assertInvestmentOnline} from '../services/investmentDraftGuard';
import {madridDay} from '../services/soilLabMetrics';
import type {SavedStrategicPlan} from '../services/strategicInvestmentPlan';
const field='w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white';
export default function InvestmentProjectLogPanel({plan,scenarioId,parcelId,parcels,initialOpen=false}:{plan:SavedStrategicPlan;scenarioId:string;parcelId:string;parcels:{id:string;name:string}[];initialOpen?:boolean}){
 const [open,setOpen]=useState(initialOpen),[input,setInput]=useState<ProjectLogInput>({kind:'planned',event_date:madridDay(),title:'',evidence:''}),[confirmed,setConfirmed]=useState(false);
 const [history,setHistory]=useState<Awaited<ReturnType<typeof fetchProjectLog>>|null>(null),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[retry,setRetry]=useState(false),[error,setError]=useState(''),[historyError,setHistoryError]=useState(''),[notice,setNotice]=useState('');
 const [dirty,setDirty]=useState(false);
 useInvestmentDraftGuard(dirty,busy,retry);
 const pending=useRef<ProjectLog|null>(null),lock=useRef(false);
 useEffect(()=>{if(!open)return;let active=true;setHistory(null);setHistoryError('');fetchProjectLog(plan.id,scenarioId,parcelId).then(x=>{if(active)setHistory(x)}).catch(e=>{if(active)setHistoryError(e instanceof Error?e.message:'Journal utilgjengelig.')});return()=>{active=false}},[open,revision,plan.id,scenarioId,parcelId]);
 function change(patch:Partial<ProjectLogInput>){setDirty(true);setInput(v=>({...v,...patch}));setConfirmed(false);setNotice('');}
 async function persist(){
  if(lock.current||!pending.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{assertInvestmentOnline();await saveProjectLog(pending.current);pending.current=null;setDirty(false);setRetry(false);setConfirmed(false);setInput(v=>({...v,title:'',evidence:''}));setRevision(n=>n+1);setNotice('Prosjektregistrering lagret. Tidligere poster er uendret.')}
  catch(e){setRetry(true);setError(e instanceof Error?e.message:'Uavklart lagring.')}
  finally{lock.current=false;setBusy(false)}
 }
 async function save(){
  if(lock.current||pending.current)return;
  try{assertInvestmentOnline();pending.current=buildProjectLog(crypto.randomUUID(),plan,scenarioId,parcelId,parcels.map(p=>p.id),input,confirmed,madridDay());await persist()}catch(e){setError(e instanceof Error?e.message:'Kontroller registreringen.')}
 }
 return <section className="rounded-lg border border-white/10 p-3 space-y-3">
 <button type="button" disabled={busy||retry} className="w-full font-bold text-left text-white" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>Prosjektjournal – milepæler og observasjoner {open?'−':'+'}</button>
 {open&&<div className="space-y-3"><p className="text-xs text-slate-400">Registreringen knyttes til valgt planversjon, prosjekt og parsell. En planlagt milepæl er ikke utført arbeid. Utført milepæl og observasjon er brukerbekreftet, ikke uavhengig kontrollert. Oppgi referanse til eksisterende driftsjournal, måling, bilde eller bilag når relevant; ingen ny bokføring eller kopi av selve dokumentet.</p>
 {error&&<p role="alert" className="text-xs text-amber-300">{error}</p>}{notice&&<p role="status" className="text-xs text-green-300">{notice}</p>}
 <fieldset disabled={busy||retry} className="space-y-2"><label className="block text-xs text-slate-400">Type<select className={field} value={input.kind} onChange={e=>change({kind:e.target.value as ProjectLogKind})}>{Object.entries(projectLogLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label className="block text-xs text-slate-400">{input.kind==='planned'?'Planlagt dato':'Faktisk dato'}<input type="date" className={field} min="2000-01-01" max={input.kind==='planned'?'2100-12-31':madridDay()} value={input.event_date} onChange={e=>change({event_date:e.target.value})}/></label>
 <label className="block text-xs text-slate-400">Tittel<input className={field} maxLength={150} value={input.title} onChange={e=>change({title:e.target.value})}/></label>
 <label className="block text-xs text-slate-400">Grunnlag og dokumentasjonsreferanser<textarea className={field} maxLength={2000} value={input.evidence} onChange={e=>change({evidence:e.target.value})}/></label>
 <label className="flex items-start gap-2 text-xs text-slate-300"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Jeg har kontrollert riktig prosjekt, parsell, dato, type og dokumentasjonsgrunnlag.</label>
 <button type="button" disabled={!confirmed||!input.title.trim()||!input.evidence.trim()} className="rounded-lg bg-green-500 text-black px-3 py-2 font-bold disabled:opacity-40" onClick={()=>void save()}>Lagre prosjektregistrering</button></fieldset>
 {retry&&<div className="space-y-2"><p className="text-xs text-amber-300">Samme ID og innhold ved nytt forsøk. Ikke bytt prosjekt eller parsell før du har kontrollert historikken.</p><button disabled={busy} type="button" className="underline" onClick={()=>void persist()}>Prøv igjen</button><button disabled={busy} type="button" className="block text-xs underline" onClick={()=>{if(!lock.current&&window.confirm('Registreringen kan være lagret. Kontroller historikken.')){pending.current=null;setRetry(false);setConfirmed(false);setError('');setRevision(n=>n+1)}}}>Avslutt uavklart forsøk</button></div>}
 <button type="button" disabled={busy||retry} className="text-xs underline text-green-300" onClick={()=>setRevision(n=>n+1)}>Oppdater journal</button>
 {historyError?<p role="alert" className="text-xs text-amber-300">{historyError}</p>:!history?<p role="status" className="text-xs text-slate-400">Henter prosjektjournal…</p>:<>
 <p className="text-xs text-slate-400">Viser {history.rows.length} av {history.total} poster. Dato er planlagt eller faktisk, avhengig av type.</p>
 <MilestoneCompletionPanel rows={history.rows} total={history.total} planId={plan.id} scenarioId={scenarioId} parcelId={parcelId}/>
 {history.rows.map(r=><article key={r.id} className="rounded-lg border border-white/10 p-2 space-y-1"><strong className="text-sm text-white">{r.title}</strong><p className="text-xs text-slate-400">{projectLogLabels[r.kind]} · {r.event_date}</p><p className="text-xs text-slate-300 whitespace-pre-wrap break-words">{r.evidence}</p><p className="text-xs text-slate-500">Registrert {new Date(r.created_at).toLocaleString('no-NO',{timeZone:'Europe/Madrid'})}</p></article>)}</>}
 <p className="text-xs text-slate-500">Ingen automatisk ferdigmarkering, kostnadssummering eller AI-læring. Korrigeringer registreres som ny post med referanse til den tidligere registreringen.</p></div>}
 </section>
}
