import React,{useEffect,useRef,useState} from 'react';
import {supabase} from '../services/supabaseClient';
import PlantHealthTrendPanel from './PlantHealthTrendPanel';
import {fetchPlantHealthObservations,savePlantHealthObservation,PLANT_HEALTH_PREFIX,type PlantHealthObservation} from '../services/plantHealthObservations';
import type {FarmObservation} from '../types/farmIoT';
import {fetchPlantHealthWeather,screenPlantHealth} from '../services/plantHealthWeather';
import type {Screening} from '../services/plantHealthWeather';
import type {Parcel} from '../types';

const prefix=PLANT_HEALTH_PREFIX;
const madrid=(s:string)=>new Date(s).toLocaleString('no-NO',{timeZone:'Europe/Madrid'});
const labels={fly:'Olivenflue – fellefangst',fruit:'Olivenflue – fruktprøve',repilo:'Repilo – bladprøve'} as const;
type Kind=keyof typeof labels;
const cls='w-full rounded-xl border border-white/10 bg-[#181818] p-3 text-white';
export default function PlantHealthView({parcels}:{parcels:Parcel[]}){
 const [rows,setRows]=useState<FarmObservation[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[saving,setSaving]=useState(false),[kind,setKind]=useState<Kind>('fly'),[parcel,setParcel]=useState(''),[message,setMessage]=useState('');
 const [weatherParcel,setWeatherParcel]=useState(''),[weather,setWeather]=useState<{fly:Screening;repilo:Screening;checked:string;parcelId:string;from:string;to:string}|null>(null),[weatherError,setWeatherError]=useState(''),[weatherLoading,setWeatherLoading]=useState(false),[revision,setRevision]=useState(0);
 const selected=parcels.find(p=>p.id===weatherParcel);
 const lat=selected?.lat,lon=selected?.lon;
 useEffect(()=>{setWeather(null);setWeatherError('');setWeatherLoading(false);if(!weatherParcel)return;
 if(typeof lat!=='number'||typeof lon!=='number'||!Number.isFinite(lat)||!Number.isFinite(lon)||(lat===0&&lon===0)){setWeatherError('Parsellens koordinater mangler eller er ugyldige. Ingen værvurdering tilgjengelig.');return;}
 const controller=new AbortController();let active=true;setWeatherLoading(true);
 supabase.auth.getSession().then(({data,error})=>{if(error||!data.session?.access_token)throw Error('Logg inn for å hente værvarsel');return fetchPlantHealthWeather(weatherParcel,data.session.access_token,controller.signal)}).then(hours=>{if(active)setWeather({...screenPlantHealth(hours),checked:new Date().toISOString(),parcelId:weatherParcel,from:hours[0].time,to:hours[hours.length-1].time})}).catch(e=>{if(active)setWeatherError((e instanceof Error?e.message:'Kunne ikke hente værvarsel')+'. Risiko er ikke vurdert.');}).finally(()=>{if(active)setWeatherLoading(false)});
 return()=>{active=false;controller.abort()};
 },[weatherParcel,lat,lon,revision]);
 const pending=useRef<PlantHealthObservation|null>(null);
 const lock=useRef(false),formRef=useRef<HTMLFormElement>(null);
 const [retryPending,setRetryPending]=useState(false);
 const [historyError,setHistoryError]=useState('');
 const [trendRevision,setTrendRevision]=useState(0);
 const browserZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'nettleserens lokale tid';
 async function load(){setLoading(true);setHistoryError('');try{const data=await fetchPlantHealthObservations();setRows(data)}catch(e){setHistoryError((e as Error).message||'Kunne ikke hente observasjoner')}finally{setLoading(false)}}
 useEffect(()=>{void load()},[]);
 async function save(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(lock.current||pending.current)return;const form=e.currentTarget,f=new FormData(form);const value=(k:string)=>String(f.get(k)||'').trim();const count=Number(value('count')),sample=Number(value('sample')),days=Number(value('days'));const date=new Date(value('observed'));if(!parcel||!parcels.some(p=>p.id===parcel)||!value('count')||!Number.isSafeInteger(count)||count<0||!Number.isFinite(date.getTime())||date.getTime()>Date.now()){setError('Kontroller parsell, antall og observasjonstid.');return}
 if(kind==='fly'&&(!value('trap')||value('trap').length>100||!Number.isFinite(days)||days<0.01||days>366)){setError('Felle-ID (maks 100 tegn) og 0,01–366 overvåkingsdøgn kreves.');return}
 if(kind!=='fly'&&(!Number.isSafeInteger(sample)||sample<=0||count>sample)){setError('Antall med symptomer må være mellom null og antall undersøkte.');return}
 const details=kind==='fly'?['Felle: '+value('trap'),'Fellefangst: '+count,'Overvåkingsdøgn: '+days,'Fangst per felledøgn: '+(count/days).toFixed(2)]:['Undersøkt: '+sample,'Med observerte symptomer: '+count,'Andel: '+(100*count/sample).toFixed(1)+' %'];
 const notes=[...details,'Vurdering: '+(value('certainty')||'Ikke verifisert'),value('notes')].filter(Boolean).join('\n');
 const certainty=value('certainty');
 pending.current={id:crypto.randomUUID(),parcel_id:parcel,category:kind==='repilo'?'disease':'pest',title:prefix+labels[kind],notes,observed_at:date.toISOString(),plant_kind:kind,plant_count:count,plant_sample:kind==='fly'?null:sample,plant_trap_id:kind==='fly'?value('trap'):null,plant_monitoring_days:kind==='fly'?days:null,plant_certainty:certainty==='Faglig bekreftet'?'confirmed':certainty==='Visuelt vurdert i felt'?'visual':'unverified'};
 await persist();
 }
 async function persist(){
  if(lock.current||!pending.current)return;
  lock.current=true;setSaving(true);setError('');setMessage('');
  try{await savePlantHealthObservation(pending.current);pending.current=null;setRetryPending(false);formRef.current?.reset();setMessage('Observasjonen er lagret.');setTrendRevision(n=>n+1);await load()}
  catch(e){setRetryPending(true);setError((e as Error).message||'Lagring kunne ikke bekreftes.')}
  finally{lock.current=false;setSaving(false)}
 }
 async function abandonPending(){
  if(lock.current||!pending.current)return;
  if(!window.confirm('Det forrige forsøket kan ha blitt lagret. Kontroller observasjonshistorikken før du registrerer på nytt. Vil du avslutte dette forsøket?'))return;
  pending.current=null;setRetryPending(false);formRef.current?.reset();setMessage('Forsøket er avsluttet uten å slette eventuelle lagrede observasjoner.');await load()
 }
 const field=(name:string,label:string,type='text',extra:React.InputHTMLAttributes<HTMLInputElement>={})=><label className="block text-sm">{label}<input className={cls} name={name} type={type} required {...extra}/></label>;
 return <section className="space-y-5 text-white"><header><h2 className="text-xl font-bold">Plantehelse · Sanidad vegetal</h2><p className="text-slate-400 text-sm">Faktiske feltobservasjoner. Ingen automatisk diagnose eller behandlingsordre.</p></header>
 <section className="rounded-2xl border border-white/10 p-4 space-y-3"><h3 className="font-bold">Værindikatorer · 48 prognosetimer</h3><p className="text-sm text-slate-400"><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="underline">Open-Meteo</a> · modellert vær ved parsellens koordinater, bearbeidet til indikatorer, ikke lokale sensormålinger.</p><label className="block text-sm">Velg parsell for værvurdering<select className={cls} value={weatherParcel} onChange={e=>setWeatherParcel(e.target.value)}><option value="">Velg parsell</option>{parcels.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button type="button" disabled={!weatherParcel||weatherLoading} onClick={()=>setRevision(n=>n+1)} className="rounded-xl border border-white/20 px-3 py-2 disabled:opacity-40">Oppdater værvarsel</button>
 {weatherLoading&&<p role="status">Henter værvarsel…</p>}{weatherError&&<p role="alert" className="text-amber-300">{weatherError}</p>}
 {weather&&weather.parcelId===weatherParcel&&<><p className="text-xs text-slate-400">Hentet {madrid(weather.checked)} · fra {madrid(weather.from)} til {madrid(weather.to)} (Madrid)</p>{([{label:'Olivenflue',value:weather.fly,unit:'timer i temperaturoptimum'},{label:'Repilo',value:weather.repilo,unit:'timer i lengste estimerte fuktperiode'}]).map(item=><article key={item.label} className="border border-white/10 rounded-xl p-3"><h4 className="font-bold">{item.label}</h4><p className={item.value.status==='favorable'?'text-amber-300':'text-slate-300'}>{item.value.status==='favorable'?'Gunstige værforhold registrert i prognosen':item.value.status==='insufficient'?'Utilstrekkelig datagrunnlag':'Valgt værindikator ikke påvist'}</p>{item.value.status!=='insufficient'&&<p>{item.value.hours} {item.unit}</p>}<p className="text-sm text-slate-400">{item.value.note}</p></article>)}</>}
 <p className="text-xs text-slate-400">Fravær av værindikator er ikke lav risiko. Kontroller feller, frukt og blader. Ingen automatisk diagnose eller behandlingsanbefaling.</p></section>
 {error&&<p role="alert" className="text-red-300">{error}</p>}{message&&<p role="status" className="text-green-300">{message}</p>}
 <form ref={formRef} onSubmit={save} className="space-y-3 rounded-2xl border border-white/10 p-4"><fieldset disabled={saving||retryPending} className="space-y-3"><label className="block">Parsell<select required className={cls} value={parcel} onChange={e=>setParcel(e.target.value)}><option value="">Velg parsell</option>{parcels.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className="block">Observasjonstype<select className={cls} value={kind} onChange={e=>setKind(e.target.value as Kind)}>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 {field('observed','Faktisk observasjonstid ('+browserZone+')','datetime-local')}
 {kind==='fly'?<React.Fragment key="fly">{field('trap','Felle-ID','text',{maxLength:100})}{field('days','Overvåkingsdøgn','number',{min:0.01,max:366,step:'any'})}{field('count','Antall fangede mistenkte olivenfluer','number',{min:0,step:1})}</React.Fragment>:<React.Fragment key={kind}>{field('sample',kind==='fruit'?'Antall undersøkte oliven':'Antall undersøkte blader','number',{min:1,step:1})}{field('count','Antall med mistenkte symptomer','number',{min:0,step:1})}</React.Fragment>}
 <label className="block">Identifikasjon<select name="certainty" className={cls}><option>Ikke verifisert</option><option>Visuelt vurdert i felt</option><option>Faglig bekreftet</option></select></label><label className="block">Notater<textarea name="notes" className={cls} maxLength={4000}/></label><button className="rounded-xl bg-green-500 text-black p-3 font-bold w-full" disabled={saving}>{saving?'Lagrer…':'Lagre feltobservasjon'}</button></fieldset>{retryPending&&<div className="space-y-2"><p role="status" className="text-sm text-amber-300">Lagring er ikke bekreftet. Nytt forsøk bruker identisk innhold og ID.</p><button type="button" disabled={saving} onClick={()=>void persist()} className="rounded-xl bg-green-500 text-black p-3 font-bold">Prøv samme lagring igjen</button><button type="button" disabled={saving} onClick={()=>void abandonPending()} className="text-sm underline">Avslutt uavklart forsøk</button></div>}</form>
 <PlantHealthTrendPanel parcels={parcels} revision={trendRevision}/>
 <div className="flex justify-between"><h3 className="font-bold">Siste 100 plantehelseobservasjoner</h3><button className="underline" disabled={loading} onClick={load}>Oppdater</button></div>{historyError&&<p role="alert" className="text-amber-300">{historyError}{rows.length>0?' · Viser sist innlastede observasjoner.':''}</p>}{loading?<p>Henter observasjoner…</p>:rows.length===0&&!historyError?<p className="text-slate-400">Ingen registrerte plantehelseobservasjoner. Dette betyr ikke lav risiko.</p>:rows.map(o=><article key={o.id} className="border border-white/10 rounded-xl p-3"><strong>{o.title}</strong><p className="text-sm text-slate-400">{parcels.find(p=>p.id===o.parcel_id)?.name||o.parcel_id} · {new Date(o.observed_at).toLocaleString('no-NO',{timeZone:'Europe/Madrid'})}</p><p className="whitespace-pre-wrap text-sm mt-2">{o.notes}</p></article>)}</section>
}
