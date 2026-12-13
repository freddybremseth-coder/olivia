import {guardInvestmentNavigation} from '../services/investmentDraftGuard';
import React,{useState} from 'react';
import InvestmentCashflowPanel from './InvestmentCashflowPanel';
import { calculateEstablishment, initialEstablishmentInputs, type EstablishmentInputs } from '../services/establishmentPlanning';

const field='w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-white';
const fmt=(v:number|undefined,digits=2)=>v==null||!Number.isFinite(v)?'—':v.toLocaleString('nb-NO',{maximumFractionDigits:digits});
const money=(v:number|undefined)=>v==null?'—':fmt(v)+' €';
const costs:Array<[keyof EstablishmentInputs,string]>= [
 ['treePrice','Pris per tre (€)'],['soilAndPlanting','Jordarbeid og planting, samlet (€)'],
 ['waterInfrastructure','Vanninfrastruktur, samlet (€)'],['transportAndProtection','Transport og beskyttelse, samlet (€)'],
 ['otherCost','Øvrige etableringskostnader (€)'],['contingencyPct','Budsjettreserve (%)'],
];
const water:Array<[keyof EstablishmentInputs,string]>= [
 ['litersPerTree','Liter per tre per vanning'],['eventsPerWeek','Vanninger per uke, scenario'],
 ['usableStorageLiters','Brukbart reservoarvolum (L)'],['measuredFlowLh','Tilgjengelig vannmengde ved levering (L/time)'],
];

export default function EstablishmentPlanningPanel({onUsePlan}:{onUsePlan:(notes:string)=>void}){
 const [open,setOpen]=useState(false);
 const [input,setInput]=useState(initialEstablishmentInputs);
 const [notice,setNotice]=useState('');
 const result=calculateEstablishment(input);
 const renderField=([key,label]:[keyof EstablishmentInputs,string])=><label key={key} className="block text-xs text-slate-400">{label}<input inputMode={key==='trees'?'numeric':'decimal'} value={input[key]} onChange={e=>{setInput(p=>({...p,[key]:e.target.value}));setNotice('');}} placeholder={key==='trees'?'Antall':'Ikke avklart'} className={field+' mt-1'}/></label>;
 const usePlan=()=>{
   if(!result.trees)return;
   const entered=[...costs,...water].map(([key,label])=>label+': '+(input[key].trim()||'ikke avklart'));
   const notes=['ETABLERINGSPLAN 2027 – scenario, ikke bokført eller utført',
     'Planlagt antall: '+result.trees,...entered,
     'Sum registrerte kostnadsanslag (før reserve): '+money(result.subtotal),
     'Komplett budsjett inkl. reserve: '+money(result.total),
     'Beregnet kost per tre: '+money(result.costPerTree),
     'Vann per vanning: '+fmt(result.event)+' L',
     'Vann per uke: '+fmt(result.week)+' L',
     'Hele vanninger fra oppgitt brukbart lager uten påfyll: '+fmt(result.storageEvents,0),
     'Leveringstid per vanning ved oppgitt kapasitet: '+fmt(result.hours)+' timer',
     'Budsjettgrunnlag, IVA, faktisk plassering og vannkapasitet må avklares. Ingen automatisk vanningsordre.','SLUTT ETABLERINGSPLAN 2027'].join('\n');
   onUsePlan(notes);setNotice('Beregningen er overført til planforslaget nedenfor. Velg måned og lagre selv.');
 };
 return <section className="rounded-2xl border border-[#d9b657]/25 bg-[#d9b657]/[0.04] p-5 space-y-3">
   <div className="flex flex-wrap justify-between items-center gap-3"><div><h4 className="font-black text-white">Etableringsbudsjett og vannkapasitet 2027</h4><p className="text-xs text-slate-400 mt-1">350 trær som utgangspunkt. Ingen priser eller vanningsmengder antas.</p></div><button onClick={()=>{if(!open||guardInvestmentNavigation())setOpen(v=>!v)}} className="rounded-xl bg-white/10 px-4 py-2 text-sm text-white font-bold">{open?'Skjul beregning':'Åpne beregning'}</button></div>
   {open&&<>
    {renderField(['trees','Planlagt antall trær'])}
    <h5 className="font-bold text-white mt-3">Investeringsanslag</h5><p className="text-xs text-slate-400">Bruk samme avgiftsgrunnlag for alle anslag. Skriv 0 for bekreftet ingen kostnad; tomt betyr uavklart. Unngå å inkludere samme kostnad i flere felt.</p>
    <div className="grid gap-3 sm:grid-cols-2">{costs.map(renderField)}</div>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{[['Trær',money(result.purchase)],['Kjente kostnader før reserve',money(result.subtotal)],['Komplett anslag',money(result.total)],['Kost per tre',money(result.costPerTree)]].map(([label,value])=><div key={label} className="rounded-xl bg-black/25 p-3"><p className="text-xs text-slate-400">{label}</p><p className="text-xl font-bold text-white">{value}</p></div>)}</div>
    <p className="text-xs text-slate-400">{result.knownCostCount}/5 kostnadsgrupper utfylt. Komplett anslag krever også budsjettreserve.</p>
    <h5 className="font-bold text-white mt-4">Vannscenario for nye trær</h5><p className="text-xs text-slate-400">Fyll inn en selvvalgt, kontrollert mengde. Beregningen er ikke et agronomisk vanningsråd. Etablerte trær er ikke inkludert. Bruk tilgjengelig leveringskapasitet ved trærne, ikke nominell pumpekapasitet.</p>
    <div className="grid gap-3 sm:grid-cols-2">{water.map(renderField)}</div>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{[['Per vanning',result.event==null?'—':fmt(result.event)+' L'],['Per uke',result.week==null?'—':fmt(result.week)+' L'],['Hele vanninger fra lager uten påfyll',fmt(result.storageEvents,0)],['Leveringstid per vanning',result.hours==null?'—':fmt(result.hours)+' t']].map(([label,value])=><div key={label} className="rounded-xl bg-black/25 p-3"><p className="text-xs text-slate-400">{label}</p><p className="text-xl font-bold text-white">{value}</p></div>)}</div>
    <p className="text-xs text-amber-200">Kontroller vannkilde, brukbart volum, tap, vannkvalitet og faktisk kapasitet. Ingen reserve eller påfyll er antatt, og ingen vanning igangsettes.</p>
    <InvestmentCashflowPanel establishmentTotal={result.total}/>
    <button disabled={!result.trees} onClick={usePlan} className="w-full rounded-xl bg-[#d9b657] py-3 font-black text-black disabled:opacity-40">Overfør anslag til planforslaget</button>
    {notice&&<p role="status" className="text-xs text-green-200">{notice}</p>}
   </>}
 </section>;
}
