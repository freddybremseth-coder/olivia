import React,{useEffect,useRef,useState} from 'react';
import {fetchStrategicPlans} from '../services/strategicInvestmentPlanData';
import {fetchDailyInvestmentOverview} from '../services/dailyInvestmentOverviewData';
import {dailyInvestmentOverview} from '../services/dailyInvestmentOverview';
import {resolveFollowupResults} from '../services/investmentFollowupResults';
import {dailyActionFocus,type ActionFocus} from '../services/dailyActionFocus';
import {groupFollowups} from '../services/investmentLearningFollowups';
import {projectMetrics} from '../services/investmentProjectMetrics';
import {guardInvestmentNavigation} from '../services/investmentDraftGuard';
import {madridDay} from '../services/soilLabMetrics';
import OperationalInvestmentPanel from './OperationalInvestmentPanel';
const field='w-full rounded-xl border border-white/10 bg-[#181818] px-3 py-2 text-sm text-white';
export default function DailyInvestmentOverview({onNavigate,showWorkspace=true}:{onNavigate?:(tab:string)=>void;showWorkspace?:boolean}){
 const [open,setOpen]=useState(false),[plans,setPlans]=useState<Awaited<ReturnType<typeof fetchStrategicPlans>>|null>(null),[id,setId]=useState(''),[revision,setRevision]=useState(0),[planError,setPlanError]=useState('');
 const [data,setData]=useState<Awaited<ReturnType<typeof fetchDailyInvestmentOverview>>|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(false);
 const request=useRef(0),workspaceRef=useRef<HTMLDivElement>(null);
 const [target,setTarget]=useState<(ActionFocus&{token:number})|null>(null),[details,setDetails]=useState(false);
 useEffect(()=>{setTarget(null);setDetails(false)},[id,open,revision]);
 useEffect(()=>{if(target)workspaceRef.current?.scrollIntoView({block:'start'});},[target]);
 useEffect(()=>{if(!open)return;let active=true;setPlans(null);setPlanError('');fetchStrategicPlans().then(x=>{if(active)setPlans(x)}).catch(e=>{if(active)setPlanError(e instanceof Error?e.message:'Planoversikt utilgjengelig.')});return()=>{active=false}},[open,revision]);
 useEffect(()=>{request.current++;setData(null);setLoading(false);setError('');return()=>{request.current++}},[id,open,revision]);
 async function load(){
  if(!id||loading||!plans?.rows.some(p=>p.id===id&&p.model_version===1))return;
  const token=++request.current;setLoading(true);setError('');setData(null);
  try{const x=await fetchDailyInvestmentOverview(id);if(token===request.current)setData(x)}
  catch(e){if(token===request.current)setError(e instanceof Error?e.message:'Prosjektgrunnlag utilgjengelig.')}
  finally{if(token===request.current)setLoading(false)}
 }
 const report=data&&data.plan.id===id?dailyInvestmentOverview(data.plan,data.logs,data.total,madridDay(),data.links):null;
 const finished=data&&data.plan.id===id&&data.followups&&data.followupResults?resolveFollowupResults(data.followups,data.followupResults):null;
 const controls=data&&data.plan.id===id&&data.followups&&finished?groupFollowups(data.followups.filter(r=>!finished.has(r.id)),id,madridDay()):null;
 const actions=report&&data?dailyActionFocus(report,controls,data.parcels.map(p=>p.id)):null;
 const parcelName=(id:string)=>data?.parcels.find(p=>p.id===id)?.name??'Ukjent parsell';
 return <section className="glass rounded-[2rem] p-5 sm:p-6 border border-white/10 space-y-3">
 <button type="button" className="w-full text-left flex justify-between gap-2 font-black text-xl text-white" aria-expanded={open} onClick={()=>{if(!open||guardInvestmentNavigation())setOpen(x=>!x)}}>Gårdsutvikling · investeringer og oppfølging <span>{open?'−':'+'}</span></button>
 <p className="text-sm text-slate-400">Én valgt planversjon om gangen. Planlagte datoer, utførte registreringer, målinger og gjennomgåtte erfaringer leses fra eksisterende kilder.</p>
 {open&&<div className="space-y-3">
 {planError?<p role="alert" className="text-amber-300 text-sm">{planError}</p>:!plans?<p role="status" className="text-xs text-slate-400">Henter planversjoner…</p>:<>
 <p className="text-xs text-slate-400">Viser {plans.rows.length} av {plans.total} planversjoner. En versjon er ikke automatisk aktiv eller godkjent.</p>
 <label className="block text-xs text-slate-400">Utviklingsplan<select className={field} disabled={loading} value={id} onChange={e=>{if(guardInvestmentNavigation())setId(e.target.value)}}><option value="">Velg planversjon</option>{plans.rows.filter(p=>p.model_version===1).map(p=><option key={p.id} value={p.id}>{p.name} · {p.created_at.slice(0,10)}</option>)}</select></label>
 {!plans.total&&<p className="text-sm text-slate-400">Ingen lagrede utviklingsplaner ennå. Bruk etableringsplanen i årshjulet for å opprette en første plan.</p>}
 <button type="button" disabled={!id||loading} onClick={()=>void load()} className="rounded-xl bg-green-500 text-black font-bold px-4 py-2 disabled:opacity-40">{loading?'Henter prosjektgrunnlag…':'Vis / oppdater status'}</button>
 <button type="button" disabled={loading} className="block text-xs underline text-green-300" onClick={()=>{if(guardInvestmentNavigation()){setId('');setRevision(n=>n+1)}}}>Oppdater planliste</button>
 </>}
 {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}
 {data&&!report&&<p role="alert" className="text-xs text-amber-300">Ufullstendig eller ugyldig journal. Ingen status beregnet.</p>}
 {report&&data&&<div className="space-y-3">
 <section className="space-y-3" aria-label="Oppfølging neste 30 dager">
 <h3 className="font-bold text-white">Krever oppmerksomhet</h3>
 {!actions?<p role="alert" className="text-sm text-amber-300">Oppfølgingsgrunnlaget kunne ikke bekreftes.</p>:<>
 {!actions.complete&&<p role="alert" className="text-xs text-amber-300">Kun milepæler er bekreftet. Kontrollplanens status er ukjent.</p>}
 <div className="grid grid-cols-3 gap-2">{[{label:'Dato passert',n:actions.past},{label:'I dag',n:actions.today},{label:'Neste 30 dager',n:actions.upcoming}].map(x=><div key={x.label} className="rounded-lg border border-white/10 p-2"><p className="text-xs text-slate-400">{x.label}</p><p className="text-xl font-bold text-white">{x.n}{actions.complete?'':'+'}</p></div>)}</div>
 {!actions.actions.length&&<p className="text-xs text-slate-400">{actions.complete?'Ingen registrerte ukoblede datoer i perioden.':'Ingen ukoblede milepæler i perioden; kontrollplan ukjent.'}</p>}
 {actions.actions.slice(0,8).map(a=><article key={a.id} className="rounded-xl border border-white/10 p-3 space-y-1"><p className="text-xs text-slate-400">{a.date} · {a.period==='past'?'Avklar status':a.period==='today'?'I dag':'Kommende'}</p><p className="text-sm font-bold text-white break-words">{a.title}</p><p className="text-xs text-slate-300 whitespace-pre-wrap break-words">{a.detail}</p><p className="text-xs text-slate-400">{report.projects.get(a.scenarioId)} · {parcelName(a.parcelId)}</p>{showWorkspace&&<button type="button" className="min-h-11 rounded-lg border border-white/10 px-3 text-xs font-bold text-green-300" onClick={()=>{if(guardInvestmentNavigation())setTarget(old=>({scenarioId:a.scenarioId,parcelId:a.parcelId,section:a.section,experienceId:a.experienceId,token:(old?.token??0)+1}))}}>{a.section==='journal'?'Åpne prosjektjournal':'Åpne erfaringsbank og kontrollplan'}</button>}</article>)}
 {actions.actions.length>8&&<p className="text-xs text-slate-400">Viser første 8 av {actions.actions.length}. Se detaljoversikten for flere.</p>}
 <p className="text-xs text-slate-500">Ukoblede datoer krever avklaring, men betyr ikke nødvendigvis uutført arbeid.</p></>}
 </section>
 <button type="button" className="w-full min-h-11 text-left font-bold text-white" aria-expanded={details} onClick={()=>setDetails(x=>!x)}>Detaljer og gjennomført arbeid {details?'−':'+'}</button>
 {details&&<><div className="grid gap-2 grid-cols-2 sm:grid-cols-3">{[['Prosjekter i plan',report.projectCount],['Bekreftet koblede milepæler',report.linked.length],['Utførte milepælposter',report.completed],['Observasjonsposter',report.observations],['Måleposter',data.metrics],['Foreløpige erfaringsposter',data.learning]].map(([label,value])=><div key={String(label)} className="rounded-xl border border-white/10 p-3"><p className="text-xs text-slate-400">{label}</p><p className="text-xl font-bold text-white">{value??'Ukjent'}</p></div>)}</div>
 {([{label:'Ukoblet planlagt dato passert – avklar status',rows:report.past},{label:'Ukoblet planlagt i dag – avklar behov',rows:report.today},{label:'Ukoblede planlagte datoer neste 30 dager',rows:report.upcoming}]).map(g=><div key={g.label} className="space-y-1"><h4 className="text-sm font-bold text-white">{g.label} ({g.rows.length})</h4>{!g.rows.length?<p className="text-xs text-slate-400">Ingen registrerte planposter.</p>:g.rows.slice(0,10).map(r=><article key={r.id} className="rounded-lg border border-white/10 p-2"><p className="text-sm text-white">{r.title}</p><p className="text-xs text-slate-400">{r.event_date} · {report.projects.get(r.scenario_id)} · {parcelName(r.parcel_id)}</p></article>)}{g.rows.length>10&&<p className="text-xs text-slate-400">Viser første 10 av {g.rows.length}.</p>}</div>)}
 <section className="space-y-2 rounded-xl border border-white/10 p-3">
 <h4 className="text-sm font-bold text-white">Kontrollplan fra erfaringsbanken</h4>
 {!controls?<p role="alert" className="text-xs text-amber-300">Kontrollplanen kunne ikke bekreftes. Status er ukjent.</p>:<>
 {[{label:'Dato passert – avklar status',rows:controls.past},{label:'Kontroll planlagt i dag',rows:controls.today},{label:'Kontroll neste 30 dager',rows:controls.upcoming}].map(g=><div key={g.label}><p className="text-xs font-bold text-slate-300">{g.label} ({g.rows.length})</p>{g.rows.slice(0,10).map(r=><article key={r.id} className="rounded border border-white/10 p-2 text-xs text-slate-300"><p>{r.due_date} · {projectMetrics[r.metric].label}</p><p>{report.projects.get(r.scenario_id)??'Ukjent prosjekt'} · {parcelName(r.parcel_id)}</p><p className="whitespace-pre-wrap break-words">{r.control_note}</p></article>)}{g.rows.length>10&&<p className="text-xs text-slate-400">Viser første 10 av {g.rows.length}.</p>}</div>)}
 <p className="text-xs text-slate-400">{controls.later} ukoblede kontroller med senere dato. Dato passert betyr ikke nødvendigvis uutført.</p></>}
 {finished&&<div className="space-y-1"><h5 className="text-xs font-bold text-green-300">Dokumentert gjennomførte kontroller ({finished.size})</h5>{data.followups?.filter(r=>finished.has(r.id)).slice(0,10).map(r=><article key={r.id} className="rounded border border-green-500/20 p-2 text-xs text-slate-300"><p>{r.due_date} · {projectMetrics[r.metric].label}</p><p>{report.projects.get(r.scenario_id)??'Ukjent prosjekt'} · {parcelName(r.parcel_id)}</p><p className="whitespace-pre-wrap break-words">{finished.get(r.id)?.review_note}</p><p>Målereferanse: {finished.get(r.id)?.measurement_id}</p></article>)}{finished.size>10&&<p className="text-xs text-slate-400">Viser første 10 av {finished.size}.</p>}</div>}
 </section>
 <h4 className="text-sm font-bold text-white">Bekreftet koblet til utført arbeid ({report.linked.length})</h4>
 {report.linked.slice(0,10).map(x=><article key={x.planned.id} className="rounded-lg border border-green-500/20 p-2"><p className="text-sm text-white">{x.planned.title}</p><p className="text-xs text-slate-400">{report.projects.get(x.planned.scenario_id)} · {parcelName(x.planned.parcel_id)}</p><p className="text-xs text-slate-300">Planlagt {x.planned.event_date} · utført {x.completed.event_date}</p></article>)}
 {report.linked.length>10&&<p className="text-xs text-slate-400">Viser første 10 av {report.linked.length}.</p>}
 <p className="text-xs text-slate-400">{report.later} ukoblede planposter etter {report.through}. Kun eksplisitt bekreftede koblinger regnes som gjennomført. Ukoblet betyr ikke nødvendigvis uutført.</p>
 </>}
 </div>}
 {onNavigate&&<div className="flex flex-wrap gap-2">{[{tab:'farm_journal:yearwheel',label:'Åpne årshjul / etableringsplan'},{tab:'economy',label:'Åpne økonomi'},{tab:'farm_journal:learning',label:'Åpne kunnskapsbank'}].map(x=><button type="button" key={x.tab} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-green-300" onClick={()=>onNavigate(x.tab)}>{x.label}</button>)}</div>}
 {showWorkspace&&plans&&id&&<div ref={workspaceRef} className="scroll-mt-4"><OperationalInvestmentPanel key={id+':'+(target?.token??0)} plans={plans.rows} fixedPlanId={id} initialFocus={target??undefined}/></div>}
 <p className="text-xs text-slate-500">Ingen automatisk opprettelse i årshjul, endring av regnskap eller AI-kall. Oppdater status etter registreringer. Kildene leses separat.</p>
 </div>}
 </section>
}
