import React,{useEffect,useRef,useState} from 'react';
import {analytes,validSoil,soilSeries,madridDay,type SoilResult,type Analyte} from '../services/soilLabMetrics';
import {saveSoil,fetchSoil} from '../services/soilLabObservations';
const cls='w-full rounded-xl border border-white/10 bg-[#181818] p-3 text-white';
const fmt=(n:number)=>n.toLocaleString('no-NO',{maximumFractionDigits:12});
export default function SoilLabPanel({parcelId,year}:{parcelId:string;year:number}){
 const [kind,setKind]=useState<Analyte>('ph'),[revision,setRevision]=useState(0),[saving,setSaving]=useState(false),[retry,setRetry]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [data,setData]=useState<{key:string;result:Awaited<ReturnType<typeof fetchSoil>>}|null>(null),[loading,setLoading]=useState(false),[historyError,setHistoryError]=useState('');
 const pending=useRef<SoilResult|null>(null),lock=useRef(false),formRef=useRef<HTMLFormElement>(null);
 const key=parcelId+':'+year+':'+revision;
 useEffect(()=>{let active=true;setData(null);setHistoryError('');setLoading(false);if(!parcelId)return;
 setLoading(true);fetchSoil(parcelId,year).then(result=>{if(active)setData({key,result})}).catch(e=>{if(active)setHistoryError(e instanceof Error?e.message:'Historikk utilgjengelig')}).finally(()=>{if(active)setLoading(false)});
 return()=>{active=false}},[key]);
 const result=data?.key===key?data.result:null;
 const series=result?soilSeries(result.rows,parcelId):null;
 async function persist(){
 if(lock.current||!pending.current)return;
 lock.current=true;setSaving(true);setError('');setMessage('');
 try{await saveSoil(pending.current);pending.current=null;setRetry(false);setRevision(n=>n+1);setMessage('Resultatet er lagret. Velg prøvetakingens kalenderår for å se det.');const input=formRef.current?.elements.namedItem('value') as HTMLInputElement|null;if(input)input.value='';}
 catch(e){setRetry(true);setError(e instanceof Error?e.message:'Lagring kunne ikke bekreftes.')}
 finally{lock.current=false;setSaving(false)}
 }
 async function save(e:React.FormEvent<HTMLFormElement>){
 e.preventDefault();if(lock.current||pending.current)return;
 const f=new FormData(e.currentTarget),v=(k:string)=>String(f.get(k)||'').trim();
 if(!v('from')||!v('to')||!v('value')){setError('Oppgi begge dybder og rapportert verdi.');return}
 const o:SoilResult={id:crypto.randomUUID(),parcel_id:parcelId,site:v('site'),sample_ref:v('reference'),lab:v('lab'),sampled_on:v('sampled'),reported_on:v('reported'),depth_from_cm:Number(v('from')),depth_to_cm:Number(v('to')),analyte:kind,method:v('method'),unit:v('unit'),qualifier:v('qualifier') as SoilResult['qualifier'],value:Number(v('value')),notes:v('notes')||null};
 if(!validSoil(o)){setError('Kontroller prøve, datoer, dybde, analysemetode, enhet og verdi.');return}
 pending.current=o;await persist();
 }
 const field=(name:string,label:string,type='text',extra:React.InputHTMLAttributes<HTMLInputElement>={})=><label className="block text-sm">{label}<input className={cls} name={name} type={type} required {...extra}/></label>;
 return <section className="rounded-2xl border border-white/10 p-4 space-y-3">
 <h3 className="font-bold">Olivia Soil Intelligence · laboratorieresultater</h3>
 <p className="text-sm text-slate-400">Registrer verdier fra en faktisk laboratorierapport, én analytt om gangen. Bruk samme prøvereferanse og kontrollsted for flere resultater fra samme prøve. Kopier analysemetode og enhet nøyaktig; ikke konverter eller estimer ukjente verdier.</p>
 {error&&<p role="alert" className="text-red-300">{error}</p>}{message&&<p role="status" className="text-green-300">{message}</p>}
 <form ref={formRef} onSubmit={save}><fieldset disabled={!parcelId||saving||retry} className="space-y-3">
 {field('site','Kontrollsted / prøverute','text',{maxLength:100})}
 {field('reference','Laboratoriets prøve-/rapportreferanse','text',{maxLength:150})}
 {field('lab','Laboratorium','text',{maxLength:150})}
 <div className="grid gap-2 sm:grid-cols-2">{field('sampled','Prøvetakingsdato','date',{max:madridDay()})}{field('reported','Rapportdato','date',{max:madridDay()})}</div>
 <div className="grid grid-cols-2 gap-2">{field('from','Dybde fra (cm)','number',{min:0,max:1000,step:'any'})}{field('to','Dybde til (cm)','number',{min:0,max:1000,step:'any'})}</div>
 <label className="block text-sm">Analytt<select className={cls} value={kind} onChange={e=>setKind(e.target.value as Analyte)}>{Object.entries(analytes).map(([k,a])=><option key={k} value={k}>{a.label}</option>)}</select></label>
 {field('method','Analysemetode / ekstraksjon / rapportert grunnlag','text',{maxLength:200,placeholder:'Som angitt i rapporten'})}
 <label className="block text-sm">Enhet<select key={kind} className={cls} name="unit">{analytes[kind].units.map(u=><option key={u}>{u}</option>)}</select></label>
 <label className="block text-sm">Verditype<select name="qualifier" className={cls}><option value="exact">Rapportert tallverdi</option><option value="below">Under rapportert grense</option><option value="above">Over rapportert grense</option></select></label>
 {field('value','Rapportert verdi eller grense','number',{min:0,max:1000000000,step:'any'})}
 <p className="text-xs text-slate-400">Ikke registrer en verdi dersom den mangler. Ved under/over målegrensen lagres grenseverdien med markering, ikke som faktisk målt tall.</p>
 <label className="block text-sm">Notater om rapport, prøvemetode og enhetsgrunnlag<textarea className={cls} name="notes" maxLength={4000}/></label>
 <button type="submit" className="w-full rounded-xl bg-green-500 text-black font-bold p-3 disabled:opacity-40">{saving?'Lagrer…':'Lagre laboratorieresultat'}</button>
 </fieldset></form>
 {retry&&<div className="space-y-2"><p className="text-sm text-amber-300">Uavklart registrering for parsell {pending.current?.parcel_id}. Nytt forsøk bruker identisk innhold.</p><button type="button" disabled={saving} onClick={()=>void persist()} className="rounded-xl bg-green-500 text-black font-bold p-3">Prøv samme lagring igjen</button><button type="button" disabled={saving} className="block text-sm underline" onClick={()=>{if(!lock.current&&window.confirm('Forsøket kan ha blitt lagret. Kontroller historikken før ny registrering. Avslutte?')){pending.current=null;setRetry(false);setError('');setRevision(n=>n+1)}}}>Avslutt uavklart forsøk</button></div>}
 <div className="flex items-center justify-between"><h4 className="font-bold">Laboratoriehistorikk · {year}</h4><button type="button" disabled={!parcelId||loading} onClick={()=>setRevision(n=>n+1)} className="text-sm underline">Oppdater</button></div>
 {!parcelId?<p className="text-sm text-slate-400">Velg parsell ovenfor.</p>:loading?<p role="status">Henter historikk…</p>:historyError?<p role="alert" className="text-amber-300">{historyError}</p>:result&&series?<div className="space-y-3">
 <p className="text-xs text-slate-400">Viser {result.rows.length} av {result.total} registreringer · {series.excluded} utelatt på grunn av ugyldig målegrunnlag.</p>
 {result.truncated&&<p className="text-xs text-amber-300">Kun de siste 500 resultatene er hentet.</p>}
 {series.groups.length===0?<p className="text-sm text-slate-400">Ingen kvalifiserte laboratorieresultater. Jordens kjemiske tilstand er ukjent.</p>:series.groups.map(g=>{const a=g.points[0];return <article key={g.key} className="border border-white/10 rounded-xl p-3 space-y-2"><h5 className="font-bold text-sm">{analytes[a.analyte].label} · {a.site}</h5><p className="text-xs text-slate-400">{a.depth_from_cm}–{a.depth_to_cm} cm · {a.lab} · {a.method} · {a.unit}</p>{g.points.map(o=><div key={o.id} className="border-t border-white/10 pt-2 text-sm"><div className="flex justify-between gap-2"><span>{o.sampled_on}</span><strong>{o.qualifier==='below'?'<':o.qualifier==='above'?'>':''}{fmt(o.value)} {o.unit}</strong></div><p className="text-xs text-slate-400">Rapport {o.reported_on} · {o.sample_ref}</p>{o.notes&&<p className="text-xs text-slate-400 whitespace-pre-wrap">{o.notes}</p>}</div>)}</article>})}
 </div>:null}
 <p className="text-xs text-slate-500">Sammenstillinger holder prøvested, dybde, analytt, laboratorium, metode og enhet atskilt. Ingen automatisk konvertering, gjødselråd eller vurdering av jordkvalitet. Bruk bare verdier fra originalrapporten; målemetoder og prøveforhold kan fortsatt påvirke sammenlignbarhet.</p>
 </section>
}
