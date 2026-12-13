import React,{useEffect,useState} from 'react';
import {fetchPlantHealthSeries} from '../services/plantHealthObservations';
import {plantSeries} from '../services/plantHealthSeries';
import PlantActionContextPanel from './PlantActionContextPanel';
import PlantWaterContextPanel from './PlantWaterContextPanel';
import type {Parcel} from '../types';
const fmt=(n:number)=>n.toLocaleString('no-NO',{maximumFractionDigits:2});
const cert={unverified:'Ikke verifisert',visual:'Visuelt vurdert',confirmed:'Faglig bekreftet'};
export default function PlantHealthTrendPanel({parcels,revision}:{parcels:Parcel[];revision:number}){
 const current=Number(new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Europe/Madrid'}).format(new Date()));
 const [parcel,setParcel]=useState(''),[year,setYear]=useState(current),[refresh,setRefresh]=useState(0);
 const [data,setData]=useState<{key:string;result:Awaited<ReturnType<typeof fetchPlantHealthSeries>>;checked:string}|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(false);
 const key=parcel+':'+year+':'+revision+':'+refresh;
 useEffect(()=>{setData(null);setError('');setLoading(false);if(!parcel)return;
  let active=true;setLoading(true);
  fetchPlantHealthSeries(parcel,year).then(result=>{if(active)setData({key,result,checked:new Date().toISOString()})}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Historikk utilgjengelig')}).finally(()=>{if(active)setLoading(false)});
  return()=>{active=false};
 },[parcel,year,revision,refresh]);
 const result=data?.key===key?data.result:null;
 const series=result?plantSeries(result.rows,new Date(data!.checked)):null;
 return <section className="rounded-2xl border border-white/10 p-4 space-y-3">
 <h3 className="font-bold">Utvikling over tid · per parsell</h3>
 <p className="text-sm text-slate-400">Fangst per felledøgn for hver enkelt felle, og prosent med mistenkte symptomer per frukt- eller bladprøve. Velg år for å sammenligne registrerte sesonger.</p>
 <div className="grid gap-2 sm:grid-cols-2"><label className="text-sm">Parsell<select className="block w-full rounded-xl bg-black/30 border border-white/10 p-3" value={parcel} onChange={e=>setParcel(e.target.value)}><option value="">Velg parsell</option>{parcels.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className="text-sm">Kalenderår<select className="block w-full rounded-xl bg-black/30 border border-white/10 p-3" value={year} onChange={e=>setYear(Number(e.target.value))}>{Array.from({length:Math.max(1,current-2000+1)},(_,i)=>current-i).map(y=><option key={y}>{y}</option>)}</select></label></div>
 <button type="button" className="text-sm underline" disabled={!parcel||loading} onClick={()=>setRefresh(n=>n+1)}>Oppdater historikk</button>
 {!parcel?<p className="text-sm text-slate-400">Velg parsell for å se målingene.</p>:loading?<p role="status">Henter historikk…</p>:error?<p role="alert" className="text-amber-300">{error}</p>:result&&series?<div className="space-y-3">
 <p className="text-xs text-slate-400">Viser {result.rows.length} av {result.total} registreringer · {series.excluded} uten gyldig strukturert måling.</p>
 {result.truncated&&<p role="status" className="text-amber-300 text-sm">Historikken er avgrenset til de siste 500 registreringene for valgt parsell og år.</p>}
 {series.groups.length===0?<p className="text-sm text-slate-400">Ingen strukturerte målinger tilgjengelig. Dette er ikke dokumentasjon på lav risiko.</p>:series.groups.map(g=>{
 const fly=g.points[0].kind==='fly',max=fly?Math.max(1,...g.points.map(p=>p.value)):100;
 return <article key={g.key} className="space-y-2 border border-white/10 rounded-xl p-3"><h4 className="font-bold text-sm">{fly?'Felle '+g.points[0].trapId:g.key==='fruit'?'Fruktprøver':'Bladprøver · repilo'}</h4>
 {g.points.map(p=><div key={p.id} className="border-t border-white/10 pt-2"><div className="flex flex-wrap justify-between gap-2 text-sm"><span>{new Date(p.at).toLocaleString('no-NO',{timeZone:'Europe/Madrid'})}</span><strong>{fmt(p.value)} {fly?'per felledøgn':'%'}</strong></div><div className="h-2 bg-white/10 rounded-full" aria-hidden="true"><div className="h-2 bg-green-400 rounded-full" style={{width:(100*p.value/max)+'%'}}/></div><p className="text-xs text-slate-400">{fmt(p.count)} / {fmt(p.denominator)} {fly?'døgn':'undersøkte'} · {cert[p.certainty]}</p></div>)}
 </article>
 })}
 <PlantActionContextPanel parcelId={parcel} year={year} rows={result.rows} truncated={result.truncated} checked={data!.checked} revision={revision}/>
 <PlantWaterContextPanel parcelId={parcel} year={year} checked={data!.checked} revision={revision}/>
 </div>:null}
 <p className="text-xs text-slate-500">Ingen interpolasjon mellom målinger. Eldre tekstbaserte registreringer vises i journalen, men inngår ikke i beregnede serier. Prøvestørrelse, prøvemetode, fruktstadium og identifikasjon påvirker sammenlignbarhet. Ingen automatisk diagnose eller behandling.</p>
 </section>
}
