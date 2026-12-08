import React,{useEffect,useRef,useState} from 'react';
import {fetchRecentFarmObservations,insertFarmObservation} from '../services/farmIoT';
import type {FarmObservation} from '../types/farmIoT';
import type {Parcel} from '../types';

const prefix='Plantehelse · ';
const labels={fly:'Olivenflue – fellefangst',fruit:'Olivenflue – fruktprøve',repilo:'Repilo – bladprøve'} as const;
type Kind=keyof typeof labels;
const cls='w-full rounded-xl border border-white/10 bg-[#181818] p-3 text-white';
export default function PlantHealthView({parcels}:{parcels:Parcel[]}){
 const [rows,setRows]=useState<FarmObservation[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[saving,setSaving]=useState(false),[kind,setKind]=useState<Kind>('fly'),[parcel,setParcel]=useState(''),[message,setMessage]=useState('');
 const pending=useRef<string|null>(null);
 async function load(){setLoading(true);try{const data=await fetchRecentFarmObservations(500,true);setRows(data.filter(o=>o.title.startsWith(prefix)));setError('')}catch(e){setError((e as Error).message||'Kunne ikke hente observasjoner')}finally{setLoading(false)}}
 useEffect(()=>{void load()},[]);
 async function save(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(saving)return;const form=e.currentTarget,f=new FormData(form);const value=(k:string)=>String(f.get(k)||'').trim();const count=Number(value('count')),sample=Number(value('sample')),days=Number(value('days'));const date=new Date(value('observed'));if(!parcel||!parcels.some(p=>p.id===parcel)||!value('count')||!Number.isSafeInteger(count)||count<0||!Number.isFinite(date.getTime())||date.getTime()>Date.now()){setError('Kontroller parsell, antall og observasjonstid.');return}
 if(kind==='fly'&&(!value('trap')||!Number.isFinite(days)||days<=0)){setError('Felle-ID og positivt antall overvåkingsdøgn kreves.');return}
 if(kind!=='fly'&&(!Number.isSafeInteger(sample)||sample<=0||count>sample)){setError('Antall med symptomer må være mellom null og antall undersøkte.');return}
 const details=kind==='fly'?['Felle: '+value('trap'),'Fellefangst: '+count,'Overvåkingsdøgn: '+days,'Fangst per felledøgn: '+(count/days).toFixed(2)]:['Undersøkt: '+sample,'Med observerte symptomer: '+count,'Andel: '+(100*count/sample).toFixed(1)+' %'];
 const notes=[...details,'Vurdering: '+(value('certainty')||'Ikke verifisert'),value('notes')].filter(Boolean).join('\n');
 setSaving(true);setError('');setMessage('');try{if(!pending.current)pending.current=crypto.randomUUID();await insertFarmObservation({id:pending.current,parcel_id:parcel,category:kind==='repilo'?'disease':'pest',title:prefix+labels[kind],notes,observed_at:date.toISOString()});pending.current=null;form.reset();setMessage('Observasjonen er lagret.');await load()}catch(e){setError((e as Error).message||'Lagring mislyktes; prøv igjen.')}finally{setSaving(false)}}
 const field=(name:string,label:string,type='text',extra:Record<string,unknown>={})=><label className="block text-sm">{label}<input className={cls} name={name} type={type} required {...extra}/></label>;
 return <section className="space-y-5 text-white"><header><h2 className="text-xl font-bold">Plantehelse · Sanidad vegetal</h2><p className="text-slate-400 text-sm">Faktiske feltobservasjoner. Ingen automatisk diagnose eller behandlingsordre.</p></header>
 {error&&<p role="alert" className="text-red-300">{error}</p>}{message&&<p role="status" className="text-green-300">{message}</p>}
 <form onSubmit={save} className="space-y-3 rounded-2xl border border-white/10 p-4"><fieldset disabled={saving} className="space-y-3"><label className="block">Parsell<select required className={cls} value={parcel} onChange={e=>setParcel(e.target.value)}><option value="">Velg parsell</option>{parcels.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className="block">Observasjonstype<select className={cls} value={kind} onChange={e=>setKind(e.target.value as Kind)}>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 {field('observed','Faktisk observasjonstid (lokal tid)','datetime-local')}
 {kind==='fly'?<React.Fragment key="fly">{field('trap','Felle-ID')}{field('days','Overvåkingsdøgn','number',{min:0.01,step:'any'})}{field('count','Antall fangede mistenkte olivenfluer','number',{min:0,step:1})}</React.Fragment>:<React.Fragment key={kind}>{field('sample',kind==='fruit'?'Antall undersøkte oliven':'Antall undersøkte blader','number',{min:1,step:1})}{field('count','Antall med mistenkte symptomer','number',{min:0,step:1})}</React.Fragment>}
 <label className="block">Identifikasjon<select name="certainty" className={cls}><option>Ikke verifisert</option><option>Visuelt vurdert i felt</option><option>Faglig bekreftet</option></select></label><label className="block">Notater<textarea name="notes" className={cls} maxLength={4000}/></label><button className="rounded-xl bg-green-500 text-black p-3 font-bold w-full" disabled={saving}>{saving?'Lagrer…':'Lagre feltobservasjon'}</button></fieldset></form>
 <div className="flex justify-between"><h3 className="font-bold">Siste plantehelseobservasjoner</h3><button className="underline" disabled={loading} onClick={load}>Oppdater</button></div>{loading?<p>Henter observasjoner…</p>:rows.length===0?<p className="text-slate-400">Ingen plantehelseobservasjoner blant de siste 500 feltregistreringene. Dette betyr ikke lav risiko.</p>:rows.map(o=><article key={o.id} className="border border-white/10 rounded-xl p-3"><strong>{o.title}</strong><p className="text-sm text-slate-400">{parcels.find(p=>p.id===o.parcel_id)?.name||o.parcel_id} · {new Date(o.observed_at).toLocaleString('no-NO',{timeZone:'Europe/Madrid'})}</p><p className="whitespace-pre-wrap text-sm mt-2">{o.notes}</p></article>)}</section>
}
