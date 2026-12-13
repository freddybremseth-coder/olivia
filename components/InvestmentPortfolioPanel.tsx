import {guardInvestmentNavigation} from '../services/investmentDraftGuard';
import React,{useEffect,useRef,useState} from 'react';
import InvestmentPlannerPanel from './InvestmentPlannerPanel';
import {calculateInvestment,type InvestmentInput} from '../services/investmentCashflow';
import {buildInvestmentSnapshot,portfolioComparison,type SavedInvestment,type InvestmentSnapshot} from '../services/investmentPortfolio';
import {fetchInvestmentScenarios,saveInvestmentScenario} from '../services/investmentPortfolioData';
const field='w-full rounded-xl border border-white/10 bg-black/40 p-3 text-white text-sm';
const fmt=(n:number)=>n.toLocaleString('nb-NO',{style:'currency',currency:'EUR'});
const payback=(n:number|null)=>n===null?'Ikke innen perioden':'År '+n;
export default function InvestmentPortfolioPanel({base,adjusted,onLoad}:{base:InvestmentInput;adjusted:InvestmentInput|null;onLoad:(row:SavedInvestment)=>void}){
 const [open,setOpen]=useState(false),[name,setName]=useState(''),[basis,setBasis]=useState(''),[history,setHistory]=useState<Awaited<ReturnType<typeof fetchInvestmentScenarios>>|null>(null),[revision,setRevision]=useState(0),[saving,setSaving]=useState(false),[retry,setRetry]=useState(false),[error,setError]=useState(''),[historyError,setHistoryError]=useState(''),[notice,setNotice]=useState('');
 const [selected,setSelected]=useState<string[]>([]),[confirmed,setConfirmed]=useState(false);
 const pending=useRef<InvestmentSnapshot|null>(null),lock=useRef(false);
 useEffect(()=>{if(!open)return;let active=true;setHistory(null);setHistoryError('');setSelected([]);setConfirmed(false);fetchInvestmentScenarios().then(h=>{if(active)setHistory(h)}).catch(e=>{if(active)setHistoryError(e instanceof Error?e.message:'Historikk utilgjengelig')});return()=>{active=false}},[open,revision]);
 async function persist(){
  if(lock.current||!pending.current)return;
  lock.current=true;setSaving(true);setError('');setNotice('');
  try{await saveInvestmentScenario(pending.current);pending.current=null;setRetry(false);setName('');setBasis('');setRevision(n=>n+1);setNotice('Scenario lagret permanent som eget øyeblikksbilde.')}
  catch(e){setRetry(true);setError(e instanceof Error?e.message:'Lagring kunne ikke bekreftes.')}
  finally{lock.current=false;setSaving(false)}
 }
 async function save(input:InvestmentInput){
  if(lock.current||pending.current)return;
  try{pending.current=buildInvestmentSnapshot(crypto.randomUUID(),name,basis,input);await persist()}catch(e){setError(e instanceof Error?e.message:'Kontroller scenarioet.')}
 }
 const picked=selected.map(id=>history?.rows.find(r=>r.id===id)).filter((r):r is SavedInvestment=>!!r);
 const comparison=portfolioComparison(picked,confirmed);
 const validName=!!name.trim()&&!!basis.trim();
 return <section className="rounded-xl border border-white/10 p-4 space-y-3">
 <button type="button" disabled={saving||retry} className="w-full flex justify-between text-left font-bold text-white disabled:opacity-50" aria-expanded={open} onClick={()=>{if(!open||guardInvestmentNavigation())setOpen(x=>!x)}}>Permanent investeringsportefølje <span>{open?'−':'+'}</span></button>
 {open&&<div className="space-y-4">
 <p className="text-sm text-slate-400">Lagre komplette forutsetninger i Olivia, ikke i regnskapet. Hvert scenario er en egen versjon. Åpne en lagret versjon i kalkulatoren, juster den og lagre et nytt øyeblikksbilde ved behov.</p>
 {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}{notice&&<p role="status" className="text-sm text-green-300">{notice}</p>}
 <fieldset disabled={saving||retry} className="space-y-2">
 <label className="block text-xs text-slate-400">Prosjekt og versjon<input className={field} maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="F.eks. Vannreservoar – tilbud A"/></label>
 <label className="block text-xs text-slate-400">Forutsetninger og sammenligningsgrunnlag<textarea className={field} maxLength={2000} value={basis} onChange={e=>setBasis(e.target.value)} placeholder="Starttid, pris- og avgiftsgrunnlag, alternativ dagens drift, kilde til anslag"/></label>
 <div className="flex flex-wrap gap-2"><button type="button" disabled={!validName||!calculateInvestment(base)} onClick={()=>void save(base)} className="rounded-xl bg-green-500 text-black px-3 py-2 font-bold disabled:opacity-40">Lagre grunnscenario</button><button type="button" disabled={!validName||!adjusted||!calculateInvestment(adjusted)} onClick={()=>{if(adjusted)void save(adjusted)}} className="rounded-xl bg-white/10 text-white px-3 py-2 font-bold disabled:opacity-40">Lagre justert scenario</button></div>
 </fieldset>
 {retry&&<div className="space-y-2"><p className="text-xs text-amber-300">Uavklart lagring. Prøv igjen med samme ID og innhold.</p><button disabled={saving} onClick={()=>void persist()} className="rounded-xl bg-green-500 text-black px-3 py-2 font-bold">Prøv igjen</button><button disabled={saving} className="block underline text-xs" onClick={()=>{if(!lock.current&&window.confirm('Scenarioet kan ha blitt lagret. Kontroller porteføljen før du lagrer en ny versjon.')){pending.current=null;setRetry(false);setError('');setRevision(n=>n+1)}}}>Avslutt uavklart forsøk</button></div>}
 <div className="flex justify-between items-center"><h5 className="font-bold text-white">Lagrede scenarioer</h5><button type="button" disabled={saving||retry} className="text-xs underline text-green-300" onClick={()=>{if(guardInvestmentNavigation())setRevision(n=>n+1)}}>Oppdater</button></div>
 {historyError?<p role="alert" className="text-sm text-amber-300">{historyError}</p>:!history?<p role="status" className="text-xs text-slate-400">Henter porteføljen…</p>:<>
 <p className="text-xs text-slate-400">Viser {history.rows.length} av {history.total} scenarioer. Velg opptil fire for sammenligning.</p>
 {history.total>history.rows.length&&<p className="text-xs text-amber-300">Kun de siste 100 scenarioene er hentet; dette er ikke en full porteføljeoversikt.</p>}
 {history.rows.map(r=>{const x=r.model_version===1?calculateInvestment(r.input):null;return <article key={r.id} className="rounded-xl border border-white/10 p-3 space-y-2"><div className="flex gap-2 items-start"><input type="checkbox" aria-label={'Velg '+r.name} disabled={!x||(!selected.includes(r.id)&&selected.length>=4)} checked={selected.includes(r.id)} onChange={e=>{setSelected(old=>e.target.checked?[...old,r.id]:old.filter(id=>id!==r.id));setConfirmed(false)}}/><div className="flex-1"><h6 className="font-bold text-sm text-white">{r.name}</h6><p className="text-xs text-slate-400">{String(r.created_at).slice(0,10)} · {r.input.years.length} år</p></div><button type="button" disabled={!x||saving||retry} className="text-xs underline text-green-300 disabled:opacity-40" onClick={()=>{if(window.confirm('Åpne dette scenarioet som et nytt arbeidsutkast? Dagens uregistrerte kalkyle erstattes.'))onLoad(r)}}>Åpne</button></div>
 <p className="text-xs text-slate-300 whitespace-pre-wrap break-words">{r.basis}</p>{x?<p className="text-sm text-slate-300">Nåverdi {fmt(x.npv)} · kapitalbehov {fmt(x.peakFunding)} · tilbakebetaling {payback(x.firstPayback)}</p>:<p className="text-xs text-amber-300">Ugyldig eller ukjent beregningsversjon. Kan ikke sammenlignes.</p>}</article>})}
 {picked.length>=2&&<><label className="flex gap-2 items-start text-xs text-slate-300"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Jeg har kontrollert samme starttid, pris- og avgiftsgrunnlag og referansealternativ.</label>
 {comparison?<div className="space-y-2"><p className="text-xs text-slate-400">Differanser mot {comparison[0].name}:</p>{comparison.slice(1).map(x=><p key={x.id} className="text-sm text-slate-300">{x.name}: nåverdi {fmt(x.npvDelta)} · kapitalbehov {fmt(x.fundingDelta)}</p>)}</div>:<p className="text-xs text-amber-300">Direkte differanser krever lik rente, periode og bekreftet sammenligningsgrunnlag.</p>}</>}
 </>}
 <InvestmentPlannerPanel scenarios={history?.rows??[]}/>
 <p className="text-xs text-slate-500">Historikken alene summeres ikke; bruk en eksplisitt investeringsplan med kontrollerte forutsetninger. Ingen automatiske investeringer, bokføring eller anbefalinger.</p>
 </div>}
 </section>
}
