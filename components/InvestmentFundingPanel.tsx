import React,{useState} from 'react';
import {blankFunding,calculateFunding,fundingFields,type PlanRows,type FundingYear} from '../services/investmentFunding';
const fmt=(n:number)=>n.toLocaleString('nb-NO',{style:'currency',currency:'EUR'});
const field='w-full min-w-24 rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white';
const labels:Record<typeof fundingFields[number],string>={equity:'Ny egenkapital',loan:'Låneutbetaling',grant:'Bekreftet tilskudd',possibleGrant:'Mulig tilskudd (utelatt)',farmNet:'Netto øvrig drift',principal:'Avdrag',interest:'Renter'};
export default function InvestmentFundingPanel({rows}:{rows:PlanRows}){
 const [open,setOpen]=useState(false),[input,setInput]=useState(blankFunding),[confirmed,setConfirmed]=useState(false);
 const plan=calculateFunding(rows,input,confirmed);
 function change(year:number,key:typeof fundingFields[number],value:string){setInput(old=>({...old,years:old.years.map(y=>y.year===year?{...y,[key]:value}:y)}));setConfirmed(false);}
 function fillZeros(){setInput(old=>({...old,years:old.years.map(y=>{const next={...y};for(const k of fundingFields)if(!next[k].trim())next[k]='0';return next;})}));setConfirmed(false);}
 return <section className="rounded-xl border border-white/10 p-4 space-y-3">
 <button type="button" className="w-full flex justify-between text-left font-bold text-white" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>Kapital og finansiering <span>{open?'−':'+'}</span></button>
 {open&&<div className="space-y-3">
 <p className="text-sm text-slate-400">Manuelt finansieringsscenario i EUR. Åpningslikviditet er tilgjengelige kontanter ved starten av planen, ikke eiendelsverdi. Ny egenkapital og lån antas utbetalt før startinvesteringen; tilskudd, øvrig drift, renter og avdrag ved årsslutt. Angi faktisk forventet utbetalingsår, ikke søknadsår.</p>
 <div className="grid grid-cols-2 gap-2"><label className="text-xs text-slate-400">Åpningslikviditet<input className={field} inputMode="decimal" value={input.opening} onChange={e=>{setInput(old=>({...old,opening:e.target.value}));setConfirmed(false)}}/></label><label className="text-xs text-slate-400">Ønsket minimumsreserve<input className={field} inputMode="decimal" value={input.reserve} onChange={e=>{setInput(old=>({...old,reserve:e.target.value}));setConfirmed(false)}}/></label></div>
 <p className="text-xs text-slate-400">Øvrig drift er netto kontantstrøm uten de valgte prosjektene og uten finansieringspostene nedenfor. Kan være negativ. Bekreftet tilskudd er din egen forutsetning, ikke kontrollert mot et vedtak. Mulige tilskudd vises separat og inngår aldri i likviditeten. Avdrag og renter skal omfatte alle lån som belaster planen.</p>
 <button type="button" className="text-sm underline text-green-300" onClick={fillZeros}>Sett alle tomme årsfelter til 0 (eksplisitt antakelse)</button>
 <div className="overflow-auto"><table className="w-full text-xs text-slate-300"><thead><tr><th className="p-2 text-left">År</th>{fundingFields.map(k=><th key={k} className="p-2 text-left">{labels[k]}</th>)}</tr></thead><tbody>{input.years.map(y=><tr key={y.year} className="border-t border-white/10"><th className="p-2">{y.year}</th>{fundingFields.map(k=><td className="p-1" key={k}><input className={field} aria-label={labels[k]+' '+y.year} inputMode="decimal" value={y[k]} onChange={e=>change(y.year,k,e.target.value)}/></td>)}</tr>)}</tbody></table></div>
 <label className="flex items-start gap-2 text-xs text-slate-300"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Jeg har kontrollert utbetalingsår, at lånebetalinger er med, og at øvrig drift og finansiering ikke allerede inngår i prosjektkontantstrømmene. Beløpene er mine egne scenarioforutsetninger.</label>
 {!plan?<p className="text-xs text-amber-300">Fullfør alle beløp (0 der det ikke er noen kontantstrøm) og bekreft grunnlaget. Kun øvrig drift kan være negativ.</p>:<>
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-2"><div className="rounded-lg bg-white/5 p-3"><p className="text-xs text-slate-400">Største reserveunderskudd</p><strong className="text-white">{fmt(plan.peakGap)}</strong></div><div className="rounded-lg bg-white/5 p-3"><p className="text-xs text-slate-400">Første år under reserve</p><strong className="text-white">{plan.firstGap??'Ingen i modellen'}</strong></div><div className="rounded-lg bg-white/5 p-3"><p className="text-xs text-slate-400">Likviditet ved periodens slutt</p><strong className="text-white">{fmt(plan.endingCash)}</strong></div></div>
 <div className="overflow-auto"><table className="w-full text-xs text-slate-300"><thead><tr>{['År','Etter startinvestering','Ved årsslutt','Reserveunderskudd','Gjeldsbetaling'].map(x=><th key={x} className="text-left p-2">{x}</th>)}</tr></thead><tbody>{plan.rows.map(r=><tr key={r.year} className="border-t border-white/10">{[r.year,fmt(r.start),fmt(r.end),fmt(r.gap),fmt(r.debtService)].map((v,i)=><td key={i} className={'p-2 whitespace-nowrap '+(i===3&&r.gap>0?'text-amber-300':'')}>{v}</td>)}</tr>)}</tbody></table></div>
 <p className="text-sm text-slate-300">Mulige tilskudd, ikke medregnet: {fmt(plan.possibleGrants)}</p>
 </>}
 <p className="text-xs text-slate-500">Arbeidsutkast, ikke lagret. Årlig modell uten kontroll av lånesaldo, lånetilbud, skatter, støttevilkår eller likviditet innenfor året. Reserveunderskudd er ikke en anbefalt lånesum. Ingen bokføring, banktilkobling, søknad eller betaling.</p>
 </div>}
 </section>
}
