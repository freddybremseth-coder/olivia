import React,{useEffect,useState} from 'react';
import {fetchBudgetEvidence} from '../services/budgetEvidenceData';
const fmt=(n:number)=>n.toLocaleString('nb-NO',{style:'currency',currency:'EUR'});
export default function BudgetEvidencePanel(){
 const [open,setOpen]=useState(false),[revision,setRevision]=useState(0),[data,setData]=useState<Awaited<ReturnType<typeof fetchBudgetEvidence>>|null>(null),[error,setError]=useState('');
 useEffect(()=>{if(!open)return;let active=true;setData(null);setError('');fetchBudgetEvidence().then(x=>{if(active)setData(x)}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Økonomigrunnlag utilgjengelig.')});return()=>{active=false}},[open,revision]);
 return <section className="rounded-xl border border-white/10 p-4 space-y-3">
 <button type="button" className="w-full flex justify-between text-left font-bold text-white" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>Økonomisk erfaringsgrunnlag <span>{open?'−':'+'}</span></button>
 {open&&<div className="space-y-3"><p className="text-sm text-slate-400">Leser gårdens eksisterende inntekts- og utgiftsjournal per registrert sesong. Mottatte inntekter, bokførte utgifter og planlagte kostnader holdes adskilt. B2B-ordre, fakturaer, batchfordelinger og separat tilskuddsregister summeres ikke på nytt.</p>
 <button type="button" className="text-xs underline text-green-300" onClick={()=>setRevision(n=>n+1)}>Oppdater grunnlag</button>
 {error?<p role="alert" className="text-sm text-amber-300">{error}</p>:!data?<p role="status" className="text-sm text-slate-400">Henter journalene…</p>:data.length===0?<p className="text-sm text-slate-400">Ingen registrerte inntekter eller utgifter.</p>:data.map(g=><article key={g.season} className="rounded-lg border border-white/10 p-3 space-y-2"><h5 className="font-bold text-white">Sesong {g.season}</h5>
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">{[{label:'Registrert mottatt',value:g.received,count:g.receivedCount},{label:'Bokført utgift',value:g.posted,count:g.postedCount},{label:'Planlagt kostnad',value:g.planned,count:g.plannedCount}].map(m=><div key={m.label} className="rounded-lg bg-white/5 p-2"><p className="text-xs text-slate-400">{m.label}</p><strong className="text-sm text-white">{m.count?fmt(m.value):'Ingen poster'}</strong><p className="text-xs text-slate-400">{m.count} poster</p></div>)}</div>
 {(g.undatedReceived+g.undatedPosted>0)&&<p className="text-xs text-amber-300">Mangler gyldig betalingsdato på {g.undatedReceived} inntekter og gyldig bilagsdato på {g.undatedPosted} utgifter.</p>}
 {g.invalid>0&&<p className="text-xs text-amber-300">{g.invalid} poster utelatt på grunn av valuta, beløp eller presisjon. Delsummer er ufullstendige.</p>}
 <p className="text-xs text-slate-400">Andre inntektsstatuser: {g.otherIncome}. Andre utgiftsstatuser: {g.otherExpenses}. Disse inngår ikke i beløpene.</p></article>)}
 <p className="text-xs text-slate-500">Journalstatus er ikke uavhengig betalingsbevis. Utgiftsjournalen har ikke egen betalingsdato. Beløpene kan ha ulikt avgiftsgrunnlag og sesonginndeling. Ingen nettoresultat, årsprognose eller automatisk overføring til finansieringsplan beregnes. Manglende poster betyr ikke at kostnaden er null.</p>
 </div>}
 </section>
}
