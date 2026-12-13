import React,{useEffect,useRef,useState} from 'react';
import SeasonComparisonPanel from './SeasonComparisonPanel';
import {fetchDecisionCoverage} from '../services/decisionCoverageData';
import {decisions} from '../services/decisionCoverage';
import {madridDay} from '../services/soilLabMetrics';
import {harvestSeasonForDate} from '../services/harvestSeason';
const input='rounded-xl border border-white/10 bg-[#181818] px-3 py-2 text-sm text-white';
const stateLabels={recorded:'Registreringer finnes',missing:'Mangler kvalifiserte data',partial:'Ufullstendig historikk',unavailable:'Kilde ikke bekreftet'};
export default function DecisionCoveragePanel({parcels,onNavigate}:{parcels:{id:string;name:string}[]|null;onNavigate?:(tab:string)=>void}){
 const today=madridDay(),current=Number(today.slice(0,4)),currentSeason=harvestSeasonForDate(today);
 const [parcel,setParcel]=useState(''),[year,setYear]=useState(current),[season,setSeason]=useState(currentSeason),[open,setOpen]=useState(false);
 const [data,setData]=useState<Awaited<ReturnType<typeof fetchDecisionCoverage>>|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(false);
 const request=useRef(0);
 const selected=!!parcels?.some(p=>p.id===parcel);
 useEffect(()=>{request.current++;setData(null);setError('');setLoading(false);return()=>{request.current++}},[parcel,year,season,selected,open]);
 async function load(){
  if(!selected||!open)return;
  const id=++request.current;setLoading(true);setError('');setData(null);
  try{const d=await fetchDecisionCoverage(parcel,year,season);if(request.current===id)setData(d)}
  catch(e){if(request.current===id)setError(e instanceof Error?e.message:'Kunne ikke kontrollere datagrunnlaget.')}
  finally{if(request.current===id)setLoading(false)}
 }
 const result=data&&data.parcelId===parcel&&data.year===year&&data.season===season?decisions(data.cards):null;
 return <section className="glass rounded-[2rem] p-5 sm:p-6 border border-white/10 space-y-3">
 <button type="button" className="w-full text-left flex justify-between gap-3 text-white font-black text-xl" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>Olivia Intelligence · beslutningsgrunnlag <span>{open?'−':'+'}</span></button>
 <p className="text-sm text-slate-400">Kontroller hvilke registreringer som er tilgjengelige før du sammenligner jordhelse, avling, kvalitet eller økonomi. Ingen AI-kall eller automatiske behandlinger.</p>
 {open&&<div className="space-y-4">
 {!parcels?<p role="alert" className="text-amber-300 text-sm">Parsellgrunnlaget kunne ikke bekreftes.</p>:<div className="grid gap-3 sm:grid-cols-3">
 <label className="flex flex-col gap-1 text-xs text-slate-400">Parsell<select className={input} value={parcel} onChange={e=>setParcel(e.target.value)}><option value="">Velg parsell</option>{parcels.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 <label className="flex flex-col gap-1 text-xs text-slate-400">Felt og jord · kalenderår<select className={input} value={year} onChange={e=>setYear(Number(e.target.value))}>{Array.from({length:Math.max(1,current-2000+1)},(_,i)=>current-i).map(y=><option key={y}>{y}</option>)}</select></label>
 <label className="flex flex-col gap-1 text-xs text-slate-400">Produksjon og kost · sesong<select className={input} value={season} onChange={e=>setSeason(e.target.value)}>{Array.from({length:Math.max(1,Number(currentSeason.slice(0,4))-2000+1)},(_,i)=>Number(currentSeason.slice(0,4))-i).map(y=>{const s=y+'/'+String(y+1).slice(-2);return <option key={s}>{s}</option>})}</select></label>
 </div>}
 <p className="text-xs text-slate-400">Kalenderår og høstesesong er uavhengige valg. Registreringene er ikke bevis på sammenheng mellom tiltak og resultat.</p>
 <button type="button" disabled={!selected||loading} onClick={()=>void load()} className="rounded-xl bg-green-500 text-black font-bold px-4 py-3 disabled:opacity-40">{loading?'Kontrollerer kilder…':'Kontroller datagrunnlag'}</button>
 {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}
 {result&&data&&<div className="space-y-3">
 <p className="text-xs text-slate-400">Kontroll startet {new Date(data.checkedAt).toLocaleString('no-NO',{timeZone:'Europe/Madrid'})}. Datakildene leses separat, ikke i én transaksjon.</p>
 <p className="text-sm text-white">{result.recorded} områder med registreringer · {result.missing} mangler kvalifiserte data · {result.partial} ufullstendige · {result.unavailable} utilgjengelige.</p>
 <div className="grid gap-3 md:grid-cols-2">{result.ordered.map(c=><article key={c.id} className="rounded-xl border border-white/10 p-3 space-y-1">
 <h4 className="font-bold text-white">{c.label}</h4>
 <p className={'text-sm '+(c.state==='recorded'?'text-slate-200':'text-amber-300')}>{stateLabels[c.state]}</p>
 {c.source&&<p className="text-xs text-slate-400">{c.source.count} kvalifiserte av {c.source.total} registreringer i kontrollgrunnlaget. {c.source.detail||''}</p>}
 <p className="text-xs text-slate-300">{c.next}</p>
 {onNavigate&&<button type="button" onClick={()=>onNavigate(c.target)} className="text-xs text-green-300 underline">Åpne arbeidsflate</button>}
 </article>)}</div>
 </div>}
 <SeasonComparisonPanel parcelId={selected?parcel:''}/>
 <p className="text-xs text-slate-500">Dette er en dekningskontroll, ikke helsescore, agronomisk vurdering, full kostnadsavstemming eller rangering. Registrerte data er ikke nødvendigvis tilstrekkelige eller uavhengig verifisert. Manglende vanning eller avling kan være forventet; registrer bare faktisk utførte aktiviteter.</p>
 </div>}
 </section>
}
