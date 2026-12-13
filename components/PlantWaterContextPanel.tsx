import React,{useEffect,useState} from 'react';
import {fetchPlantWaterContext} from '../services/plantHealthObservations';
import {buildWaterContext} from '../services/plantWaterContext';

const fmt=(n:number)=>n.toLocaleString('no-NO',{maximumFractionDigits:2});
const at=(s:string)=>new Date(s).toLocaleString('no-NO',{timeZone:'Europe/Madrid'});
const rainSource:Record<string,string>={manual_gauge:'Manuell regnmåler',weather_station:'Værstasjon',sensor:'Sensor'};
function Coverage({data}:{data:{rows:unknown[];total:number;truncated:boolean}|null}){
 if(!data)return <p role="alert" className="text-sm text-amber-300">Datakilden kunne ikke bekreftes.</p>;
 return <p className="text-xs text-slate-400">{data.rows.length} av {data.total} registreringer hentet.{data.truncated?' Avgrenset til de siste 500; historikken er ufullstendig.':''}</p>
}
export default function PlantWaterContextPanel({parcelId,year,checked,revision}:{parcelId:string;year:number;checked:string;revision:number}){
 const key=parcelId+':'+year+':'+checked+':'+revision;
 const [data,setData]=useState<{key:string;result:Awaited<ReturnType<typeof fetchPlantWaterContext>>}|null>(null);
 const [error,setError]=useState(''),[loading,setLoading]=useState(true);
 const [expanded,setExpanded]=useState(false);
 useEffect(()=>{
  let active=true;setData(null);setError('');setLoading(true);
  if(!expanded){setLoading(false);return}
  fetchPlantWaterContext(parcelId,year).then(result=>{if(active)setData({key,result})}).catch(()=>{if(active)setError('Vannhistorikken kunne ikke hentes.')}).finally(()=>{if(active)setLoading(false)});
  return()=>{active=false};
 },[key,expanded]);
 const result=data?.key===key?data.result:null;
 const context=result?buildWaterContext({rain:result.rain?.rows??[],soil:result.soil?.rows??[],irrigation:result.irrigation?.rows??[]},parcelId,year,new Date(checked)):null;
 return <section className="border border-white/10 rounded-xl p-3 space-y-3">
 <button type="button" className="w-full text-left flex justify-between gap-2 font-bold" aria-expanded={expanded} onClick={()=>setExpanded(x=>!x)}>Nedbør, jordfuktighet og vanning <span>{expanded?'−':'+'}</span></button>
 <p className="text-xs text-slate-400">Registrert vannhistorikk for samme parsell og kalenderår. Ingen beregnet vannbalanse eller automatisk vanningsordre.</p>
 {expanded&&(loading?<p role="status">Henter vannhistorikk…</p>:error?<p role="alert" className="text-amber-300">{error}</p>:result&&context?<div className="space-y-4">
 <article className="space-y-2 border-t border-white/10 pt-2"><h5 className="font-bold text-sm">Nedbør · registrerte målinger</h5><Coverage data={result.rain}/>
 {result.rain&&(context.rainDays.length===0?<p className="text-sm text-slate-400">Ingen kvalifiserte lokale regnmålinger. Nedbør er ukjent.</p>:<div className="max-h-64 overflow-auto space-y-2">{context.rainDays.map(d=><div key={d.date} className="border-b border-white/10 pb-2"><p className="text-sm">{d.date}</p>{d.records.map(r=><p key={r.id} className="text-xs text-slate-300">{fmt(r.mm)} mm · {rainSource[r.source]}</p>)}{d.records.length>1&&<p className="text-xs text-amber-300">Flere registreringer samme dato – ikke summert.</p>}</div>)}</div>)}
 {!!context.excludedRain&&<p className="text-xs text-slate-400">{context.excludedRain} registreringer uten kvalifisert målegrunnlag utelatt.</p>}</article>
 <article className="space-y-2 border-t border-white/10 pt-2"><h5 className="font-bold text-sm">Jordfuktighet · per sensor og dybde</h5><Coverage data={result.soil}/>
 {result.soil&&(context.soilSeries.length===0?<p className="text-sm text-slate-400">Ingen kvalifiserte jordfuktighetsmålinger. Jordfuktigheten er ukjent.</p>:<div className="max-h-72 overflow-auto space-y-3">{context.soilSeries.map(g=><div key={g.key} className="border-b border-white/10 pb-2"><p className="font-bold text-xs">{g.rows[0].sensor_id} · {g.rows[0].depth_cm} cm{g.rows[0].zone_id?' · sone '+g.rows[0].zone_id:''}{g.rows[0].tree_group_id?' · tregruppe '+g.rows[0].tree_group_id:''}</p>{g.rows.map(r=><div key={r.id} className="flex flex-wrap justify-between gap-1 text-xs"><span>{at(r.measured_at)} · {r.source}</span><strong>{fmt(r.value)} %</strong></div>)}</div>)}</div>)}
 {!!context.excludedSoil&&<p className="text-xs text-slate-400">{context.excludedSoil} målinger utelatt grunnet kilde, kvalitet, enhet, dybde eller tidspunkt.</p>}<p className="text-xs text-slate-500">Krever dokumentert kilde, dybde, prosentverdi og kvalitetsscore minst 0,5. Historiske målinger er ikke dagens jordstatus.</p></article>
 <article className="space-y-2 border-t border-white/10 pt-2"><h5 className="font-bold text-sm">Vanningslogg</h5><Coverage data={result.irrigation}/>
 {result.irrigation&&(context.irrigation.length===0?<p className="text-sm text-slate-400">Ingen registrerte vanningshendelser. Faktisk vannforbruk er ukjent.</p>:<><p className="text-xs text-slate-400">{context.metered.length} avsluttede hendelser med målt mengde · {context.estimated.length} med kun estimert mengde.</p><div className="max-h-64 overflow-auto space-y-2">{context.irrigation.map(r=><div key={r.id} className="border-b border-white/10 pb-2 text-sm"><p>{at(r.started_at)}</p><p className="text-xs text-slate-300">{context.metered.includes(r)?fmt(r.measured_liters/1000)+' m³ · målt':context.estimated.includes(r)?fmt(r.estimated_liters/1000)+' m³ · estimert':context.completed.includes(r)?'Vannmengde ukjent':'Avslutning ikke bekreftet'}</p></div>)}</div></>)}
 <p className="text-xs text-slate-500">Ingen summering av ufullstendige eller potensielt overlappende hendelser. Målt og estimert vannmengde holdes atskilt.</p></article>
 </div>:null)}
 </section>
}
