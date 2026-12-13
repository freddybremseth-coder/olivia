import React,{useEffect,useRef,useState} from 'react';
import ReviewedExperiencePanel from './ReviewedExperiencePanel';
import {fetchSeasonComparison} from '../services/seasonComparisonData';
import {madridDay} from '../services/soilLabMetrics';
import {harvestSeasonForDate} from '../services/harvestSeason';
const input='rounded-xl border border-white/10 bg-[#181818] px-3 py-2 text-sm text-white';
const fmt=(n:number)=>n.toLocaleString('no-NO',{maximumFractionDigits:4});
type Report=Awaited<ReturnType<typeof fetchSeasonComparison>>;
type Comparisons=Report['soil'];
function MeasurementComparison({title,rows,yearA,yearB}:{title:string;rows:Comparisons;yearA:number;yearB:number}){
 return <section className="space-y-2"><h4 className="font-bold text-white">{title}</h4>
 {rows===null?<p role="alert" className="text-sm text-amber-300">En eller begge historikkildene er utilgjengelige eller ufullstendige. Ingen sammenligning beregnet.</p>:rows.length===0?<p className="text-sm text-slate-400">Ingen kvalifiserte målinger for valgte perioder.</p>:rows.map(g=><article key={g.key} className="rounded-xl border border-white/10 p-3 space-y-2">
 <h5 className="text-sm font-bold text-white">{g.label}</h5>
 <div className="grid gap-3 sm:grid-cols-2">{([{year:yearA,points:g.before},{year:yearB,points:g.after}]).map(side=><div key={side.year} className="text-sm text-slate-300 space-y-1"><strong>{side.year}</strong>{!side.points.length?<p>Ingen kvalifisert måling</p>:side.points.map(p=><p key={p.id}>{p.date} · {p.qualifier==='below'?'<':p.qualifier==='above'?'>':''}{fmt(p.value)} {g.unit}{p.ref?' · '+p.ref:''}</p>)}</div>)}</div>
 <p className="text-xs text-slate-400">{g.delta===null?'Ingen entydig differanse: manglende, gjentatte eller grenseverdier.':'Differanse mellom de to registrerte verdiene: '+(g.delta>0?'+':'')+fmt(g.delta)+' '+(g.unit==='%'?'prosentpoeng':g.unit)}</p>
 </article>)}</section>
}
export default function SeasonComparisonPanel({parcelId}:{parcelId:string}){
 const today=madridDay(),year=Number(today.slice(0,4)),season=harvestSeasonForDate(today);
 const seasonOf=(y:number)=>y+'/'+String(y+1).slice(-2);
 const startYear=Number(season.slice(0,4));
 const [open,setOpen]=useState(false),[yearA,setYearA]=useState(year-1),[yearB,setYearB]=useState(year),[seasonA,setSeasonA]=useState(seasonOf(startYear-1)),[seasonB,setSeasonB]=useState(season);
 const [data,setData]=useState<Report|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const request=useRef(0);
 useEffect(()=>{request.current++;setData(null);setError('');setLoading(false);return()=>{request.current++}},[parcelId,yearA,yearB,seasonA,seasonB,open]);
 const ready=!!parcelId&&yearA<yearB&&seasonA<seasonB;
 async function load(){
  if(!ready||!open||loading)return;
  const id=++request.current;setData(null);setLoading(true);setError('');
  try{const r=await fetchSeasonComparison(parcelId,yearA,yearB,seasonA,seasonB);if(request.current===id)setData(r)}
  catch(e){if(request.current===id)setError(e instanceof Error?e.message:'Sammenligningen kunne ikke hentes.')}
  finally{if(request.current===id)setLoading(false)}
 }
 const result=data&&data.parcel===parcelId&&data.yearA===yearA&&data.yearB===yearB&&data.seasonA===seasonA&&data.seasonB===seasonB?data:null;
 const years=Array.from({length:Math.max(1,year-1999)},(_,i)=>year-i);
 const seasons=Array.from({length:Math.max(1,startYear-1999)},(_,i)=>seasonOf(startYear-i));
 return <section className="rounded-xl border border-white/10 p-4 space-y-3">
 <button type="button" className="w-full text-left flex justify-between gap-2 font-bold text-white" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>Olivia Learning · sammenlign perioder <span>{open?'−':'+'}</span></button>
 {open&&<div className="space-y-4">
 <p className="text-xs text-slate-400">Velg to kalenderår for jord og felt, og to høstesesonger for avling. Felt- og laboratorieverdier matches på kontrollsted, metode, prøvestørrelse/dybde og kalendermåned. Samme måned er ikke garanti for like forhold.</p>
 <div className="grid gap-2 sm:grid-cols-2">
 <label className="flex flex-col gap-1 text-xs text-slate-400">Tidligere kalenderår<select className={input} value={yearA} onChange={e=>setYearA(Number(e.target.value))}>{years.map(y=><option key={y}>{y}</option>)}</select></label>
 <label className="flex flex-col gap-1 text-xs text-slate-400">Senere kalenderår<select className={input} value={yearB} onChange={e=>setYearB(Number(e.target.value))}>{years.map(y=><option key={y}>{y}</option>)}</select></label>
 <label className="flex flex-col gap-1 text-xs text-slate-400">Tidligere høstesesong<select className={input} value={seasonA} onChange={e=>setSeasonA(e.target.value)}>{seasons.map(s=><option key={s}>{s}</option>)}</select></label>
 <label className="flex flex-col gap-1 text-xs text-slate-400">Senere høstesesong<select className={input} value={seasonB} onChange={e=>setSeasonB(e.target.value)}>{seasons.map(s=><option key={s}>{s}</option>)}</select></label>
 </div>
 {!ready&&<p className="text-xs text-amber-300">Velg parsell ovenfor og perioder i kronologisk rekkefølge.</p>}
 <button type="button" disabled={!ready||loading} onClick={()=>void load()} className="rounded-xl bg-green-500 text-black font-bold px-4 py-3 disabled:opacity-40">{loading?'Henter historikk…':'Sammenlign perioder'}</button>
 {error&&<p role="alert" className="text-amber-300 text-sm">{error}</p>}
 {result&&<div className="space-y-4">
 <p className="text-xs text-slate-400">Kontroll startet {new Date(result.checkedAt).toLocaleString('no-NO',{timeZone:'Europe/Madrid'})}. Kildene er hentet separat.</p>
 {(yearB===result.current||seasonB===result.currentSeason)&&<p className="text-xs text-amber-300">Pågående kalenderår eller høstesesong er ikke avsluttet. Avlingsmengdene kan ikke tolkes som en sammenligning av fullførte sesonger.</p>}
 <MeasurementComparison title="Vegetasjonsdekke og erosjon" rows={result.regen} yearA={yearA} yearB={yearB}/>
 <MeasurementComparison title="Laboratorieresultater" rows={result.soil} yearA={yearA} yearB={yearB}/>
 <ReviewedExperiencePanel key={JSON.stringify([parcelId,yearA,yearB,seasonA,seasonB,result.checkedAt])} parcel={parcelId} regen={result.regen} soil={result.soil}/>
 <section className="space-y-2"><h4 className="font-bold text-white">Registrert avling per sort</h4>
 {result.harvest===null?<p role="alert" className="text-sm text-amber-300">Høstings- eller batchgrunnlaget er utilgjengelig eller ufullstendig.</p>:result.harvest.length===0?<p className="text-sm text-slate-400">Ingen høsteregistreringer for valgte sesonger.</p>:result.harvest.map(g=><article key={JSON.stringify(g.variety)} className="rounded-xl border border-white/10 p-3 space-y-2"><h5 className="font-bold text-white text-sm">{g.variety||'Ukjent sort'}</h5><div className="grid gap-3 sm:grid-cols-2">{[{season:seasonA,group:g.before},{season:seasonB,group:g.after}].map(s=><div key={s.season} className="text-sm text-slate-300"><strong>{s.season}</strong>{s.group?<><p>Mottatt nettovekt: {s.group.weighedCount?fmt(s.group.weighed)+' kg':'Ikke dokumentert'}</p><p>Eldre registrert vekt: {s.group.legacyCount?fmt(s.group.legacy)+' kg':'Ikke registrert'}</p><p>Høstet, ikke mottatt: {s.group.pendingCount?fmt(s.group.pending)+' kg':'Ikke dokumentert'}</p><p>Uavklarte registreringer: {s.group.unknown}</p></>:<p>Ingen registreringer</p>}</div>)}</div></article>)}
 <p className="text-xs text-slate-400">Ingen automatisk differanse mellom avlingssummer: registreringsgrad, mottaksstatus og sesong kan variere.</p></section>
 </div>}
 <p className="text-xs text-slate-500">Kun historisk sammenstilling. Ingen automatisk læring av årsak, anbefaling om vanning, gjødsling eller investeringer. Målinger kan fortsatt påvirkes av vær, prøvetaking og andre tiltak.</p>
 </div>}
 </section>
}
