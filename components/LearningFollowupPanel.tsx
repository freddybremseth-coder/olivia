import React,{useEffect,useRef,useState} from 'react';
import {buildLearningFollowup,type LearningFollowup} from '../services/investmentLearningFollowups';
import {fetchLearningFollowups,saveLearningFollowup} from '../services/investmentLearningFollowupsData';
import {fetchProjectMetrics} from '../services/investmentProjectMetricsData';
import {metricHistoryGroups} from '../services/investmentMetricDashboard';
import FollowupResultPanel from './FollowupResultPanel';
import {useInvestmentDraftGuard,guardInvestmentNavigation,assertInvestmentOnline} from '../services/investmentDraftGuard';
import {madridDay} from '../services/soilLabMetrics';
import type {SavedProjectLearning} from '../services/investmentProjectLearning';
const field='w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white';
export default function LearningFollowupPanel({experience,disabled}:{experience:SavedProjectLearning;disabled:boolean}){
 const {plan_id,scenario_id,parcel_id}=experience;
 const [due,setDue]=useState(madridDay),[note,setNote]=useState(experience.follow_up),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[revision,setRevision]=useState(0);
 const [history,setHistory]=useState<Awaited<ReturnType<typeof fetchLearningFollowups>>|null>(null);
 const pending=useRef<LearningFollowup|null>(null),lock=useRef(false),active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 useEffect(()=>{let current=true;setHistory(null);fetchLearningFollowups(plan_id,scenario_id,parcel_id).then(x=>{if(current)setHistory(x)}).catch(e=>{if(current)setError(e.message)});return()=>{current=false}},[plan_id,scenario_id,parcel_id,revision]);
 const existing=history?.find(x=>x.learning_id===experience.id);
 const [dirty,setDirty]=useState(false);
 useInvestmentDraftGuard(!existing&&dirty,busy,!!pending.current);
 async function persist(){
  if(lock.current||disabled)return;lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   assertInvestmentOnline();
   if(!pending.current){
    const fresh=await fetchProjectMetrics(plan_id,scenario_id,parcel_id);
    if(!active.current)return;
    const groups=metricHistoryGroups(fresh,plan_id,scenario_id,parcel_id,madridDay());
    pending.current=buildLearningFollowup(crypto.randomUUID(),experience,groups,due,note,confirmed,madridDay());
   }
   await saveLearningFollowup(pending.current);pending.current=null;setDirty(false);setConfirmed(false);setRevision(n=>n+1);setNotice('Kontrollpunkt lagret. Oppdater Min arbeidsdag for å se datoen.');
  }catch(e){if(active.current)setError(e instanceof Error?e.message:'Uavklart lagring.')}
  finally{lock.current=false;if(active.current)setBusy(false)}
 }
 return <section className="rounded border border-white/10 p-3 space-y-3">
 <h6 className="text-sm font-bold text-white">Planlegg neste kontroll</h6>
 <p className="text-xs text-slate-400">Én kontroll per gjennomgått erfaring, for samme måleområde og parsell. Du velger dato og innhold. Tidligere kildegrunnlag kontrolleres på nytt før lagring.</p>
 {error&&<p role="alert" className="text-xs text-amber-300">{error}</p>}{notice&&<p role="status" className="text-xs text-green-300">{notice}</p>}
 {existing?<><article className="text-xs text-slate-300 whitespace-pre-wrap break-words"><p>Planlagt {existing.due_date}</p><p>{existing.control_note}</p></article><FollowupResultPanel key={existing.id} followup={existing} experience={experience} disabled={disabled||busy}/></>:<fieldset disabled={disabled||busy||!!pending.current||!history} className="space-y-2">
 <label className="block text-xs text-slate-400">Kontrolldato<input type="date" className={field} min={madridDay()} max="2100-12-31" value={due} onChange={e=>{setDirty(true);setDue(e.target.value);setConfirmed(false)}}/></label>
 <label className="block text-xs text-slate-400">Hva skal kontrolleres?<textarea className={field} maxLength={1000} value={note} onChange={e=>{setDirty(true);setNote(e.target.value);setConfirmed(false)}}/></label>
 <label className="flex items-start gap-2 text-xs text-slate-300"><input type="checkbox" checked={confirmed} onChange={e=>{setDirty(true);setConfirmed(e.target.checked)}}/> Jeg har gjennomgått erfaringen og godkjenner dette kontrollpunktet.</label>
 <button type="button" disabled={!confirmed||!due||!note.trim()} onClick={()=>void persist()} className="rounded-lg bg-green-500 text-black px-3 py-2 text-xs font-bold disabled:opacity-40">Lagre kontrollpunkt</button></fieldset>}
 {pending.current&&<div className="space-y-2"><button type="button" disabled={busy||disabled} onClick={()=>void persist()} className="text-xs underline">Prøv samme registrering igjen</button><button type="button" disabled={busy} className="block text-xs underline" onClick={()=>{if(!lock.current&&window.confirm('Kontroller historikken. Kontrollpunktet kan være lagret.')){pending.current=null;setConfirmed(false);setError('');setRevision(n=>n+1)}}}>Avslutt uavklart forsøk</button></div>}
 <button type="button" disabled={busy||!!pending.current} className="text-xs underline text-green-300" onClick={()=>{if(guardInvestmentNavigation()){setError('');setRevision(n=>n+1)}}}>Oppdater kontrollplan</button>
 <p className="text-xs text-slate-500">Ingen automatisk opprettelse i årshjul, varsling eller AI-kall. Datoen er en avtalt kontroll, ikke en agronomisk instruksjon. Gjennomføring krever eksplisitt dokumentasjon.</p>
 </section>
}
