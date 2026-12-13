import {guardInvestmentNavigation} from '../services/investmentDraftGuard';
import React,{useState} from 'react';
import type {SavedInvestment} from '../services/investmentPortfolio';
import InvestmentSensitivityPanel from './InvestmentSensitivityPanel';
import {blankInvestmentYear,calculateInvestment,investmentNumber,type AnnualInvestmentInput} from '../services/investmentCashflow';
const field='w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white';
const fmt=(n:number)=>n.toLocaleString('nb-NO',{style:'currency',currency:'EUR'});
const fields:Array<[keyof AnnualInvestmentInput,string]>=[['revenue','Ekstra inntekter (€)'],['savings','Sparte kostnader (€)'],['operatingCost','Ekstra driftskostnader (€)'],['reinvestment','Nye investeringer (€)']];
export default function InvestmentCashflowPanel({establishmentTotal}:{establishmentTotal:number|undefined}){
 const [open,setOpen]=useState(false),[mode,setMode]=useState<'establishment'|'manual'>('establishment'),[manualCost,setManualCost]=useState(''),[name,setName]=useState(''),[rate,setRate]=useState(''),[terminal,setTerminal]=useState('');
 const [years,setYears]=useState<AnnualInvestmentInput[]>(()=>Array.from({length:5},blankInvestmentYear));
 const loadSaved=(row:SavedInvestment)=>{setMode('manual');setManualCost(row.input.initialCost!.toLocaleString('en-US',{useGrouping:false,maximumSignificantDigits:21}));setName(row.name);setRate(row.input.discountRate);setTerminal(row.input.terminalValue);setYears(row.input.years.map(y=>({...y})));};
 const initial=mode==='establishment'?establishmentTotal:investmentNumber(manualCost);
 const result=calculateInvestment({initialCost:initial,discountRate:rate,terminalValue:terminal,years});
 const fieldFor=(i:number,key:keyof AnnualInvestmentInput,value:string)=>setYears(old=>old.map((row,j)=>i===j?{...row,[key]:value}:row));
 const resize=(n:number)=>{if(n<1||n>30)return;if(n<years.length&&!window.confirm('Fjerne de siste årene og deres anslag?'))return;setYears(old=>Array.from({length:n},(_,i)=>old[i]??blankInvestmentYear()))};
 return <section className="rounded-xl border border-white/10 p-4 space-y-3">
 <button type="button" className="w-full flex justify-between text-left font-bold text-white" aria-expanded={open} onClick={()=>{if(!open||guardInvestmentNavigation())setOpen(x=>!x)}}>Olivia Investment Intelligence · kontantstrøm <span>{open?'−':'+'}</span></button>
 {open&&<div className="space-y-4">
 <p className="text-sm text-slate-400">Manuelt scenario mot å fortsette som i dag. Bruk samme EUR-pris- og avgiftsgrunnlag gjennom hele beregningen. Ikke legg inn samme inntekt eller besparelse flere ganger. Tomme felt er uavklarte; skriv 0 når null er ditt anslag.</p>
 <label className="block text-xs text-slate-400">Investeringsgrunnlag<select className={field} value={mode} onChange={e=>{setMode(e.target.value as typeof mode);setYears(old=>old.map(()=>blankInvestmentYear()));setRate('');setTerminal('')}}><option value="establishment">Etableringsbudsjettet ovenfor</option><option value="manual">Annen investering</option></select></label>
 {mode==='manual'&&<div className="grid gap-3 sm:grid-cols-2"><label className="text-xs text-slate-400">Prosjekt (valgfritt)<input className={field} value={name} maxLength={100} onChange={e=>setName(e.target.value)} placeholder="F.eks. presse eller maskin"/></label><label className="text-xs text-slate-400">Investering ved start (€)<input inputMode="decimal" className={field} value={manualCost} onChange={e=>setManualCost(e.target.value)}/></label></div>}
 <p className="text-sm text-white">Investering ved start: {initial===undefined?'Uavklart – fyll inn investeringsgrunnlaget':fmt(initial)}</p>
 <div className="grid gap-3 sm:grid-cols-3">
 <label className="text-xs text-slate-400">Antall år<select className={field} value={years.length} onChange={e=>resize(Number(e.target.value))}>{Array.from({length:30},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label>
 <label className="text-xs text-slate-400">Valgt kalkulasjonsrente (%)<input className={field} inputMode="decimal" value={rate} onChange={e=>setRate(e.target.value)} placeholder="Ikke valgt"/></label>
 <label className="text-xs text-slate-400">Netto restverdi siste år (€)<input className={field} inputMode="decimal" value={terminal} onChange={e=>setTerminal(e.target.value)} placeholder="0 hvis ingen"/></label>
 </div>
 <p className="text-xs text-slate-400">Fyll inn årlige kontantstrømmer som endring fra dagens drift. For nyplanting kan de første årene ha kostnader uten inntekter. Bruk nominelle beløp og nominell rente, eller faste priser og realrente. Ingen finansiering, inntektsskatt eller separat arbeidskapital er automatisk beregnet.</p>
 <div className="space-y-2 max-h-[34rem] overflow-auto">{years.map((row,i)=><fieldset key={i} className="rounded-xl border border-white/10 p-3"><legend className="text-sm font-bold text-white px-1">År {i+1}</legend><div className="grid gap-2 sm:grid-cols-2">{fields.map(([key,label])=><label key={key} className="text-xs text-slate-400">{label}<input className={field} inputMode="decimal" value={row[key]} onChange={e=>fieldFor(i,key,e.target.value)} placeholder="Uavklart"/></label>)}</div></fieldset>)}</div>
 {!result?<p role="status" className="text-sm text-amber-300">Fullfør alle beløp, restverdi og rente (0–100 %). Ingen lønnsomhetsberegning vises med uavklarte forutsetninger.</p>:<div className="space-y-3">
 <h5 className="font-bold text-white">Scenarioresultat{mode==='manual'&&name.trim()?' · '+name.trim():''}</h5>
 <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{[['Netto nåverdi',fmt(result.npv)],['Samlet netto kontantstrøm inkl. restverdi',fmt(result.netWithResidual)],['Første tilbakebetaling ved årsslutt (uten restverdi)',result.firstPayback===null?'Ikke innen perioden':result.firstPayback===0?'Ingen startkostnad':'År '+result.firstPayback],['Største akkumulert kapitalbehov (uten restverdi)',fmt(result.peakFunding)]].map(([label,value])=><div key={label} className="rounded-xl bg-black/25 p-3"><p className="text-xs text-slate-400">{label}</p><p className="text-lg font-bold text-white">{value}</p></div>)}</div>
 {result.afterPaybackNegative&&<p className="text-sm text-amber-300">Akkumulert kontantstrøm blir negativ igjen etter første tilbakebetaling.</p>}
 <div className="overflow-auto"><table className="w-full text-xs text-left text-slate-300"><thead><tr>{['År','Netto drift og reinvestering','Restverdi','Akkumulert uten restverdi','Nåverdi av årets strøm'].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody><tr className="border-t border-white/10"><td className="p-2">0</td><td className="p-2">{fmt(-result.initialCost)}</td><td className="p-2">—</td><td className="p-2">{fmt(-result.initialCost)}</td><td className="p-2">{fmt(-result.initialCost)}</td></tr>{result.rows.map(row=><tr key={row.year} className="border-t border-white/10">{[row.year,fmt(row.net),fmt(row.residual),fmt(row.cumulative),fmt(row.discounted)].map((value,i)=><td key={i} className="p-2 whitespace-nowrap">{value}</td>)}</tr>)}</tbody></table></div>
 </div>}
 <InvestmentSensitivityPanel base={{initialCost:initial,discountRate:rate,terminalValue:terminal,years}} onLoad={loadSaved}/>
 <p className="text-xs text-slate-500">Scenario, ikke verifisert lønnsomhet eller investeringsråd. Alle fremtidige strømmer antas ved årsslutt. Restverdi inngår bare i total og nåverdi, ikke tilbakebetaling eller kapitalbehov. Ingen bokføring, finansiering eller bestilling utføres. Arbeidsutkastet forsvinner ved ny sideinnlasting med mindre du lagrer et scenario i porteføljen.</p>
 </div>}
 </section>
}
