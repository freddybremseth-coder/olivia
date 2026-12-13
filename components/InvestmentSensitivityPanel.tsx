import React,{useState} from 'react';
import InvestmentPortfolioPanel from './InvestmentPortfolioPanel';
import type {SavedInvestment} from '../services/investmentPortfolio';
import {calculateInvestment,type InvestmentInput} from '../services/investmentCashflow';
import {calculateSensitivity,comparableInvestment,neutralSensitivity,snapshotInvestment,type SensitivityInput} from '../services/investmentSensitivity';
const field='w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white';
const fmt=(n:number)=>n.toLocaleString('nb-NO',{style:'currency',currency:'EUR'});
const fields:Array<[keyof SensitivityInput,string]>=[['revenue','Årlige ekstra inntekter'],['savings','Årlige besparelser'],['operatingCost','Årlige ekstra driftskostnader'],['reinvestment','Senere investeringer'],['initialCost','Startinvestering'],['terminalValue','Netto restverdi']];
type Snapshot={id:string;name:string;input:InvestmentInput};
const payback=(n:number|null)=>n===null?'Ikke innen perioden':n===0?'År 0':'År '+n;
export default function InvestmentSensitivityPanel({base,onLoad}:{base:InvestmentInput;onLoad:(row:SavedInvestment)=>void}){
 const [open,setOpen]=useState(false),[changes,setChanges]=useState(neutralSensitivity),[name,setName]=useState(''),[snapshots,setSnapshots]=useState<Snapshot[]>([]),[sameBasis,setSameBasis]=useState(false);
 const original=calculateInvestment(base),sensitivity=calculateSensitivity(base,changes);
 const canCompare=sameBasis&&snapshots.length>=2&&snapshots.every(s=>comparableInvestment(snapshots[0].input,s.input));
 const save=(input:InvestmentInput,suffix:string)=>{
  if(!name.trim()||!calculateInvestment(input)||snapshots.length>=4)return;
  setSnapshots(prev=>[...prev,{id:crypto.randomUUID(),name:name.trim()+suffix,input:snapshotInvestment(input)}]);setName('');setSameBasis(false);
 };
 return <section className="rounded-xl border border-white/10 p-4 space-y-3">
 <button type="button" className="w-full flex justify-between text-left font-bold text-white" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>Følsomhet og investeringsalternativer <span>{open?'−':'+'}</span></button>
 {open&&<div className="space-y-4">
 <p className="text-sm text-slate-400">Test egne prosentvise endringer fra grunnscenarioet. 0 % betyr uendret; −20 % betyr en femtedel lavere verdi. Endringene gjelder alle relevante år. Ingen sannsynlighet, avlingsprognose eller markedspris antas.</p>
 <div className="grid gap-3 sm:grid-cols-2">{fields.map(([key,label])=><label key={key} className="text-xs text-slate-400">{label} · endring (%)<input className={field} inputMode="decimal" value={changes[key]} onChange={e=>setChanges(prev=>({...prev,[key]:e.target.value}))}/></label>)}</div>
 <button type="button" className="text-sm text-green-300 underline" onClick={()=>setChanges(neutralSensitivity())}>Nullstill endringer</button>
 {!original?<p role="status" className="text-sm text-amber-300">Fullfør grunnscenarioet ovenfor.</p>:!sensitivity?<p role="status" className="text-sm text-amber-300">Endringer må være fra −100 til +1000 prosent, og justerte beløp må være innenfor kalkulatorens gyldige område.</p>:<div className="space-y-2">
 <div className="overflow-auto"><table className="w-full text-xs text-left text-slate-300"><thead><tr>{['Måltall','Grunnscenario','Justert scenario'].map(t=><th key={t} className="p-2">{t}</th>)}</tr></thead><tbody>{[['Netto nåverdi',fmt(sensitivity.original.npv),fmt(sensitivity.result.npv)],['Kapitalbehov',fmt(sensitivity.original.peakFunding),fmt(sensitivity.result.peakFunding)],['Tilbakebetaling',payback(sensitivity.original.firstPayback),payback(sensitivity.result.firstPayback)],['Netto kontantstrøm inkl. restverdi',fmt(sensitivity.original.netWithResidual),fmt(sensitivity.result.netWithResidual)]].map(([label,a,b])=><tr key={label} className="border-t border-white/10"><th className="p-2 font-normal">{label}</th><td className="p-2 whitespace-nowrap">{a}</td><td className="p-2 whitespace-nowrap">{b}</td></tr>)}</tbody></table></div>
 <p className="text-sm text-white">Endring i netto nåverdi: {fmt(sensitivity.npvDelta)} · endring i kapitalbehov: {fmt(sensitivity.fundingDelta)}</p>
 {sensitivity.result.afterPaybackNegative&&<p className="text-xs text-amber-300">Justert scenario blir negativt igjen etter første tilbakebetaling.</p>}
 <p className="text-xs text-slate-400">Justerte beløp avrundes til cent. Renten og tidshorisonten er uendret. Dette er samlet følsomhet for valgte endringer, ikke separat effekt av avling og salgspris.</p>
 </div>}
 <section className="space-y-3 border-t border-white/10 pt-3">
 <h5 className="font-bold text-white">Sammenlign alternative scenarioer i denne økten</h5>
 <p className="text-xs text-slate-400">Ta vare på opptil fire øyeblikksbilder mens kalkulatoren er åpen. Endre grunnscenarioet for neste alternativ; tidligere øyeblikksbilder endres ikke. Ingen lagring i database eller nettleserens lokale lager.</p>
 <label className="text-xs text-slate-400 block">Navn på alternativ<input className={field} value={name} maxLength={100} onChange={e=>setName(e.target.value)} placeholder="F.eks. egen presse / nyplanting"/></label>
 <div className="flex flex-wrap gap-2"><button type="button" disabled={!original||!name.trim()||snapshots.length>=4} onClick={()=>save(base,'')} className="rounded-xl bg-white/10 text-white px-3 py-2 text-sm font-bold disabled:opacity-40">Behold grunnscenario</button><button type="button" disabled={!sensitivity||!name.trim()||snapshots.length>=4} onClick={()=>{if(sensitivity)save(sensitivity.scenario,' · justert')}} className="rounded-xl bg-white/10 text-white px-3 py-2 text-sm font-bold disabled:opacity-40">Behold justert scenario</button></div>
 {snapshots.map(s=>{const x=calculateInvestment(s.input)!;return <article key={s.id} className="rounded-xl border border-white/10 p-3 space-y-1"><div className="flex justify-between gap-2"><strong className="text-sm text-white">{s.name}</strong><button type="button" className="text-xs text-slate-400 underline" onClick={()=>{setSnapshots(prev=>prev.filter(p=>p.id!==s.id));setSameBasis(false)}}>Fjern</button></div><p className="text-xs text-slate-400">{s.input.years.length} år · rente {x.rate} % · start {fmt(x.initialCost)}</p><p className="text-sm text-slate-300">Nåverdi {fmt(x.npv)} · kapitalbehov {fmt(x.peakFunding)} · tilbakebetaling {payback(x.firstPayback)}</p>{x.afterPaybackNegative&&<p className="text-xs text-amber-300">Senere negativ akkumulert kontantstrøm.</p>}</article>})}
 {snapshots.length>=2&&<><label className="flex gap-2 items-start text-xs text-slate-300"><input type="checkbox" checked={sameBasis} onChange={e=>setSameBasis(e.target.checked)}/> Jeg har kontrollert at alternativene bruker samme starttid, pris- og avgiftsgrunnlag og samme referanse for merinntekter og merkostnader.</label>
 {canCompare?<div className="space-y-1"><p className="text-xs text-slate-400">Differanser mot første øyeblikksbilde ({snapshots[0].name}):</p>{snapshots.slice(1).map(s=>{const x=calculateInvestment(s.input)!,ref=calculateInvestment(snapshots[0].input)!;return <p key={s.id} className="text-sm text-slate-300">{s.name}: nåverdi {fmt(x.npv-ref.npv)} · kapitalbehov {fmt(x.peakFunding-ref.peakFunding)}</p>})}</div>:<p className="text-xs text-amber-300">Direkte differanser krever lik rente og tidshorisont samt din bekreftelse av felles sammenligningsgrunnlag.</p>}</>}
 </section>
 <InvestmentPortfolioPanel base={base} adjusted={sensitivity?.scenario??null} onLoad={row=>{setChanges(neutralSensitivity());onLoad(row)}}/>
 <p className="text-xs text-slate-500">Manuelle scenarioer, ikke investeringsbeslutninger. Øyeblikksbilder forsvinner når kalkulatoren lukkes eller siden lastes på nytt. Ingen automatisk rangering, investering, prisendring eller bokføring.</p>
 </div>}
 </section>
}
