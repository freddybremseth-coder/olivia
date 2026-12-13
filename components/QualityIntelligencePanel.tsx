import React,{useEffect,useState} from 'react';
import {qualityIntelligence} from '../services/qualityIntelligence';
import {fetchHarvestEvidence} from '../services/harvestEvidenceData';
import type {Parcel} from '../types';
const fmt=(n:number|null,unit='')=>n===null?'Ikke dokumentert':n.toLocaleString('no-NO',{maximumFractionDigits:4})+(unit?' '+unit:'');
export default function QualityIntelligencePanel({parcels,season}:{parcels:Parcel[];season:string}){
 const [data,setData]=useState<Awaited<ReturnType<typeof fetchHarvestEvidence>>|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[revision,setRevision]=useState(0);
 useEffect(()=>{let active=true;setData(null);setError('');setLoading(true);
 fetchHarvestEvidence().then(d=>{if(active)setData(d)}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Datagrunnlag utilgjengelig')}).finally(()=>{if(active)setLoading(false)});
 return()=>{active=false}},[revision]);
 const report=data?qualityIntelligence(data.harvests,data.batches,season,new Date(),data.complete):null;
 const parcelName=(id:string|null)=>parcels.find(p=>p.id===id)?.name||id||'Ukjent parsell';
 return <section className="glass rounded-[2rem] p-5 border border-white/10 space-y-4 text-white">
 <div className="flex flex-wrap justify-between gap-2"><h3 className="text-xl font-bold">Olivia Quality Intelligence · {season}</h3><button type="button" className="text-sm underline" disabled={loading} onClick={()=>setRevision(n=>n+1)}>Oppdater grunnlag</button></div>
 <p className="text-sm text-slate-400">Sammenstilling av registrert råvare, pressing og laboratorieverdier for entydig koblede oljebatcher. Verdiene registreres i den eksisterende produksjonsjournalen.</p>
 {loading?<p role="status">Henter kvalitetsgrunnlag…</p>:error?<p role="alert" className="text-amber-300">{error}</p>:data&&report?<div className="space-y-4">
 <p className="text-xs text-slate-400">{data.harvests.length} av {data.harvestTotal} høstinger · {data.batches.length} av {data.batchTotal} batcher hentet.</p>
 {!data.complete&&<p role="alert" className="text-amber-300 text-sm">Ufullstendig datagrunnlag. Entydige koblinger kan ikke bekreftes.</p>}
 {report.unlinked>0&&<p className="text-xs text-amber-300">{report.unlinked} mottatte råvareposter for egen produksjon mangler bekreftet entydig batchkobling (olje eller bordoliven).</p>}
 {!report.rows.length?<p className="text-sm text-slate-400">Ingen sporbare oljebatcher med tilstrekkelig råvaregrunnlag i valgt sesong. Kvalitetsutvikling kan ikke vurderes.</p>:report.rows.map(x=><article key={x.batch.id} className="rounded-xl border border-white/10 p-4 space-y-3">
 <h4 className="font-bold">{parcelName(x.harvest.parcel_id)} · {x.harvest.variety||'Ukjent sort'}</h4>
 <p className="text-xs text-slate-400">Høstedato {x.harvest.date} · Batch {x.batch.id} · {x.batch.status}</p>
 <div className="grid gap-2 sm:grid-cols-2 text-sm"><div className="space-y-1"><h5 className="font-bold">Råvare og prosess</h5><p>Modningsindeks: {fmt(x.maturity)}</p><p>Frukttilstand: {x.fruit||'Ikke dokumentert'}</p><p>Pressedato: {x.pressed||'Ikke dokumentert'}</p><p>Tid til pressing: {fmt(x.hours,'timer')}</p><p>Prosesstemperatur: {fmt(x.temperature,'°C')}</p><p>Malaksering: {fmt(x.malaxation,'min')}</p><p>Ekstraksjon: {x.extraction||'Ikke dokumentert'}</p><p>Volumutbytte: {fmt(x.litersPer100Kg,'L/100 kg')}</p></div>
 <div className="space-y-1"><h5 className="font-bold">Registrerte analyseverdier</h5><p>Syre: {fmt(x.acidity,'%')}</p><p>Peroksid: {fmt(x.peroxide,'mEq O₂/kg')}</p><p>K232: {fmt(x.k232)} · K270: {fmt(x.k270)}</p><p>ΔK: {fmt(x.deltaK)}</p><p>Fenoler: {fmt(x.phenols,'mg/kg')}</p><p>Metode: {x.method||'Ikke dokumentert'}</p><p>Analyttgruppe: {x.analyte||'Ikke dokumentert'}</p></div></div>
 <p className="text-xs text-slate-400">Laboratorium: {x.lab||'Ukjent'} · Prøve: {x.sample||'Ukjent'} · Rapport: {x.report||'Ukjent'} · Analysedato: {x.analyzed||'Ukjent'}</p>
 <p className="text-xs text-slate-400">Panelreferanse: {x.panel||'Ikke dokumentert'} · Lagring: {x.storage||'Ikke dokumentert'}</p>
 <p className="text-xs text-amber-200">{x.reportContext?'Rapportreferanse og datoer registrert; originalrapport ikke kontrollert.':'Ufullstendig rapportgrunnlag. Tallene er kun registrerte verdier.'}</p>
 </article>)}
 <h4 className="font-bold">Fenolhistorikk · samme oppgitte analysegrunnlag</h4>
 <p className="text-xs text-slate-400">{report.excluded} koblede oljebatcher uten komplett eller entydig grunnlag for denne sammenstillingen.</p>
 {!report.groups.length?<p className="text-sm text-slate-400">Ingen kvalifiserte fenolserier.</p>:report.groups.map(g=><article key={g.key} className="rounded-xl border border-white/10 p-3 space-y-2"><p className="text-sm font-bold">{g.points[0].lab} · {g.points[0].method}</p><p className="text-xs text-slate-400">{g.points[0].analyte} · {g.points.length} prøveposter</p>{g.points.map(x=><div key={x.batch.id} className="border-t border-white/10 pt-2 text-sm"><div className="flex justify-between gap-2"><span>{x.harvest.date} · {parcelName(x.harvest.parcel_id)} · {x.harvest.variety}</span><strong>{fmt(x.phenols,'mg/kg')}</strong></div><p className="text-xs text-slate-400">Modning {fmt(x.maturity)} · pressing {fmt(x.hours,'t')} · temperatur {fmt(x.temperature,'°C')} · utbytte {fmt(x.litersPer100Kg,'L/100 kg')}</p></div>)}</article>)}
 </div>:null}
 <p className="text-xs text-slate-500">Visningen dokumenterer registrerte sammenhenger, ikke årsak eller statistisk effekt. Ingen automatisk rangering, ekstra jomfru-klassifisering, helsepåstand eller salgsfrigivelse. Like metodenavn garanterer ikke sammenlignbare prøver; originalrapporter og prøveforhold må kontrolleres.</p>
 </section>
}
