import React,{useEffect,useRef,useState} from 'react';
import {buildPerformanceReview,performanceReviewResult,type PerformanceReview} from '../services/investmentExperience';
import {fetchPerformanceReviews,savePerformanceReview} from '../services/investmentExperienceData';
import type {SavedStrategicPlan} from '../services/strategicInvestmentPlan';
import type {PerformanceActual} from '../services/investmentPerformance';
const fmt=(n:number)=>n.toLocaleString('nb-NO',{style:'currency',currency:'EUR'});
export default function InvestmentExperienceArchive({plan,scenarioId,year,actual,confirmed,onRestore}:{plan:SavedStrategicPlan;scenarioId:string;year:number;actual:PerformanceActual;confirmed:boolean;onRestore:(actual:PerformanceActual)=>void}){
 const [history,setHistory]=useState<Awaited<ReturnType<typeof fetchPerformanceReviews>>|null>(null),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[retry,setRetry]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[historyError,setHistoryError]=useState('');
 const pending=useRef<PerformanceReview|null>(null),lock=useRef(false);
 useEffect(()=>{let active=true;setHistory(null);setHistoryError('');fetchPerformanceReviews(plan.id,scenarioId,year).then(x=>{if(active)setHistory(x)}).catch(e=>{if(active)setHistoryError(e instanceof Error?e.message:'Historikk utilgjengelig.')});return()=>{active=false}},[plan.id,scenarioId,year,revision]);
 async function persist(){
  if(lock.current||!pending.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{await savePerformanceReview(pending.current);pending.current=null;setRetry(false);setRevision(n=>n+1);setNotice('Erfaringsversjon lagret. Tidligere versjoner er uendret.')}
  catch(e){setRetry(true);setError(e instanceof Error?e.message:'Uavklart lagring.')}
  finally{lock.current=false;setBusy(false)}
 }
 async function save(){
  if(lock.current||pending.current)return;
  try{pending.current=buildPerformanceReview(crypto.randomUUID(),plan,scenarioId,year,actual,confirmed);await persist()}catch(e){setError(e instanceof Error?e.message:'Kontroller resultatet.')}
 }
 return <section className="rounded-lg border border-white/10 p-3 space-y-3">
 <h5 className="font-bold text-white">Permanent erfaringshistorikk</h5>
 <p className="text-xs text-slate-400">Hver lagring er en separat versjon av samme prosjektår, ikke en ny inntekt eller kostnad. Ikke summer versjonene. Ved usikker lagring, kontroller historikken før du bytter prosjekt eller år.</p>
 {error&&<p role="alert" className="text-xs text-amber-300">{error}</p>}{notice&&<p role="status" className="text-xs text-green-300">{notice}</p>}
 <button type="button" disabled={!confirmed||busy||retry} className="rounded-lg bg-green-500 text-black px-3 py-2 font-bold disabled:opacity-40" onClick={()=>void save()}>Lagre ny erfaringsversjon</button>
 {retry&&<div className="space-y-2"><p className="text-xs text-amber-300">Samme ID og innhold brukes ved nytt forsøk.</p><button type="button" disabled={busy} className="underline" onClick={()=>void persist()}>Prøv igjen</button><button type="button" disabled={busy} className="block text-xs underline" onClick={()=>{if(!lock.current&&window.confirm('Versjonen kan være lagret. Kontroller historikken.')){pending.current=null;setRetry(false);setError('');setRevision(n=>n+1)}}}>Avslutt uavklart forsøk</button></div>}
 <button type="button" disabled={busy||retry} className="block text-xs underline text-green-300" onClick={()=>setRevision(n=>n+1)}>Oppdater historikk</button>
 {historyError?<p role="alert" className="text-xs text-amber-300">{historyError}</p>:!history?<p role="status" className="text-xs text-slate-400">Henter historikk…</p>:<>
 <p className="text-xs text-slate-400">Viser {history.rows.length} av {history.total} versjoner. Nyeste først; ingen automatisk godkjenning eller AI-læring.</p>
 {history.rows.map((r,i)=>{const result=performanceReviewResult(r,plan);return <article key={r.id} className="rounded-lg border border-white/10 p-2 space-y-1"><strong className="text-xs text-white">{r.created_at.slice(0,19).replace('T',' ')} UTC {i===0?'· Nyeste versjon':''}</strong><p className="text-xs text-slate-300 whitespace-pre-wrap break-words">{r.actual.source}</p>{result?<p className="text-xs text-slate-300">Faktisk netto {fmt(result.actualNet)} · avvik {fmt(result.netDelta)}</p>:<p className="text-xs text-amber-300">Ukjent eller ugyldig beregningsgrunnlag.</p>}<button type="button" disabled={!result||busy||retry} className="text-xs underline text-green-300 disabled:opacity-40" onClick={()=>{if(window.confirm('Åpne denne versjonen som arbeidsutkast? Dagens inndata erstattes.'))onRestore({...r.actual})}}>Åpne som arbeidsutkast</button></article>})}
 </>}
 </section>
}
