import React,{useEffect,useRef,useState} from 'react';
import {buildProjectMetric,projectMetrics,metricMethods,survivalPct,type MetricDraft,type MetricKey,type MetricMethod,type ProjectMetric} from '../services/investmentProjectMetrics';
import {fetchProjectMetrics,saveProjectMetric} from '../services/investmentProjectMetricsData';
import InvestmentMetricDashboard from './InvestmentMetricDashboard';
import {useInvestmentDraftGuard,assertInvestmentOnline,guardInvestmentNavigation} from '../services/investmentDraftGuard';
import {madridDay} from '../services/soilLabMetrics';
import type {SavedStrategicPlan} from '../services/strategicInvestmentPlan';
const field='w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white';
const fmt=(n:number)=>n.toLocaleString('nb-NO',{maximumFractionDigits:3});
export default function InvestmentProjectMetricsPanel({plan,scenarioId,parcelId,parcels}:{plan:SavedStrategicPlan;scenarioId:string;parcelId:string;parcels:{id:string;name:string}[]}){
 const [open,setOpen]=useState(false),[draft,setDraft]=useState<MetricDraft>(()=>({metric:'tree_survival',period_start:madridDay(),period_end:madridDay(),value:'',denominator:'',method:'measured',scope_note:'',evidence:''})),[confirmed,setConfirmed]=useState(false);
 const [history,setHistory]=useState<Awaited<ReturnType<typeof fetchProjectMetrics>>|null>(null),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[retry,setRetry]=useState(false),[error,setError]=useState(''),[historyError,setHistoryError]=useState(''),[notice,setNotice]=useState('');
 const [dirty,setDirty]=useState(false);
 useInvestmentDraftGuard(dirty,busy,retry);
 const pending=useRef<ProjectMetric|null>(null),lock=useRef(false);
 useEffect(()=>{if(!open)return;let active=true;setHistory(null);setHistoryError('');fetchProjectMetrics(plan.id,scenarioId,parcelId).then(x=>{if(active)setHistory(x)}).catch(e=>{if(active)setHistoryError(e instanceof Error?e.message:'Historikk utilgjengelig.')});return()=>{active=false}},[open,revision,plan.id,scenarioId,parcelId]);
 function change(patch:Partial<MetricDraft>){setDirty(true);setDraft(v=>({...v,...patch}));setConfirmed(false);setNotice('');}
 async function persist(){
  if(lock.current||!pending.current)return;lock.current=true;setBusy(true);setError('');setNotice('');
  try{assertInvestmentOnline();await saveProjectMetric(pending.current);pending.current=null;setDirty(false);setRetry(false);setConfirmed(false);setDraft(v=>({...v,value:'',denominator:'',evidence:''}));setRevision(n=>n+1);setNotice('Måling lagret. Tidligere poster er uendret.')}
  catch(e){setRetry(true);setError(e instanceof Error?e.message:'Uavklart lagring.')}
  finally{lock.current=false;setBusy(false)}
 }
 async function save(){
  if(lock.current||pending.current)return;
  try{assertInvestmentOnline();pending.current=buildProjectMetric(crypto.randomUUID(),plan,scenarioId,parcelId,parcels.map(p=>p.id),draft,confirmed,madridDay());await persist()}catch(e){setError(e instanceof Error?e.message:'Kontroller målingen.')}
 }
 const m=projectMetrics[draft.metric];
 return <section className="rounded-lg border border-white/10 p-3 space-y-3">
 <button type="button" disabled={busy||retry} className="w-full font-bold text-left text-white" aria-expanded={open} onClick={()=>{if(!open||guardInvestmentNavigation())setOpen(x=>!x)}}>Prosjektmålinger – løpende resultater {open?'−':'+'}</button>
 {open&&<div className="space-y-3"><p className="text-xs text-slate-400">Registrer et avgrenset måleomfang i valgt prosjekt og parsell. Bruk eksisterende journaler, målere eller bilag som kilde. Målt, dokumentert og estimert holdes adskilt. Dette oppretter ikke en regnskapspost.</p>
 {error&&<p role="alert" className="text-xs text-amber-300">{error}</p>}{notice&&<p role="status" className="text-xs text-green-300">{notice}</p>}
 <fieldset disabled={busy||retry} className="space-y-2">
 <label className="block text-xs text-slate-400">Måleområde<select className={field} value={draft.metric} onChange={e=>change({metric:e.target.value as MetricKey,value:'',denominator:'',scope_note:'',evidence:''})}>{Object.entries(projectMetrics).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select></label>
 <label className="block text-xs text-slate-400">{m.point?'Kontrolldato':'Periodestart'}<input type="date" className={field} min="2000-01-01" max={madridDay()} value={draft.period_start} onChange={e=>change({period_start:e.target.value})}/></label>
 {!m.point&&<label className="block text-xs text-slate-400">Periodeslutt (inkludert)<input type="date" className={field} min={draft.period_start} max={madridDay()} value={draft.period_end} onChange={e=>change({period_end:e.target.value})}/></label>}
 <label className="block text-xs text-slate-400">{m.label} · {m.unit}<input inputMode="decimal" className={field} value={draft.value} onChange={e=>change({value:e.target.value})}/></label>
 {draft.metric==='tree_survival'&&<label className="block text-xs text-slate-400">Opprinnelig antall i samme tregruppe (ikke inkludert erstatningstrær)<input inputMode="numeric" className={field} value={draft.denominator} onChange={e=>change({denominator:e.target.value})}/></label>}
 <label className="block text-xs text-slate-400">Datagrunnlag<select className={field} value={draft.method} onChange={e=>change({method:e.target.value as MetricMethod})}>{Object.entries(metricMethods).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label className="block text-xs text-slate-400">Måleomfang, tregruppe, metode og eventuelt avgiftsgrunnlag<textarea className={field} maxLength={500} value={draft.scope_note} onChange={e=>change({scope_note:e.target.value})}/></label>
 <label className="block text-xs text-slate-400">Kilde og dokumentasjonsreferanser<textarea className={field} maxLength={2000} value={draft.evidence} onChange={e=>change({evidence:e.target.value})}/></label>
 <label className="flex items-start gap-2 text-xs text-slate-300"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Jeg har kontrollert prosjekt, parsell, periode, enhet, måleomfang og kilde.</label>
 <button type="button" disabled={!confirmed||!draft.value.trim()||!draft.scope_note.trim()||!draft.evidence.trim()} className="rounded-lg bg-green-500 text-black px-3 py-2 font-bold disabled:opacity-40" onClick={()=>void save()}>Lagre måling</button></fieldset>
 {retry&&<div className="space-y-2"><p className="text-xs text-amber-300">Samme ID og innhold ved nytt forsøk. Ikke bytt prosjekt før historikken er kontrollert.</p><button disabled={busy} type="button" className="underline" onClick={()=>void persist()}>Prøv igjen</button><button disabled={busy} type="button" className="block text-xs underline" onClick={()=>{if(!lock.current&&window.confirm('Målingen kan være lagret. Kontroller historikken.')){pending.current=null;setRetry(false);setConfirmed(false);setError('');setRevision(n=>n+1)}}}>Avslutt uavklart forsøk</button></div>}
 <button type="button" disabled={busy||retry} className="text-xs underline text-green-300" onClick={()=>{if(guardInvestmentNavigation())setRevision(n=>n+1)}}>Oppdater målinger</button>
 {historyError?<p role="alert" className="text-xs text-amber-300">{historyError}</p>:!history?<p role="status" className="text-xs text-slate-400">Henter målinger…</p>:<>
 <p className="text-xs text-slate-400">Viser {history.rows.length} av {history.total} målinger. Ingen automatisk summering av overlappende perioder, tregrupper eller korrigeringer.</p>
 <InvestmentMetricDashboard history={history} planId={plan.id} scenarioId={scenarioId} parcelId={parcelId}/>
 {history.rows.map(r=>{const def=projectMetrics[r.metric],pct=survivalPct(r);return <article key={r.id} className="rounded-lg border border-white/10 p-2 space-y-1"><strong className="text-sm text-white">{def.label}: {fmt(r.value)} {def.unit}{pct!==null?' av '+fmt(r.denominator!)+' ('+fmt(pct)+' %)':''}</strong><p className="text-xs text-slate-400">{r.period_start}{r.period_end!==r.period_start?' – '+r.period_end:''} · {metricMethods[r.method]}</p><p className="text-xs text-slate-300 whitespace-pre-wrap break-words">{r.scope_note}</p><p className="text-xs text-slate-300 whitespace-pre-wrap break-words">{r.evidence}</p></article>})}</>}
 <p className="text-xs text-slate-500">Brukerbekreftede data, ikke uavhengig revisjon. Korrigering er en ny måling med referanse til tidligere post. Ingen årsakssammenheng, automatisk AI-læring eller dobbeltføring i regnskap.</p></div>}
 </section>
}
