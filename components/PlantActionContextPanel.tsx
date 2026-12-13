import React,{useEffect,useState} from 'react';
import {fetchPlantActionContext} from '../services/plantHealthObservations';
import {normalizePlantActions,comparePlantAction,ACTION_COMPARE_DAYS} from '../services/plantHealthActionComparison';
import type {FarmObservation} from '../types/farmIoT';
import type {PlantPoint} from '../services/plantHealthSeries';

const fmt=(n:number)=>n.toLocaleString('no-NO',{maximumFractionDigits:2});
const cert={unverified:'Ikke verifisert',visual:'Visuelt vurdert',confirmed:'Faglig bekreftet'};
const date=(v:string)=>new Date(v).toLocaleDateString('no-NO',{timeZone:'Europe/Madrid'});
function Measurement({point,label}:{point:PlantPoint|null;label:string}){
 return <div className="rounded-lg bg-white/5 p-2"><p className="text-xs text-slate-400">{label}</p>{point?<><strong className="text-sm">{fmt(point.value)} {point.kind==='fly'?'per felledøgn':'%'}</strong><p className="text-xs text-slate-400">{date(point.at)} · {fmt(point.count)} / {fmt(point.denominator)} {point.kind==='fly'?'døgn':'undersøkte'}</p></>:<p className="text-sm text-slate-400">Ingen sammenlignbar måling</p>}</div>
}
export default function PlantActionContextPanel({parcelId,year,rows,truncated,checked,revision}:{parcelId:string;year:number;rows:FarmObservation[];truncated:boolean;checked:string;revision:number}){
 const key=parcelId+':'+year+':'+revision+':'+checked;
 const [data,setData]=useState<{key:string;result:Awaited<ReturnType<typeof fetchPlantActionContext>>}|null>(null);
 const [error,setError]=useState(''),[loading,setLoading]=useState(false),[selected,setSelected]=useState('');
 useEffect(()=>{
  let active=true;setData(null);setSelected('');setError('');setLoading(true);
  fetchPlantActionContext(parcelId,year).then(result=>{if(active)setData({key,result})}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Tiltak utilgjengelige')}).finally(()=>{if(active)setLoading(false)});
  return()=>{active=false};
 },[key]);
 const result=data?.key===key?data.result:null;
 const actions=result?normalizePlantActions(result.events,result.operations,parcelId,new Date(checked)):[];
 const action=actions.find(a=>a.id===selected);
 const pairs=action?comparePlantAction(action,rows,new Date(checked)):[];
 return <section className="border border-white/10 rounded-xl p-3 space-y-3">
 <h4 className="font-bold">Tiltak og observerte endringer</h4>
 <p className="text-xs text-slate-400">Dokumenterte tiltak fra driftsjournal og Cuaderno de campo. Sammenlign nærmeste strukturerte måling innen {ACTION_COMPARE_DAYS} dager på hver side av tiltaksdatoen. Dette er en praktisk visningsperiode, ikke et biologisk effektvindu.</p>
 {loading?<p role="status" className="text-sm">Henter tiltak…</p>:error?<p role="alert" className="text-sm text-amber-300">{error}</p>:result?<><p className="text-xs text-slate-400">{actions.length} registrerte tiltak for valgt parsell og år.</p>
 {(truncated||result.truncated)&&<p role="status" className="text-xs text-amber-300">Historikken er avgrenset. Sammenligningene kan mangle registreringer.</p>}
 {actions.length>0?<label className="block text-sm">Velg tiltak<select value={selected} onChange={e=>setSelected(e.target.value)} className="block w-full rounded-xl bg-black/30 border border-white/10 p-2"><option value="">Velg dokumentert tiltak</option>{actions.map(a=><option key={a.id} value={a.id}>{a.day} · {a.title} · {a.source==='journal'?'Driftsjournal':'Cuaderno de campo'}</option>)}</select></label>:<p className="text-sm text-slate-400">Ingen daterte tiltak funnet i tilgjengelig historikk.</p>}
 {action&&<div className="space-y-2"><p className="text-xs text-slate-400">Tiltaksdato: {action.day} · {action.source==='journal'?'Bekreftet utført i driftsjournal':'Registrert i Cuaderno de campo'}</p>{pairs.length?pairs.map(p=>{
 const sample=p.before||p.after!;
 return <article key={p.key} className="border-t border-white/10 pt-2 space-y-2"><h5 className="font-bold text-sm">{sample.kind==='fly'?'Felle '+sample.trapId:sample.kind==='fruit'?'Fruktprøve':'Bladprøve · repilo'} · {cert[sample.certainty]}</h5><div className="grid grid-cols-2 gap-2"><Measurement point={p.before} label="Før"/><Measurement point={p.after} label="Etter"/></div>{p.before&&p.after?<p className="text-xs text-slate-300">Observert forskjell: {fmt(p.after.value-p.before.value)} {sample.kind==='fly'?'per felledøgn':'prosentpoeng'}.</p>:<p className="text-xs text-slate-400">Ikke tilstrekkelig grunnlag for før/etter-sammenligning.</p>}</article>
 }):<p className="text-sm text-slate-400">Ingen sammenlignbare målinger innenfor valgt periode og år.</p>}</div>}
 </>:null}
 <p className="text-xs text-slate-500">Samme-dags målinger og etterfølgende fangstperioder som kan overlappe tiltaket utelates. Bare målinger fra valgt kalenderår vises. Samme tiltak kan finnes i begge journalene. Forskjeller dokumenterer ikke årsak eller behandlingseffekt; vær, fruktstadium, prøvemetode og andre tiltak kan påvirke resultatet.</p>
 </section>
}
