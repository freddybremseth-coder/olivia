import React,{useEffect,useRef,useState} from 'react';
import {BIO_TITLE,bioLabels,validBio,bioSeries,type BioObservation,type BioKind} from '../services/biodiversityMetrics';
import {fetchBio,saveBio} from '../services/biodiversityObservations';
const cls='w-full rounded-xl border border-white/10 bg-[#181818] p-3 text-white';
const certainty={unverified:'Ikke verifisert',visual:'Visuelt vurdert',confirmed:'Faglig bekreftet'};
export default function BiodiversityPanel({parcelId,year}:{parcelId:string;year:number}){
 const [kind,setKind]=useState<BioKind>('flower_visits'),[revision,setRevision]=useState(0),[saving,setSaving]=useState(false),[retry,setRetry]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [data,setData]=useState<{key:string;result:Awaited<ReturnType<typeof fetchBio>>}|null>(null),[loading,setLoading]=useState(false),[historyError,setHistoryError]=useState('');
 const pending=useRef<BioObservation|null>(null),lock=useRef(false),formRef=useRef<HTMLFormElement>(null);
 const key=parcelId+':'+year+':'+revision;
 useEffect(()=>{let active=true;setData(null);setHistoryError('');setLoading(false);if(!parcelId)return;
 setLoading(true);fetchBio(parcelId,year).then(result=>{if(active)setData({key,result})}).catch(e=>{if(active)setHistoryError(e instanceof Error?e.message:'Historikk utilgjengelig')}).finally(()=>{if(active)setLoading(false)});
 return()=>{active=false}},[key]);
 const result=data?.key===key?data.result:null;
 const series=result?bioSeries(result.rows,parcelId):null;
 async function persist(){
 if(lock.current||!pending.current)return;
 lock.current=true;setSaving(true);setError('');setMessage('');
 try{const o=pending.current;await saveBio(o);pending.current=null;setRetry(false);formRef.current?.reset();setRevision(n=>n+1);setMessage('Observasjonen er lagret. Velg registreringens kalenderår for å se den i historikken.')}
 catch(e){setRetry(true);setError(e instanceof Error?e.message:'Lagring kunne ikke bekreftes.')}
 finally{lock.current=false;setSaving(false)}
 }
 async function save(e:React.FormEvent<HTMLFormElement>){
 e.preventDefault();if(lock.current||pending.current)return;
 const f=new FormData(e.currentTarget),v=(k:string)=>String(f.get(k)||'').trim();
 const date=new Date(v('observed'));if(!Number.isFinite(date.getTime())||!v('count')||!parcelId){setError('Kontroller parsell, tidspunkt og telling.');return}
 const n=(k:string)=>v(k)===''?null:Number(v(k));
 const o:BioObservation={id:crypto.randomUUID(),parcel_id:parcelId,title:BIO_TITLE,category:'soil',observed_at:date.toISOString(),notes:v('notes')||null,bio_site:v('site'),bio_kind:kind,bio_count:Number(v('count')),bio_minutes:kind==='earthworms'?null:n('minutes'),bio_area_cm2:kind==='earthworms'?n('area'):null,bio_depth_cm:kind==='earthworms'?n('depth'):null,bio_certainty:v('certainty') as BioObservation['bio_certainty']};
 if(!validBio(o)){setError('Kontroller sted, telling, metode og tidspunkt.');return}
 pending.current=o;await persist();
 }
 const field=(name:string,label:string,type='text',extra:React.InputHTMLAttributes<HTMLInputElement>={})=><label className="block text-sm">{label}<input className={cls} name={name} type={type} required {...extra}/></label>;
 return <section className="rounded-2xl border border-white/10 p-4 space-y-3">
 <h3 className="font-bold">Biologisk mangfold · feltobservasjoner</h3>
 <p className="text-sm text-slate-400">Bruk samme navngitte sted, observasjonsmåte og varighet eller prøvestørrelse ved gjentakelse. Noter blomstring, vær, tidspunkt og jordforhold. Insektbesøk er observerte hendelser, ikke nødvendigvis ulike individer eller arter.</p>
 {error&&<p role="alert" className="text-red-300">{error}</p>}{message&&<p role="status" className="text-green-300">{message}</p>}
 <form ref={formRef} onSubmit={save}><fieldset disabled={!parcelId||saving||retry} className="space-y-3">
 {field('site','Kontrollsted / rute-ID','text',{maxLength:100})}
 {field('observed','Faktisk observasjonstid ('+(Intl.DateTimeFormat().resolvedOptions().timeZone||'lokal tid')+')','datetime-local')}
 <label className="block text-sm">Observasjonstype<select className={cls} value={kind} onChange={e=>setKind(e.target.value as BioKind)}>{Object.entries(bioLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 {kind==='earthworms'?<React.Fragment key="soil">{field('area','Undersøkt jordprøveareal (cm²)','number',{min:1,max:100000,step:1})}{field('depth','Undersøkt dybde (cm)','number',{min:1,max:100,step:1})}</React.Fragment>:<React.Fragment key="timed">{field('minutes','Observasjonsvarighet (minutter)','number',{min:1,max:240,step:1})}</React.Fragment>}
 {field('count',kind==='earthworms'?'Antall observerte meitemark':'Antall observerte hendelser','number',{min:0,max:1000000,step:1})}
 <p className="text-xs text-slate-400">Null betyr at undersøkelsen er utført uten registrerte funn. Ikke registrer en telling dersom undersøkelsen ikke er utført.</p>
 <label className="block text-sm">Identifikasjon<select name="certainty" className={cls} defaultValue="unverified">{Object.entries(certainty).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label className="block text-sm">Notater om metode, forhold og observerte grupper<textarea className={cls} name="notes" maxLength={4000}/></label>
 <button type="submit" className="w-full rounded-xl bg-green-500 text-black font-bold p-3 disabled:opacity-40">{saving?'Lagrer…':'Lagre observasjon'}</button>
 </fieldset></form>
 {retry&&<div className="space-y-2"><p className="text-sm text-amber-300">Uavklart registrering for parsell {pending.current?.parcel_id}. Nytt forsøk bruker identisk innhold.</p><button type="button" disabled={saving} onClick={()=>void persist()} className="rounded-xl bg-green-500 text-black font-bold p-3">Prøv samme lagring igjen</button><button type="button" disabled={saving} className="block text-sm underline" onClick={()=>{if(!lock.current&&window.confirm('Forsøket kan ha blitt lagret. Kontroller historikken før ny registrering. Avslutte?')){pending.current=null;setRetry(false);formRef.current?.reset();setError('');setRevision(n=>n+1)}}}>Avslutt uavklart forsøk</button></div>}
 <div className="flex items-center justify-between"><h4 className="font-bold">Historikk · {year}</h4><button type="button" disabled={!parcelId||loading} onClick={()=>setRevision(n=>n+1)} className="text-sm underline">Oppdater</button></div>
 {!parcelId?<p className="text-sm text-slate-400">Velg parsell ovenfor.</p>:loading?<p role="status">Henter historikk…</p>:historyError?<p role="alert" className="text-amber-300">{historyError}</p>:result&&series?<div className="space-y-3">
 <p className="text-xs text-slate-400">Viser {result.rows.length} av {result.total} registreringer · {series.excluded} utelatt på grunn av ugyldig målegrunnlag.</p>
 {result.truncated&&<p className="text-xs text-amber-300">Kun de siste 500 registreringene er hentet.</p>}
 {series.groups.length===0?<p className="text-sm text-slate-400">Ingen kvalifiserte observasjoner. Biologisk mangfold er ukjent.</p>:series.groups.map(g=>{const first=g.points[0];return <article key={g.key} className="border border-white/10 rounded-xl p-3 space-y-2"><h5 className="font-bold text-sm">{first.bio_site} · {bioLabels[first.bio_kind]}</h5><p className="text-xs text-slate-400">{first.bio_kind==='earthworms'?first.bio_area_cm2+' cm² · '+first.bio_depth_cm+' cm dybde':first.bio_minutes+' minutter'} · {certainty[first.bio_certainty]}</p>{g.points.map(o=><div key={o.id} className="border-t border-white/10 pt-2 text-sm"><div className="flex justify-between gap-2"><span>{new Date(o.observed_at).toLocaleString('no-NO',{timeZone:'Europe/Madrid'})}</span><strong>{o.bio_count}</strong></div>{o.notes&&<p className="text-xs text-slate-400 whitespace-pre-wrap">{o.notes}</p>}</div>)}</article>})}
 </div>:null}
 <p className="text-xs text-slate-500">Tellingene er lokale indikatorer, ikke en artsinventering eller dokumentasjon på økologisk effekt. Ulike steder, varigheter, prøvestørrelser og identifikasjonssikkerhet blandes ikke. Sesong og vær kan påvirke resultatet.</p>
 </section>
}
