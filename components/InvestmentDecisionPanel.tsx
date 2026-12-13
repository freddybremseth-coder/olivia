import React,{useEffect,useRef,useState} from 'react';
import {fetchStrategicPlan} from '../services/strategicInvestmentPlanData';
import {fetchPlanExperience} from '../services/investmentExperienceData';
import {investmentDecisionEvidence} from '../services/investmentDecisionEvidence';
import {madridCalendarYear} from '../services/investmentPerformance';
import type {SavedStrategicPlan} from '../services/strategicInvestmentPlan';
const field='w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white';
const fmt=(n:number)=>n.toLocaleString('nb-NO',{style:'currency',currency:'EUR'});
function Review({id}:{id:string}){
 const [plan,setPlan]=useState<SavedStrategicPlan|null>(null),[history,setHistory]=useState<Awaited<ReturnType<typeof fetchPlanExperience>>|null>(null),[selected,setSelected]=useState(''),[error,setError]=useState(''),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[answer,setAnswer]=useState('');
 const lock=useRef(false),active=useRef(true);
 useEffect(()=>{active.current=true;Promise.all([fetchStrategicPlan(id),fetchPlanExperience(id)]).then(([p,h])=>{if(active.current){setPlan(p);setHistory(h)}}).catch(e=>{if(active.current)setError(e instanceof Error?e.message:'Kunne ikke hente grunnlaget.')});return()=>{active.current=false}},[id]);
 const review=history?.rows.find(r=>r.id===selected)??null;
 const evidence=plan&&history&&(!selected||review)?investmentDecisionEvidence(plan,review,madridCalendarYear()):null;
 async function analyze(){
  if(!evidence||!consent||lock.current)return;
  lock.current=true;setBusy(true);setError('');setAnswer('');
  try{const {geminiService}=await import('../services/geminiService');if(!active.current)return;const text=await geminiService.reviewInvestmentEvidence(evidence);if(active.current)setAnswer(text)}
  catch(e){if(active.current)setError(e instanceof Error?e.message:'AI-vurdering utilgjengelig.')}
  finally{lock.current=false;if(active.current)setBusy(false)}
 }
 return <div className="space-y-3">
 {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}
 {!plan||!history?<p className="text-xs text-slate-400">Henter lagret plan og erfaringshistorikk…</p>:<>
 <p className="text-xs text-slate-400">{history.total} lagrede erfaringsversjoner for denne planen. Viser {history.rows.length} nyeste. Velg eventuelt én versjon; ingen automatisk sammenstilling eller godkjenning.</p>
 <label className="block text-xs text-slate-400">Erfaringsversjon<select className={field} disabled={busy} value={selected} onChange={e=>{setSelected(e.target.value);setConsent(false);setAnswer('');setError('')}}><option value="">Ingen – scenarioanalyse</option>{history.rows.map(r=><option key={r.id} value={r.id}>{plan.entries.find(e=>e.scenario.id===r.scenario_id)?.project??'Ukjent prosjekt'} · {r.year} · {r.created_at.slice(0,19).replace('T',' ')}</option>)}</select></label>
 {!evidence?<p className="text-xs text-amber-300">Ugyldig eller ukjent beregningsgrunnlag.</p>:<>
 <p className="text-xs font-bold text-white">Beregnet kapitalgrunnlag (ikke verifisert prognose)</p>
 <p className="text-sm text-slate-300">Største reserveunderskudd: {fmt(evidence.capital.peakGap)} · første år: {evidence.capital.firstGap??'Ingen i modellen'} · sluttlikviditet: {fmt(evidence.capital.endingCash)}.</p>
 <p className="text-xs text-slate-300">Mulige tilskudd utelatt: {fmt(evidence.capital.possibleGrantsExcluded)}</p>
 {plan.entries.map((e,i)=><p key={e.scenario.id} className="text-xs text-slate-400">P{i+1}: {e.project}</p>)}
 {evidence.missing.map(m=><p key={m} className="text-xs text-amber-300">{m}</p>)}
 {evidence.experience&&<p className="text-xs text-slate-300">Valgt brukerbekreftet erfaring: {evidence.experience.project}, {evidence.experience.year}, nettoavvik {fmt(evidence.experience.netDelta)}.</p>}
 <label className="flex items-start gap-2 text-xs text-slate-300"><input type="checkbox" disabled={busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/> Jeg godtar at beregnede finansielle nøkkeltall og eventuelt valgt erfaringsavvik sendes til AI-leverandørene som er tillatt i AI-innstillingene (inkludert eventuell reserveleverandør). Prosjektnavn, bilagsreferanser og fritekstnotater sendes ikke fra denne modulen.</label>
 <button type="button" disabled={!consent||busy} className="rounded-lg bg-green-500 text-black px-3 py-2 font-bold disabled:opacity-40" onClick={()=>void analyze()}>{busy?'Analyserer…':'Be Olivia om kontrollspørsmål'}</button>
 {answer&&<article className="rounded-lg bg-white/5 p-3 space-y-2"><h6 className="font-bold text-white">AI-generert vurdering – må kontrolleres</h6><p className="text-sm text-slate-300 whitespace-pre-wrap break-words">{answer}</p></article>}
 <p className="text-xs text-slate-500">AI kan ta feil. Beregnede tall ovenfor er referansen. Ingen automatisk beslutning, rangering, regnskapsendring, læring eller lagring av AI-svaret.</p>
 </>}</>}
 </div>
}
export default function InvestmentDecisionPanel({plans}:{plans:Pick<SavedStrategicPlan,'id'|'name'|'created_at'|'model_version'>[]}){
 const [open,setOpen]=useState(false),[id,setId]=useState('');
 return <section className="rounded-xl border border-white/10 p-4 space-y-3"><button type="button" className="w-full flex justify-between text-left font-bold text-white" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>Olivia AI – investeringsgjennomgang <span>{open?'−':'+'}</span></button>
 {open&&<><p className="text-xs text-slate-400">AI er valgfritt. Velg en permanent planversjon for å se beregnet beslutningsgrunnlag og eventuelt få kontrollspørsmål.</p><label className="block text-xs text-slate-400">Planversjon<select className={field} value={id} onChange={e=>setId(e.target.value)}><option value="">Velg plan</option>{plans.filter(p=>p.model_version===1).map(p=><option key={p.id} value={p.id}>{p.name} · {p.created_at.slice(0,19).replace('T',' ')}</option>)}</select></label>{!plans.length&&<p className="text-xs text-slate-400">Lagre en komplett utviklingsplan først.</p>}{id&&<Review key={id} id={id}/>}</>}
 </section>
}
