import React,{useEffect,useRef,useState} from 'react';
import {buildProjectLearning,learningEvidence,type ProjectLearning} from '../services/investmentProjectLearning';
import {fetchProjectLearning,saveProjectLearning} from '../services/investmentProjectLearningData';
import {fetchProjectMetrics} from '../services/investmentProjectMetricsData';
import {metricHistoryGroups,type MetricGroup} from '../services/investmentMetricDashboard';
import LearningFollowupPanel from './LearningFollowupPanel';
import {useInvestmentDraftGuard,guardInvestmentNavigation,assertInvestmentOnline} from '../services/investmentDraftGuard';
import {madridDay} from '../services/soilLabMetrics';
const field='w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white';
type Scope={plan_id:string;scenario_id:string;parcel_id:string};
type LearningProps={group:MetricGroup;a:string;b:string;confirmed:boolean;scope?:never;initialExperienceId?:never}|{scope:Scope;initialExperienceId?:string;group?:never;a?:never;b?:never;confirmed?:never};
export default function ProjectLearningPanel({group,a,b,confirmed,scope:explicitScope,initialExperienceId}:LearningProps){
 const scope=explicitScope??group!.rows[0];
 const [note,setNote]=useState(''),[limits,setLimits]=useState(''),[follow,setFollow]=useState(''),[reviewed,setReviewed]=useState(false);
 const [history,setHistory]=useState<Awaited<ReturnType<typeof fetchProjectLearning>>|null>(null),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[retry,setRetry]=useState(false),[error,setError]=useState(''),[historyError,setHistoryError]=useState(''),[notice,setNotice]=useState('');
 const [selected,setSelected]=useState(initialExperienceId??''),[consent,setConsent]=useState(false),[answer,setAnswer]=useState('');
 useInvestmentDraftGuard(!!group&&!!(note.trim()||limits.trim()||follow.trim()),!!group&&busy,retry);
 const pending=useRef<ProjectLearning|null>(null),lock=useRef(false),active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 useEffect(()=>{if(group)return;let current=true;setHistory(null);setHistoryError('');fetchProjectLearning(scope.plan_id,scope.scenario_id,scope.parcel_id,initialExperienceId).then(h=>{if(current)setHistory(h)}).catch(e=>{if(current)setHistoryError(e instanceof Error?e.message:'Historikk utilgjengelig.')});return()=>{current=false}},[scope.plan_id,scope.scenario_id,scope.parcel_id,revision,!!group,initialExperienceId]);
 useEffect(()=>{setReviewed(false)},[a,b,confirmed]);
 async function persist(){
  if(lock.current||!pending.current)return;lock.current=true;setBusy(true);setError('');setNotice('');
  try{assertInvestmentOnline();await saveProjectLearning(pending.current);pending.current=null;setRetry(false);setReviewed(false);setNote('');setLimits('');setFollow('');setRevision(n=>n+1);setNotice('Foreløpig erfaring lagret med originalmålinger. Ingen årsak er bekreftet.')}
  catch(e){setRetry(true);setError(e instanceof Error?e.message:'Uavklart lagring.')}
  finally{lock.current=false;setBusy(false)}
 }
 async function save(){
  if(lock.current||pending.current||!group||!a||!b)return;
  try{assertInvestmentOnline();pending.current=buildProjectLearning(crypto.randomUUID(),group,a,b,note,limits,follow,!!confirmed&&reviewed);await persist()}catch(e){setError(e instanceof Error?e.message:'Kontroller vurderingen.')}
 }
 async function analyze(){
  const item=history?.rows.find(r=>r.id===selected);
  if(!item||!consent||lock.current||retry)return;
  lock.current=true;setBusy(true);setError('');setAnswer('');
  try{
   const fresh=await fetchProjectMetrics(scope.plan_id,scope.scenario_id,scope.parcel_id);
   const evidence=learningEvidence(item,metricHistoryGroups(fresh,scope.plan_id,scope.scenario_id,scope.parcel_id,madridDay()));
   if(!evidence)throw Error('Måleparet kan ikke lenger bekreftes i komplett historikk. Ingen AI-forespørsel sendt.');
   const {geminiService}=await import('../services/geminiService');
   if(!active.current)return;
   const response=await geminiService.reviewProjectLearning(evidence);if(active.current)setAnswer(response);
  }catch(e){if(active.current)setError(e instanceof Error?e.message:'AI-vurdering utilgjengelig.')}
  finally{lock.current=false;if(active.current)setBusy(false)}
 }
 return <section className="rounded-lg border border-white/10 p-3 space-y-3">
 <h5 className="font-bold text-white">{group?'Lagre gjennomgått prosjekterfaring':'Erfaringsbank og kontrollplan'}</h5>
 <p className="text-xs text-slate-400">{group?'Bevar en foreløpig vurdering, andre mulige forklaringer og neste kontroll.':'Se lagrede erfaringer og kontrollpunkter uten å velge en ny målesammenligning. Oppdater historikken etter nye registreringer.'} Ingen påstand om årsak eller automatisk godkjenning.</p>
 {error&&<p role="alert" className="text-xs text-amber-300">{error}</p>}{notice&&<p role="status" className="text-xs text-green-300">{notice}</p>}
 {group&&<><fieldset disabled={busy||retry||!confirmed||!a||!b} className="space-y-2">
 <label className="block text-xs text-slate-400">Din vurdering<textarea className={field} maxLength={1000} value={note} onChange={e=>{setNote(e.target.value);setReviewed(false)}}/></label>
 <label className="block text-xs text-slate-400">Begrensninger og andre mulige forklaringer<textarea className={field} maxLength={1000} value={limits} onChange={e=>{setLimits(e.target.value);setReviewed(false)}}/></label>
 <label className="block text-xs text-slate-400">Neste kontroll / manglende dokumentasjon<textarea className={field} maxLength={1000} value={follow} onChange={e=>{setFollow(e.target.value);setReviewed(false)}}/></label>
 <label className="flex items-start gap-2 text-xs text-slate-300"><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/> Jeg har gjennomgått måleparet og vil lagre en foreløpig erfaring.</label>
 <button type="button" disabled={!reviewed||!note.trim()||!limits.trim()||!follow.trim()} className="rounded-lg bg-green-500 text-black px-3 py-2 font-bold disabled:opacity-40" onClick={()=>void save()}>Lagre gjennomgått erfaring</button></fieldset>
 {retry&&<div className="space-y-2"><p className="text-xs text-amber-300">Samme ID ved nytt forsøk. Ikke bytt målegruppe før lagringen er kontrollert.</p><button disabled={busy} type="button" className="underline" onClick={()=>void persist()}>Prøv igjen</button><button disabled={busy} type="button" className="block text-xs underline" onClick={()=>{if(!lock.current&&window.confirm('Erfaringen kan være lagret. Kontroller historikken.')){pending.current=null;setRetry(false);setReviewed(false);setError('');setRevision(n=>n+1)}}}>Avslutt uavklart forsøk</button></div>}
 </>}
 {!group&&<><button type="button" disabled={busy||retry} className="text-xs underline text-green-300" onClick={()=>{if(!guardInvestmentNavigation())return;setSelected(initialExperienceId??'');setConsent(false);setAnswer('');setRevision(n=>n+1)}}>Oppdater erfaringshistorikk</button>
 {historyError?<p role="alert" className="text-xs text-amber-300">{historyError}</p>:!history?<p className="text-xs text-slate-400">Henter erfaringer…</p>:<>
 <p className="text-xs text-slate-400">{history.rows.length} av {history.total} foreløpige erfaringer for valgt prosjekt og parsell. Ingen automatisk gjenbruk.</p>
 {history.targetUnavailable&&<p role="alert" className="text-xs text-amber-300">Erfaringen fra valgt kontrollpunkt kunne ikke bekreftes. Ingen annen erfaring er valgt automatisk.</p>}
 <label className="block text-xs text-slate-400">Velg lagret erfaring<select className={field} disabled={busy||retry} value={history.rows.some(r=>r.id===selected)?selected:''} onChange={e=>{if(!guardInvestmentNavigation())return;setSelected(e.target.value);setConsent(false);setAnswer('')}}><option value="">Velg erfaring</option>{history.rows.map(r=><option key={r.id} value={r.id}>{r.created_at.slice(0,10)} · {r.interpretation.slice(0,100)}</option>)}</select></label>
 {history.rows.filter(r=>r.id===selected).map(r=><article key={r.id} className="space-y-1 text-xs text-slate-300 whitespace-pre-wrap break-words"><p>Vurdering: {r.interpretation}</p><p>Begrensninger: {r.limitations}</p><p>Neste kontroll: {r.follow_up}</p><p className="text-slate-500">Målereferanser: {r.before_id} / {r.after_id}</p></article>)}
 {history.rows.filter(r=>r.id===selected).map(r=><LearningFollowupPanel key={r.id} experience={r} disabled={busy||retry}/>)}
 {history.rows.some(r=>r.id===selected)&&<><label className="flex items-start gap-2 text-xs text-slate-300"><input type="checkbox" disabled={busy||retry} checked={consent} onChange={e=>setConsent(e.target.checked)}/> Jeg godtar at måletype, metode, antall, enheter og beregnede differanser sendes til AI-leverandørene som er tillatt i AI-innstillingene (inkludert eventuell reserveleverandør). Notater, navn og kildereferanser sendes ikke.</label><button type="button" disabled={!consent||busy||retry} className="rounded-lg bg-green-500 text-black px-3 py-2 font-bold disabled:opacity-40" onClick={()=>void analyze()}>{busy?'Arbeider…':'Be Olivia foreslå neste kontroll'}</button></>}
 {answer&&<article className="rounded bg-white/5 p-2 text-sm text-slate-300 whitespace-pre-wrap break-words"><strong>AI-forslag – ikke verifisert</strong><p>{answer}</p></article>}
 </>}
 </>}
 <p className="text-xs text-slate-500">Historikk beholdes uendret. AI vurderer bare én valgt erfaring etter ny kildekontroll. Ingen automatisk læring av årsak, modelltrening, regnskapsendring eller lagring av AI-svaret.</p>
 </section>
}
