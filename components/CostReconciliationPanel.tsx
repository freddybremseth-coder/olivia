import React from 'react';
import {reconcileProductionCosts} from '../services/costReconciliation';
import type {CostExpense,CostBatch,BatchCostAllocation,LotDirectCost,CostLot} from '../services/productionCosts';
import type {Parcel} from '../types';
const fmt=(n:number|null)=>n===null?'Ikke dokumentert':new Intl.NumberFormat('nb-NO',{style:'currency',currency:'EUR'}).format(n);
export default function CostReconciliationPanel({expenses,batches,allocations,lots,lotCosts,season,parcels}:{expenses:CostExpense[];batches:CostBatch[];allocations:BatchCostAllocation[];lots:CostLot[];lotCosts:LotDirectCost[];season:string;parcels:Parcel[]}){
 const r=reconcileProductionCosts(expenses,batches,allocations,lots,lotCosts,season);
 return <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-5 space-y-4 text-white">
 <h4 className="text-xl font-black">Olivia Profitability Intelligence</h4>
 <p className="text-sm text-slate-400">Avstemming av bilag mot produksjonsbatch og pakkelot. Fordelinger flytter kostnad til et produktgrunnlag; de er ikke nye gårdsutgifter.</p>
 {r.issues.length>0?<p role="alert" className="text-sm text-amber-300">{r.issues.length} avvik i fordelingsgrunnlaget. {r.invalidLotCount} pakkelot med berørte fordelinger.</p>:<p className="text-sm text-slate-400">Ingen avvik funnet i de kontrollerte beløpene og bilagskoblingene. Dette bekrefter ikke at alle kostnader er registrert.</p>}
 <details className="rounded-xl border border-white/10 p-3"><summary className="font-bold cursor-pointer">Bilagsavstemming · alle sesonger ({r.vouchers.length} bilag)</summary>
 <div className="mt-3 space-y-2 max-h-96 overflow-auto">{r.vouchers.map(v=><div key={v.expense.id} className="border-t border-white/10 pt-2 text-sm"><p className="font-bold">{v.expense.description||v.expense.id}</p><p className="text-xs text-slate-400">{v.expense.date} · {v.expense.season||'Sesong ukjent'}</p><p>Bilag {fmt(v.original)} · Fordelt {fmt(v.allocated)} · Ufordelt {fmt(v.remaining)}</p></div>)}</div>
 {r.issues.map((v,i)=><p key={i} className="text-xs text-amber-300 mt-2">{v.kind} {v.id}: {v.reason}</p>)}
 <p className="text-xs text-slate-400 mt-3">{r.manual.count} fordelinger uten bilagskobling: batch {fmt(r.manual.batch)} · pakkelot {fmt(r.manual.lot)}. Disse vises separat, uten å legge dem til gårdsregnskapet.</p></details>
 <h5 className="font-bold">Parsellfordelt batchkost · {season}</h5>
 <p className="text-xs text-slate-400">Kun batcher med gyldig bilagskoblet kostnad, positiv råvarevekt og positivt registrert utbytte. Gårdskostnader, manuelle kostnader og emballasje utenfor batchen inngår ikke.</p>
 {!r.groups.length?<p className="text-sm text-slate-400">Ingen batcher for sesongen.</p>:<div className="grid gap-3 sm:grid-cols-2">{r.groups.map(g=><article key={g.key} className="rounded-xl border border-white/10 p-3 space-y-1">
 <p className="font-bold">{parcels.find(p=>p.id===g.parcelId)?.name||g.parcelId||'Ukjent parsell'} · {g.type==='Oil'?'Olje':g.type==='Table'?'Bordoliven':'Ukjent type'}</p>
 <p className="text-xs text-slate-400">{g.covered} av {g.batchCount} batcher med beregningsgrunnlag</p>
 <p className="text-sm">Bilagsfordelt kost: {g.covered?fmt(g.cost):'Ikke dokumentert'}</p>
 <p className="text-sm">Kost per kg råvare: {fmt(g.costPerKg)}</p>
 <p className="text-sm">Kost per {g.type==='Oil'?'liter':'kg'} produsert: {fmt(g.costPerOutput)}</p>
 </article>)}</div>}
 <p className="text-xs text-slate-500">Dette er vektet, delvis dokumentert produksjonskost, ikke full selvkost, dekningsbidrag eller resultat per parsell. Ikke summer batch- og lotkost som selvstendige utgifter; råvarekost kan allerede inngå i lotkost.</p>
 </section>
}
