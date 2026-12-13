import {guardInvestmentNavigation} from '../services/investmentDraftGuard';
import React,{useState} from 'react';
import InvestmentFundingPanel from './InvestmentFundingPanel';
import BudgetEvidencePanel from './BudgetEvidencePanel';
import StrategicPlanArchive from './StrategicPlanArchive';
import {blankFunding} from '../services/investmentFunding';
import {buildInvestmentPlan,planStart,planEnd,type PlanEntry} from '../services/investmentPlanner';
import type {SavedInvestment} from '../services/investmentPortfolio';
const fmt=(n:number)=>n.toLocaleString('nb-NO',{style:'currency',currency:'EUR'});
const field='w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white';
export default function InvestmentPlannerPanel({scenarios}:{scenarios:SavedInvestment[]}){
 const [open,setOpen]=useState(false),[entries,setEntries]=useState<PlanEntry[]>([]),[selected,setSelected]=useState(''),[confirmed,setConfirmed]=useState(false);
 const [funding,setFunding]=useState(blankFunding),[fundingConfirmed,setFundingConfirmed]=useState(false);
 const plan=buildInvestmentPlan(entries,confirmed);
 function invalidate(){setConfirmed(false);setFundingConfirmed(false);setFunding(blankFunding());}
 function update(id:string,patch:Partial<PlanEntry>){setEntries(old=>old.map(e=>e.scenario.id===id?{...e,...patch}:e));invalidate();}
 function add(){const scenario=scenarios.find(s=>s.id===selected);if(!scenario||entries.length>=30||entries.some(e=>e.scenario.id===selected))return;setEntries(old=>[...old,{scenario,project:'',start:planStart,priority:'normal',requires:''}]);setSelected('');invalidate();}
 return <section className="rounded-xl border border-white/10 p-4 space-y-3">
 <button type="button" className="w-full flex justify-between text-left font-bold text-white" aria-expanded={open} onClick={()=>{if(!open||guardInvestmentNavigation())setOpen(x=>!x)}}>Investeringsplan {planStart}–{planEnd}<span>{open?'−':'+'}</span></button>
 {open&&<div className="space-y-4">
 <p className="text-sm text-slate-400">Arbeidsutkast: velg ett alternativ per faktisk prosjekt. Angi startår, egen prioritet og eventuell forutsetning i form av et tidligere planlagt prosjekt. Arbeidsutkastet kan lagres som en egen utviklingsplanversjon når både prosjekt- og finansieringsgrunnlaget er komplett.</p>
 <BudgetEvidencePanel/>
 <StrategicPlanArchive entries={entries} funding={funding} confirmed={confirmed} fundingConfirmed={fundingConfirmed} onRestore={p=>{setEntries(p.entries);setFunding(p.funding);setSelected('');setConfirmed(false);setFundingConfirmed(false)}}/>
 <label className="block text-xs text-slate-400">Legg til lagret scenario<select className={field} value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Velg scenario</option>{scenarios.filter(s=>!entries.some(e=>e.scenario.id===s.id)).map(s=><option key={s.id} value={s.id}>{s.name} ({s.created_at.slice(0,10)})</option>)}</select></label>
 <button type="button" className="rounded-lg bg-green-500 text-black px-3 py-2 font-bold disabled:opacity-40" disabled={!selected||entries.length>=30} onClick={add}>Legg til prosjekt</button>
 {entries.map(e=><article key={e.scenario.id} className="rounded-lg border border-white/10 p-3 space-y-2"><div className="flex justify-between gap-2"><strong className="text-sm text-white">{e.scenario.name}</strong><button type="button" className="text-xs underline text-amber-300" onClick={()=>{setEntries(old=>old.filter(x=>x.scenario.id!==e.scenario.id));invalidate()}}>Fjern</button></div><p className="text-xs text-slate-400 whitespace-pre-wrap break-words">{e.scenario.basis}</p>
 <label className="block text-xs text-slate-400">Unikt prosjektnavn (samme navn for alternative tilbud)<input className={field} maxLength={100} value={e.project} onChange={x=>update(e.scenario.id,{project:x.target.value})}/></label>
 <div className="grid grid-cols-2 gap-2"><label className="text-xs text-slate-400">Startår<select className={field} value={e.start} onChange={x=>update(e.scenario.id,{start:Number(x.target.value)})}>{Array.from({length:planEnd-planStart+1},(_,i)=><option key={i} value={planStart+i}>{planStart+i}</option>)}</select></label><label className="text-xs text-slate-400">Prioritet<select className={field} value={e.priority} onChange={x=>update(e.scenario.id,{priority:x.target.value as PlanEntry['priority']})}><option value="high">Høy</option><option value="normal">Normal</option><option value="low">Lav</option></select></label></div>
 <label className="block text-xs text-slate-400">Avhengig av tidligere prosjekt (valgfritt, bruk prosjektnavnet)<input className={field} maxLength={100} value={e.requires} onChange={x=>update(e.scenario.id,{requires:x.target.value})}/></label>
 </article>)}
 {entries.length>0&&<label className="flex items-start gap-2 text-xs text-slate-300"><input type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);setFundingConfirmed(false)}}/> Jeg har valgt kun ett alternativ per prosjekt, kontrollert felles pris- og avgiftsgrunnlag og bekreftet at inntekter, besparelser og kostnader ikke overlapper. År 1 er slutten av startåret.</label>}
 {plan.errors.map((e,i)=><p key={i} className="text-xs text-amber-300">{e}</p>)}
 {plan.rows&&<><p className="text-xs text-slate-400">Startinvestering ved årets begynnelse; drift og reinvestering ved årsslutt. Restverdi, finansiering, eksisterende likviditet og faktisk driftsbudsjett er ikke med. Dette er ikke en likviditetsprognose eller finansieringsanbefaling.</p>{plan.truncated&&<p className="text-xs text-amber-300">Noen kontantstrømmer fortsetter etter {planEnd} og er ikke med i oversikten.</p>}
 <div className="overflow-auto"><table className="w-full text-xs text-slate-300"><thead><tr>{['År','Startinvestering','Reinvestering','Netto drift','Netto år','Akkumulert'].map(x=><th key={x} className="text-left p-2">{x}</th>)}</tr></thead><tbody>{plan.rows.map(row=><tr key={row.year} className="border-t border-white/10">{[row.year,fmt(row.initial),fmt(row.reinvestment),fmt(row.netOperating),fmt(row.net),fmt(row.balance)].map((v,i)=><td key={i} className="p-2 whitespace-nowrap">{v}</td>)}</tr>)}</tbody></table></div>
 <p className="text-sm text-white">Brutto investeringer i perioden: {fmt(plan.rows.reduce((s,r)=>s+r.capitalOutlay,0))}</p><p className="text-sm text-white">Største modellerte underskudd ved årsstart/-slutt: {fmt(Math.max(0,...plan.rows.flatMap(r=>[-r.startBalance,-r.balance])))}</p>
 <p className="text-xs text-slate-400">Avhengighet kontrollerer kun tidligere start, ikke ferdigstillelse. Prioriteten er din egen merkelapp; ingen automatisk rangering eller omplanlegging. Faktisk kapitalbehov kan være høyere.</p>
 <p className="text-xs text-slate-400">Endringer i prosjektplanen nullstiller finansieringsutkastet. Kontroller og registrer finansieringen på nytt.</p>
 <InvestmentFundingPanel rows={plan.rows} input={funding} setInput={setFunding} confirmed={fundingConfirmed} setConfirmed={setFundingConfirmed}/></>}
 </div>}
 </section>
}
