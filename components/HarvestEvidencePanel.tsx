import React,{useEffect,useState} from 'react';
import {harvestEvidence} from '../services/harvestEvidence';
import {fetchHarvestEvidence} from '../services/harvestEvidenceData';
import type {Parcel} from '../types';
const fmt=(n:number)=>n.toLocaleString('no-NO',{maximumFractionDigits:2});
export default function HarvestEvidencePanel({parcels,season}:{parcels:Parcel[];season:string}){
 const [data,setData]=useState<Awaited<ReturnType<typeof fetchHarvestEvidence>>|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[revision,setRevision]=useState(0);
 useEffect(()=>{let active=true;setData(null);setError('');setLoading(true);
 fetchHarvestEvidence().then(d=>{if(active)setData(d)}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Datagrunnlag utilgjengelig')}).finally(()=>{if(active)setLoading(false)});
 return()=>{active=false}},[revision]);
 const report=data?harvestEvidence(data.harvests,data.batches,season,new Date(),data.complete):null;
 const parcelName=(id:string|null)=>parcels.find(p=>p.id===id)?.name||id||'Ukjent parsell';
 return <section className="glass rounded-[2rem] p-5 border border-white/10 space-y-4 text-white">
 <div className="flex flex-wrap justify-between gap-2"><h3 className="text-xl font-bold">Olivia Harvest Intelligence · {season}</h3><button type="button" className="text-sm underline" disabled={loading} onClick={()=>setRevision(n=>n+1)}>Oppdater grunnlag</button></div>
 <p className="text-sm text-slate-400">Dokumentert avlingshistorikk fra høsteregistreringer og produksjonsbatcher. Høstet råvare, historisk vekt og mottatt nettovekt holdes adskilt. Sesongen følger eksisterende august–juli-inndeling.</p>
 {loading?<p role="status">Henter originalregistreringer…</p>:error?<p role="alert" className="text-amber-300">{error}</p>:data&&report?<div className="space-y-4">
 <p className="text-xs text-slate-400">Hentet {data.harvests.length} av {data.harvestTotal} høsteregistreringer og {data.batches.length} av {data.batchTotal} batcher. {report.selectedCount} høsteregistreringer gjelder valgt sesong etter dato eller sesongfelt.</p>
 {!data.complete&&<p role="alert" className="text-amber-300 text-sm">Ufullstendig datagrunnlag. Mengdene nedenfor gjelder kun hentede registreringer. Batchkoblinger og utbytte er ikke bekreftet.</p>}
 {report.invalid>0&&<p className="text-amber-300 text-xs">{report.invalid} registreringer har ugyldig dato eller motstridende sesong.</p>}
 <h4 className="font-bold">Avling per parsell og sort</h4>
 {!report.groups.length?<p className="text-sm text-slate-400">Ingen registreringer for sesongen. Avlingsmengde er ukjent.</p>:report.groups.map((g,i)=><article key={JSON.stringify([g.parcelId,g.variety])} className="rounded-xl border border-white/10 p-3 space-y-1">
 <h5 className="font-bold text-sm">{parcelName(g.parcelId)} · {g.variety||'Sort ikke registrert'}</h5>
 <p className="text-sm">Mottatt med konsistent nettovekt: {g.weighedCount?fmt(g.weighed)+' kg':'Ikke dokumentert'} ({g.weighedCount} registreringer)</p>
 <p className="text-sm text-slate-300">Høstet, ikke mottatt: {g.pendingCount?fmt(g.pending)+' kg':'Ikke dokumentert'}</p>
 <p className="text-sm text-slate-300">Eldre registrert vekt: {g.legacyCount?fmt(g.legacy)+' kg':'Ikke registrert'} ({g.legacyCount} registreringer)</p>
 {g.unknown>0&&<p className="text-xs text-amber-300">{g.unknown} registreringer uten konsistent eller fullstendig målegrunnlag.</p>}
 </article>)}
 <h4 className="font-bold">Sporbart produksjonsutbytte</h4>
 {report.unlinked>0&&<p className="text-xs text-amber-300">{report.unlinked} mottatte råvareposter for egen produksjon mangler bekreftet entydig batchkobling.</p>}
 {report.linkedWithoutYield>0&&<p className="text-xs text-slate-400">{report.linkedWithoutYield} koblede oljebatcher uten registrert literutbytte.</p>}
 {report.linked.length===0?<p className="text-sm text-slate-400">Ingen bekreftede høsting–batch-koblinger med tilstrekkelig råvaregrunnlag.</p>:report.linked.map(({harvest:h,batch:b,litersPer100Kg})=><article key={h.id} className="rounded-xl border border-white/10 p-3 space-y-1 text-sm">
 <strong>{parcelName(h.parcel_id)} · {h.variety||'Ukjent sort'}</strong>
 <p className="text-xs text-slate-400">{h.date} · Batch {b.id} · {b.status}</p>
 <p>Registrert råvare: {fmt(b.weight!)} kg</p>
 {b.yield_type==='Oil'?<p>Registrert olje: {litersPer100Kg===null?'Ikke dokumentert':fmt(b.oil_yield_liters!)+' L · '+fmt(litersPer100Kg)+' L per 100 kg oliven'}</p>:<p>Registrert bordolivenutbytte: {typeof b.table_olive_yield_kg==='number'&&Number.isFinite(b.table_olive_yield_kg)&&b.table_olive_yield_kg>=0?fmt(b.table_olive_yield_kg)+' kg':'Ikke dokumentert'}</p>}
 <p className="text-xs text-slate-500">{h.weigh_ticket_number||h.weigh_ticket_path?'Veieseddelreferanse registrert (innhold ikke kontrollert)':'Ingen veieseddelreferanse registrert'}</p>
 </article>)}
 </div>:null}
 <p className="text-xs text-slate-500">Registrerte verdier er ikke uavhengig reviderte veiesedler eller endelig salgbart volum. Oljeutbytte oppgis i liter per 100 kg, ikke masseprosent. Ingen kobling antas ut fra lik dato eller sort. Historisk vekt summeres ikke sammen med mottatt nettovekt.</p>
 </section>
}
