import React,{useEffect,useRef,useState} from 'react';
import {fetchDecisionCoverage} from '../services/decisionCoverageData';
import {fetchStrategicPlan} from '../services/strategicInvestmentPlanData';
import {supabase} from '../services/supabaseClient';
import {operationalEvidence,operationalFocus,operationalPeriod,type OperationalFocus} from '../services/operationalInvestmentContext';
import {guardInvestmentNavigation} from '../services/investmentDraftGuard';
import {madridDay} from '../services/soilLabMetrics';
import {harvestSeasonForDate} from '../services/harvestSeason';
import type {ActionFocus} from '../services/dailyActionFocus';
import type {SavedStrategicPlan} from '../services/strategicInvestmentPlan';
import PlantWaterContextPanel from './PlantWaterContextPanel';
import SeasonComparisonPanel from './SeasonComparisonPanel';
import InvestmentProjectLogPanel from './InvestmentProjectLogPanel';
import ProjectLearningPanel from './ProjectLearningPanel';
import InvestmentProjectMetricsPanel from './InvestmentProjectMetricsPanel';
function ProjectExperienceWorkspace({planId,scenarioId,parcelId,initialOpen=false,initialExperienceId}:{planId:string;scenarioId:string;parcelId:string;initialOpen?:boolean;initialExperienceId?:string}){
 const [open,setOpen]=useState(initialOpen);
 return <section className="rounded-lg border border-white/10 p-3 space-y-3"><button type="button" className="w-full font-bold text-left text-white" aria-expanded={open} onClick={()=>{if(!open||guardInvestmentNavigation())setOpen(x=>!x)}}>Erfaringsbank og kontrollplan {open?'−':'+'}</button>{open&&<ProjectLearningPanel scope={{plan_id:planId,scenario_id:scenarioId,parcel_id:parcelId}} initialExperienceId={initialExperienceId}/>}</section>;
}
const field='w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white';
const stateLabels={recorded:'Registreringer finnes',missing:'Mangler kvalifiserte data',partial:'Ufullstendig historikk',unavailable:'Kilde ikke bekreftet'};
type PlanSummary=Pick<SavedStrategicPlan,'id'|'name'|'created_at'|'model_version'>;
function ProjectContext({planId,initialFocus}:{planId:string;initialFocus?:ActionFocus}){
 const today=madridDay(),current=Number(today.slice(0,4)),currentSeason=harvestSeasonForDate(today);
 const [plan,setPlan]=useState<SavedStrategicPlan|null>(null),[parcels,setParcels]=useState<{id:string;name:string}[]|null>(null),[basisError,setBasisError]=useState('');
 const [project,setProject]=useState(initialFocus?.scenarioId??''),[parcel,setParcel]=useState(initialFocus?.parcelId??''),[focus,setFocus]=useState<OperationalFocus>('all'),[year,setYear]=useState(current),[season,setSeason]=useState(currentSeason);
 const [data,setData]=useState<Awaited<ReturnType<typeof fetchDecisionCoverage>>|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const request=useRef(0);
 useEffect(()=>{let active=true;Promise.all([fetchStrategicPlan(planId),supabase.from('parcels').select('id,name',{count:'exact'}).order('name').limit(1000)]).then(([p,r])=>{
 if(!active)return;if(p.model_version!==1||r.error||!r.data||r.count!==r.data.length)throw Error('Plan eller fullstendig parsellgrunnlag kunne ikke bekreftes.');setPlan(p);setParcels(r.data.map(x=>({id:String(x.id),name:String(x.name||x.id)})));
 }).catch(e=>{if(active)setBasisError(e instanceof Error?e.message:'Kunne ikke hente grunnlaget.')});return()=>{active=false}},[planId]);
 useEffect(()=>{request.current++;setData(null);setLoading(false);setError('');return()=>{request.current++}},[project,parcel,focus,year,season]);
 const entry=plan?.entries.find(e=>e.scenario.id===project),selected=!!parcels?.some(p=>p.id===parcel);
 const period=entry?operationalPeriod(entry.start,year,season,current,currentSeason):null;
 const ready=!!entry&&selected&&!!period;
 async function load(){
  if(!ready||loading)return;const id=++request.current;setData(null);setLoading(true);setError('');
  try{const d=await fetchDecisionCoverage(parcel,year,season);if(request.current===id)setData(d)}
  catch(e){if(request.current===id)setError(e instanceof Error?e.message:'Kontrollgrunnlag utilgjengelig.')}
  finally{if(request.current===id)setLoading(false)}
 }
 const result=data&&data.parcelId===parcel&&data.year===year&&data.season===season?data:null;
 const seasonStart=Number(currentSeason.slice(0,4));
 return <div className="space-y-3">
 {basisError?<p role="alert" className="text-sm text-amber-300">{basisError}</p>:!plan||!parcels?<p role="status" className="text-xs text-slate-400">Henter plan og parseller…</p>:<>
 <label className="block text-xs text-slate-400">Prosjekt<select className={field} disabled={loading} value={project} onChange={e=>{if(guardInvestmentNavigation())setProject(e.target.value)}}><option value="">Velg prosjekt</option>{plan.entries.map(e=><option key={e.scenario.id} value={e.scenario.id}>{e.project} · {e.start}</option>)}</select></label>
 <label className="block text-xs text-slate-400">Parsell (manuelt valgt; journalen lagrer koblingen)<select className={field} disabled={loading} value={parcel} onChange={e=>{if(guardInvestmentNavigation())setParcel(e.target.value)}}><option value="">Velg parsell</option>{parcels.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 <label className="block text-xs text-slate-400">Måleområde<select className={field} disabled={loading} value={focus} onChange={e=>setFocus(e.target.value as OperationalFocus)}>{Object.entries(operationalFocus).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select></label>
 <div className="grid gap-2 sm:grid-cols-2"><label className="text-xs text-slate-400">Felt og jord · kalenderår<select className={field} disabled={loading} value={year} onChange={e=>setYear(Number(e.target.value))}>{Array.from({length:Math.max(1,current-1999)},(_,i)=>current-i).map(y=><option key={y}>{y}</option>)}</select></label>
 <label className="text-xs text-slate-400">Produksjon og kost · sesong<select className={field} disabled={loading} value={season} onChange={e=>setSeason(e.target.value)}>{Array.from({length:Math.max(1,seasonStart-1999)},(_,i)=>seasonStart-i).map(y=>{const s=y+'/'+String(y+1).slice(-2);return <option key={s}>{s}</option>})}</select></label></div>
 {entry&&selected&&<InvestmentProjectLogPanel key={plan.id+':'+project+':'+parcel} plan={plan} scenarioId={project} parcelId={parcel} parcels={parcels} initialOpen={initialFocus?.section==='journal'&&initialFocus.scenarioId===project&&initialFocus.parcelId===parcel}/>}
 {entry&&selected&&<InvestmentProjectMetricsPanel key={'metrics:'+plan.id+':'+project+':'+parcel} plan={plan} scenarioId={project} parcelId={parcel} parcels={parcels}/>}
 {entry&&selected&&<ProjectExperienceWorkspace key={'experience:'+plan.id+':'+project+':'+parcel} planId={plan.id} scenarioId={project} parcelId={parcel} initialOpen={initialFocus?.section==='experience'&&initialFocus.scenarioId===project&&initialFocus.parcelId===parcel} initialExperienceId={initialFocus?.section==='experience'&&initialFocus.scenarioId===project&&initialFocus.parcelId===parcel?initialFocus.experienceId:undefined}/>}
 {period&&<p className="text-xs text-slate-300">Feltperiode: {period.field}. Høstesesong: {period.harvest}. {period.ongoing?'Minst én periode pågår.':''}</p>}
 <button type="button" disabled={!ready||loading} onClick={()=>void load()} className="rounded-lg bg-green-500 text-black px-3 py-2 font-bold disabled:opacity-40">{loading?'Kontrollerer kilder…':'Kontroller prosjektets målegrunnlag'}</button>
 {error&&<p role="alert" className="text-xs text-amber-300">{error}</p>}
 {result&&<div className="space-y-3"><p className="text-xs text-slate-400">Kontroll startet {new Date(result.checkedAt).toLocaleString('no-NO',{timeZone:'Europe/Madrid'})}. Registreringene leses separat fra eksisterende kilder.</p>
 {operationalEvidence(result.cards,focus).map(c=><article key={c.id} className="rounded-lg border border-white/10 p-2 space-y-1"><strong className="text-sm text-white">{c.label}</strong><p className={'text-xs '+(c.state==='recorded'?'text-slate-300':'text-amber-300')}>{stateLabels[c.state]}</p>{c.source&&<p className="text-xs text-slate-400">{c.source.count} kvalifiserte av {c.source.total} registreringer i kontrollgrunnlaget. {c.source.detail||''}</p>}<p className="text-xs text-slate-300">{c.next}</p></article>)}
 {(focus==='water'||focus==='planting'||focus==='all')&&<PlantWaterContextPanel parcelId={parcel} year={year} checked={result.checkedAt} revision={0}/>}
 <SeasonComparisonPanel parcelId={parcel}/>
 </div>}
 </>}
 <p className="text-xs text-slate-500">Målegrunnlaget er en midlertidig visning; prosjektjournalen lagres permanent. Registreringer er ikke nødvendigvis tilstrekkelige eller representative. Kalenderår og høstesesong er uavhengige. Startår er ikke faktisk gjennomføringsdato; ingen årsakssammenheng, automatisk kostnadsfordeling, vanning eller AI-overføring.</p>
 </div>
}
export default function OperationalInvestmentPanel({plans,fixedPlanId,initialFocus}:{plans:PlanSummary[];fixedPlanId?:string;initialFocus?:ActionFocus}){
 const [open,setOpen]=useState(!!initialFocus),[id,setId]=useState('');
 const activeId=fixedPlanId??id;
 return <section className="rounded-xl border border-white/10 p-4 space-y-3"><button type="button" className="w-full flex justify-between text-left font-bold text-white" aria-expanded={open} onClick={()=>{if(!open||guardInvestmentNavigation())setOpen(x=>!x)}}>Operasjonelt investeringsgrunnlag <span>{open?'−':'+'}</span></button>
 {open&&<><p className="text-xs text-slate-400">Se faktisk registrert drift før og etter planlagt investering. Gjenbruker Olivias målinger, journaler og sesongsammenligning. Prosjektjournalen lagrer milepæler og observasjonsreferanser separat.</p>{!fixedPlanId&&<label className="block text-xs text-slate-400">Planversjon<select className={field} value={id} onChange={e=>{if(guardInvestmentNavigation())setId(e.target.value)}}><option value="">Velg plan</option>{plans.filter(p=>p.model_version===1).map(p=><option key={p.id} value={p.id}>{p.name} · {p.created_at.slice(0,10)}</option>)}</select></label>}{!plans.length&&<p className="text-xs text-slate-400">Lagre en utviklingsplan først.</p>}{activeId&&plans.some(p=>p.id===activeId&&p.model_version===1)&&<ProjectContext key={activeId} planId={activeId} initialFocus={initialFocus}/>}</>}
 </section>
}
