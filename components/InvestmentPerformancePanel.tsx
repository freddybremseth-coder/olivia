import React,{useEffect,useState} from 'react';
import InvestmentExperienceArchive from './InvestmentExperienceArchive';
import {fetchStrategicPlan} from '../services/strategicInvestmentPlanData';
import type {SavedStrategicPlan} from '../services/strategicInvestmentPlan';
import {blankActual,compareInvestmentPerformance,madridCalendarYear,performanceFields,type PerformanceField} from '../services/investmentPerformance';
const field='w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white';
const fmt=(n:number)=>n.toLocaleString('nb-NO',{style:'currency',currency:'EUR'});
const labels:Record<PerformanceField,string>={initial:'Startinvestering',revenue:'Ekstra inntekter',savings:'Besparelser',operatingCost:'Ekstra driftskostnader',reinvestment:'Reinvestering'};
type PlanSummary=Pick<SavedStrategicPlan,'id'|'name'|'created_at'|'model_version'>;
export default function InvestmentPerformancePanel({plans}:{plans:PlanSummary[]}){
 const [open,setOpen]=useState(false),[selected,setSelected]=useState(''),[baseline,setBaseline]=useState<SavedStrategicPlan|null>(null),[error,setError]=useState(''),[project,setProject]=useState(''),[year,setYear]=useState(''),[actual,setActual]=useState(blankActual),[confirmed,setConfirmed]=useState(false);
 const currentYear=madridCalendarYear();
 useEffect(()=>{setBaseline(null);setError('');setProject('');setYear('');setActual(blankActual());setConfirmed(false);if(!selected)return;let active=true;fetchStrategicPlan(selected).then(p=>{if(active){if(p.model_version!==1)throw Error('Ukjent beregningsmodell.');setBaseline(p)}}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Kunne ikke hente plan.')});return()=>{active=false}},[selected]);
 const entry=baseline?.entries.find(e=>e.scenario.id===project);
 const years=entry?entry.scenario.input.years.map((_,i)=>entry.start+i).filter(y=>y<currentYear):[];
 const result=entry?compareInvestmentPerformance(entry,Number(year),actual,confirmed,currentYear):null;
 function reset(){setActual(blankActual());setConfirmed(false);}
 return <section className="rounded-xl border border-white/10 p-4 space-y-3">
 <button type="button" className="w-full flex justify-between text-left font-bold text-white" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>Investeringsoppfølging – plan mot faktisk <span>{open?'−':'+'}</span></button>
 {open&&<div className="space-y-3">
 <p className="text-sm text-slate-400">Velg en uforanderlig planversjon som referanse. Registrer faktiske kontantstrømmer for ett prosjekt og ett avsluttet kalenderår, med kilde. Ingen automatisk kobling til regnskapet.</p>
 <label className="block text-xs text-slate-400">Opprinnelig planversjon<select className={field} value={selected} onChange={e=>{setBaseline(null);setSelected(e.target.value)}}><option value="">Velg plan</option>{plans.filter(p=>p.model_version===1).map(p=><option key={p.id} value={p.id}>{p.name} · {p.created_at.slice(0,19).replace('T',' ')}</option>)}</select></label>
 {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}
 {selected&&!baseline&&!error&&<p role="status" className="text-xs text-slate-400">Henter planversjon…</p>}
 {baseline&&<><p className="text-xs text-slate-400 whitespace-pre-wrap break-words">{baseline.notes}</p><label className="block text-xs text-slate-400">Prosjekt<select className={field} value={project} onChange={e=>{setProject(e.target.value);setYear('');reset()}}><option value="">Velg prosjekt</option>{baseline.entries.map(e=><option key={e.scenario.id} value={e.scenario.id}>{e.project}</option>)}</select></label></>}
 {entry&&<><p className="text-xs text-slate-400 whitespace-pre-wrap break-words">Referanse: {entry.scenario.name} – {entry.scenario.basis}</p>
 <label className="block text-xs text-slate-400">Avsluttet kalenderår<select className={field} value={year} onChange={e=>{setYear(e.target.value);reset()}}><option value="">Velg år</option>{years.map(y=><option key={y} value={y}>{y}</option>)}</select></label>
 {!years.length&&<p className="text-xs text-amber-300">Ingen avsluttede kalenderår for dette prosjektet ennå.</p>}</>}
 {entry&&year&&<><p className="text-xs text-slate-400">Bruk samme avgifts-, pris- og referansegrunnlag som planen. Inntekter og besparelser kan være negative. Registrer 0 eksplisitt dersom det ikke var en kontantstrøm. Forsinket startinvestering registreres i året den faktisk ble betalt.</p>
 {performanceFields.map(k=><label key={k} className="block text-xs text-slate-400">{labels[k]} – faktisk EUR<input className={field} inputMode="decimal" value={actual[k]} onChange={e=>{setActual(old=>({...old,[k]:e.target.value}));setConfirmed(false)}}/></label>)}
 <label className="block text-xs text-slate-400">Dokumentasjon / bilagsreferanser og forklaring<textarea className={field} maxLength={2000} value={actual.source} onChange={e=>{setActual(old=>({...old,source:e.target.value}));setConfirmed(false)}}/></label>
 <label className="flex items-start gap-2 text-xs text-slate-300"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Jeg har kontrollert hele kalenderåret, dokumentasjonen, samme sammenligningsgrunnlag og at beløpene ikke er dobbeltregnet.</label>
 {!result?<p className="text-xs text-amber-300">Fyll inn alle beløp, dokumentasjon og bekreftelse for å vise avvik.</p>:<>
 <div className="overflow-auto"><table className="w-full text-xs text-slate-300"><thead><tr>{['Post','Plan','Faktisk','Avvik (faktisk − plan)'].map(t=><th key={t} className="text-left p-2">{t}</th>)}</tr></thead><tbody>{result.rows.map(row=><tr key={row.field} className="border-t border-white/10">{[labels[row.field],fmt(row.expected),fmt(row.actual),fmt(row.delta)].map((v,i)=><td key={i} className="p-2 whitespace-nowrap">{v}</td>)}</tr>)}<tr className="border-t border-white/20 font-bold">{['Netto prosjektkontantstrøm',fmt(result.expectedNet),fmt(result.actualNet),fmt(result.netDelta)].map((v,i)=><td key={i} className="p-2 whitespace-nowrap">{v}</td>)}</tr></tbody></table></div>
 <p className="text-xs text-slate-400">Positivt avvik på en kostnad betyr høyere kostnad; positivt nettoavvik betyr bedre kontantstrøm. Ingen restverdi, finansiering eller total gårdslønnsomhet inngår.</p>
 </>}
 {baseline&&<InvestmentExperienceArchive key={baseline.id+':'+project+':'+year} plan={baseline} scenarioId={project} year={Number(year)} actual={actual} confirmed={!!result} onRestore={a=>{setActual(a);setConfirmed(false)}}/>}</>}
 <p className="text-xs text-slate-500">Manuelt arbeidsutkast. Bruk erfaringshistorikken for permanent lagring. Ingen resultater sendes til AI ennå. Bilagsreferanser og brukerbekreftelse er ikke uavhengig revisjon.</p>
 </div>}
 </section>
}
