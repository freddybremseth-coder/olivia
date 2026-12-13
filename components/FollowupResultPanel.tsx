import React,{useEffect,useRef,useState} from 'react';
import {eligibleFollowupMeasurements,buildFollowupResult,type FollowupResult} from '../services/investmentFollowupResults';
import {fetchFollowupResults,saveFollowupResult} from '../services/investmentFollowupResultsData';
import {fetchProjectMetrics} from '../services/investmentProjectMetricsData';
import {projectMetrics,metricMethods} from '../services/investmentProjectMetrics';
import {useInvestmentDraftGuard,assertInvestmentOnline} from '../services/investmentDraftGuard';
import {madridDay} from '../services/soilLabMetrics';
import type {SavedLearningFollowup} from '../services/investmentLearningFollowups';
import type {SavedProjectLearning} from '../services/investmentProjectLearning';
const field='w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white';
export default function FollowupResultPanel({followup:f,experience:e,disabled}:{followup:SavedLearningFollowup;experience:SavedProjectLearning;disabled:boolean}){
 const [data,setData]=useState<Awaited<ReturnType<typeof fetchProjectMetrics>>|null>(null),[results,setResults]=useState<Awaited<ReturnType<typeof fetchFollowupResults>>|null>(null);
 const [selected,setSelected]=useState(''),[note,setNote]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[rev,setRev]=useState(0);
 const pending=useRef<FollowupResult|null>(null),lock=useRef(false),active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 useEffect(()=>{let current=true;setData(null);setResults(null);Promise.all([fetchProjectMetrics(f.plan_id,f.scenario_id,f.parcel_id),fetchFollowupResults(f.plan_id,f.scenario_id,f.parcel_id)]).then(([d,r])=>{if(current){setData(d);setResults(r)}}).catch(err=>{if(current)setError(err.message)});return()=>{current=false}},[f.id,f.plan_id,f.scenario_id,f.parcel_id,rev]);
 const existing=results?.find(r=>r.followup_id===f.id);
 useInvestmentDraftGuard(!existing&&!!(selected||note.trim()),busy,!!pending.current);
 const candidates=data&&results?eligibleFollowupMeasurements(f,e,data.rows,data.total,madridDay()).filter(m=>!results.some(r=>r.measurement_id===m.id)):[];
 async function persist(){
  if(disabled||lock.current)return;lock.current=true;setBusy(true);setError('');
  try{
   assertInvestmentOnline();
   if(!pending.current){
    const fresh=await fetchProjectMetrics(f.plan_id,f.scenario_id,f.parcel_id);
    if(!active.current)return;
    pending.current=buildFollowupResult(f,e,fresh.rows,fresh.total,selected,note,confirmed,madridDay());
   }
   await saveFollowupResult(pending.current);pending.current=null;setSelected('');setNote('');setConfirmed(false);setRev(n=>n+1);
  }catch(err){if(active.current)setError(err instanceof Error?err.message:'Uavklart lagring.')}
  finally{lock.current=false;if(active.current)setBusy(false)}
 }
 return <section className="space-y-2 border border-white/10 rounded p-3">
 <h6 className="font-bold text-sm text-white">Dokumenter gjennomført kontroll</h6>
 <p className="text-xs text-slate-400">Velg en eksisterende målt eller dokumentert verdi fra samme prosjekt, parsell og måleområde. Kontrollen må være nyere enn erfaringen. Gjennomført kontroll er ikke bevis for årsak eller bekreftelse av forventet effekt.</p>
 {error&&<p role="alert" className="text-xs text-amber-300">{error}</p>}
 {existing?<article className="text-xs text-slate-300 whitespace-pre-wrap break-words"><p className="font-bold text-green-300">Dokumentert gjennomført</p><p>{existing.review_note}</p><p>Målereferanse: {existing.measurement_id}</p><p>Registrert {existing.created_at.slice(0,10)}. Oppdater Min arbeidsdag for å se status.</p></article>:<fieldset disabled={disabled||busy||!!pending.current||!data||!results} className="space-y-2">
 <label className="block text-xs text-slate-400">Ny måling<select className={field} value={selected} onChange={ev=>{setSelected(ev.target.value);setConfirmed(false)}}><option value="">Velg dokumentert måling</option>{candidates.map(m=><option key={m.id} value={m.id}>{m.period_end} · {projectMetrics[m.metric].label} · {m.value} · {metricMethods[m.method]}</option>)}</select></label>
 {!candidates.length&&<p className="text-xs text-slate-400">Ingen kvalifiserte målinger tilgjengelig. Registrer en ny måling i prosjektmålinger og oppdater.</p>}
 {candidates.filter(m=>m.id===selected).map(m=><p key={m.id} className="text-xs text-slate-300 whitespace-pre-wrap break-words">Omfang: {m.scope_note}. Dokumentasjon: {m.evidence}</p>)}
 <label className="block text-xs text-slate-400">Vurdering av kontrollen<textarea className={field} maxLength={1000} value={note} onChange={ev=>{setNote(ev.target.value);setConfirmed(false)}}/></label>
 <label className="flex items-start gap-2 text-xs text-slate-300"><input type="checkbox" checked={confirmed} onChange={ev=>setConfirmed(ev.target.checked)}/> Jeg har kontrollert målingen og bekrefter at den dokumenterer den planlagte kontrollen.</label>
 <button type="button" disabled={!selected||!note.trim()||!confirmed} onClick={()=>void persist()} className="rounded-lg bg-green-500 text-black px-3 py-2 text-xs font-bold disabled:opacity-40">Bekreft gjennomført kontroll</button></fieldset>}
 {pending.current&&<div className="space-y-1"><button type="button" disabled={busy||disabled} onClick={()=>void persist()} className="text-xs underline">Prøv samme kobling igjen</button><button type="button" disabled={busy} className="block text-xs underline" onClick={()=>{if(!lock.current&&window.confirm('Kontroller historikken. Koblingen kan være lagret.')){pending.current=null;setConfirmed(false);setError('');setRev(n=>n+1)}}}>Avslutt uavklart forsøk</button></div>}
 <button type="button" disabled={busy||!!pending.current} className="text-xs underline text-green-300" onClick={()=>{setError('');setRev(n=>n+1)}}>Oppdater målinger og resultat</button>
 <p className="text-xs text-slate-500">Én måling per kontroll, ingen dobbeltregistrering. Ingen automatisk læring eller regnskapsendring. Korrigering av feil kobling gjenstår.</p>
 </section>
}
