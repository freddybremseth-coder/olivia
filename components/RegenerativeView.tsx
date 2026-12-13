import React,{useEffect,useRef,useState} from 'react';
import {REGEN_TITLE,validRegen,regenSeries,percent,type RegenObservation} from '../services/regenerativeMetrics';
import {fetchRegen,saveRegen} from '../services/regenerativeObservations';
import BiodiversityPanel from './BiodiversityPanel';
import CircularFarmPanel from './CircularFarmPanel';
import SoilLabPanel from './SoilLabPanel';
import type {Parcel} from '../types';
const cls='w-full rounded-xl border border-white/10 bg-[#181818] p-3 text-white';
const fmt=(n:number|null)=>n===null?'Ikke undersøkt':n.toLocaleString('no-NO',{maximumFractionDigits:1})+' %';
const date=(s:string)=>new Date(s).toLocaleString('no-NO',{timeZone:'Europe/Madrid'});
export default function RegenerativeView({parcels}:{parcels:Parcel[]}){
 const current=Number(new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Europe/Madrid'}).format(new Date()));
 const [parcel,setParcel]=useState(''),[year,setYear]=useState(current),[revision,setRevision]=useState(0);
 const [data,setData]=useState<{key:string;result:Awaited<ReturnType<typeof fetchRegen>>}|null>(null),[loading,setLoading]=useState(false),[historyError,setHistoryError]=useState('');
 const [saving,setSaving]=useState(false),[retry,setRetry]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const pending=useRef<RegenObservation|null>(null),lock=useRef(false),formRef=useRef<HTMLFormElement>(null);
 const key=parcel+':'+year+':'+revision;
 useEffect(()=>{
  let active=true;setData(null);setHistoryError('');setLoading(false);
  if(!parcel)return;
  setLoading(true);fetchRegen(parcel,year).then(result=>{if(active)setData({key,result})}).catch(e=>{if(active)setHistoryError(e instanceof Error?e.message:'Historikk utilgjengelig')}).finally(()=>{if(active)setLoading(false)});
  return()=>{active=false};
 },[key]);
 const result=data?.key===key?data.result:null;
 const series=result?regenSeries(result.rows,parcel):null;
 async function persist(){
  if(lock.current||!pending.current)return;
  lock.current=true;setSaving(true);setError('');setMessage('');
  try{const o=pending.current;await saveRegen(o);pending.current=null;setRetry(false);formRef.current?.reset();setYear(Number(new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Europe/Madrid'}).format(new Date(o.observed_at))));setRevision(n=>n+1);setMessage('Feltkontrollen er lagret.')}
  catch(e){setRetry(true);setError(e instanceof Error?e.message:'Lagring kunne ikke bekreftes.')}
  finally{lock.current=false;setSaving(false)}
 }
 async function save(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current||pending.current)return;
  const f=new FormData(e.currentTarget),v=(k:string)=>String(f.get(k)||'').trim();
  const measured=new Date(v('observed')),n=Number(v('points')),cover=v('cover'),erosion=v('erosion');
  if(!v('points')||!Number.isFinite(measured.getTime())||!parcel||!parcels.some(p=>p.id===parcel)){setError('Velg parsell, tidspunkt og antall kontrollpunkter.');return}
  const o:RegenObservation={id:crypto.randomUUID(),parcel_id:parcel,title:REGEN_TITLE,category:'soil',observed_at:measured.toISOString(),notes:v('notes')||null,regen_site:v('site'),regen_protocol:'fixed_points_v1',regen_points:n,regen_cover_points:cover===''?null:Number(cover),regen_erosion_points:erosion===''?null:Number(erosion)};
  if(!validRegen(o)){setError('Kontroller sted, tidspunkt og antall. Minst én måling kreves; antall funn kan ikke overstige kontrollpunktene.');return}
  pending.current=o;await persist();
 }
 function abandon(){
  if(lock.current||!pending.current)return;
  if(!window.confirm('Det uavklarte forsøket kan ha blitt lagret. Kontroller historikken før ny registrering. Avslutte forsøket?'))return;
  pending.current=null;setRetry(false);formRef.current?.reset();setError('');setMessage('Forsøket er avsluttet uten å slette registreringer.');setRevision(n=>n+1);
 }
 const field=(name:string,label:string,type='text',extra:React.InputHTMLAttributes<HTMLInputElement>={})=><label className="block text-sm">{label}<input className={cls} name={name} type={type} {...extra}/></label>;
 return <section className="space-y-5 text-white">
 <header><h2 className="text-xl font-bold">Olivia Regenerative</h2><p className="text-sm text-slate-400">Dokumentert vegetasjonsdekke og synlige erosjonstegn per parsell og fast kontrollsted.</p></header>
 <label className="block text-sm">Parsell<select className={cls} value={parcel} disabled={saving||retry} onChange={e=>setParcel(e.target.value)}><option value="">Velg parsell</option>{parcels.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 <section className="rounded-2xl border border-white/10 p-4 space-y-3">
 <h3 className="font-bold">Ny fast feltkontroll</h3>
 <p className="text-sm text-slate-400">Bruk samme navngitte kontrollsted, rute og antall faste punkter ved hver kontroll. Tell punkter med levende plantedekke rett under punktet, og punkter med synlige erosjonstegn (for eksempel renner eller avsatt sediment). Hold de to tellingene uavhengige. Dette er en lokal observasjonsmetode, ikke en sertifisert jordhelsetest.</p>
 {error&&<p role="alert" className="text-red-300">{error}</p>}{message&&<p role="status" className="text-green-300">{message}</p>}
 <form ref={formRef} onSubmit={save} className="space-y-3"><fieldset disabled={saving||retry||!parcel} className="space-y-3">
 {field('site','Fast kontrollsted / rute-ID','text',{required:true,maxLength:100,placeholder:'Samme ID ved hver kontroll'})}
 {field('observed','Faktisk observasjonstid ('+(Intl.DateTimeFormat().resolvedOptions().timeZone||'lokal tid')+')','datetime-local',{required:true})}
 {field('points','Antall undersøkte punkter','number',{required:true,min:1,max:10000,step:1})}
 {field('cover','Punkter med levende vegetasjonsdekke','number',{min:0,max:10000,step:1})}
 {field('erosion','Punkter med synlige erosjonstegn','number',{min:0,max:10000,step:1})}
 <p className="text-xs text-slate-400">Skriv 0 bare dersom målingen ble utført og ingen punkter hadde funn. La feltet stå tomt hvis det ikke ble undersøkt.</p>
 <label className="block text-sm">Notater om rute, nedbør, jordforhold og metode<textarea className={cls} name="notes" maxLength={4000}/></label>
 <button type="submit" className="w-full rounded-xl bg-green-500 text-black font-bold p-3 disabled:opacity-40">{saving?'Lagrer…':'Lagre feltkontroll'}</button>
 </fieldset></form>
 {retry&&<div className="space-y-2"><p role="status" className="text-sm text-amber-300">Lagringen er uavklart. Nytt forsøk bruker identisk innhold og ID.</p><button type="button" disabled={saving} onClick={()=>void persist()} className="rounded-xl bg-green-500 text-black font-bold p-3">Prøv samme lagring igjen</button><button type="button" disabled={saving} onClick={abandon} className="block text-sm underline">Avslutt uavklart forsøk</button></div>}
 </section>
 <section className="rounded-2xl border border-white/10 p-4 space-y-3"><h3 className="font-bold">Historikk · faste kontrollsteder</h3>
 <label className="block text-sm">Kalenderår<select className={cls} value={year} onChange={e=>setYear(Number(e.target.value))}>{Array.from({length:Math.max(1,current-2000+1)},(_,i)=>current-i).map(y=><option key={y}>{y}</option>)}</select></label>
 <button type="button" className="text-sm underline" disabled={!parcel||loading} onClick={()=>setRevision(n=>n+1)}>Oppdater historikk</button>
 {!parcel?<p className="text-sm text-slate-400">Velg parsell.</p>:loading?<p role="status">Henter historikk…</p>:historyError?<p role="alert" className="text-amber-300">{historyError}</p>:result&&series?<div className="space-y-3">
 <p className="text-xs text-slate-400">Viser {result.rows.length} av {result.total} registreringer · {series.excluded} uten gyldig målegrunnlag.</p>
 {result.truncated&&<p role="status" className="text-xs text-amber-300">Historikken er avgrenset til siste 500 registreringer.</p>}
 {series.groups.length===0?<p className="text-sm text-slate-400">Ingen kvalifiserte målinger. Jordtilstanden er ikke fastslått.</p>:series.groups.map(g=><article key={g.key} className="border border-white/10 rounded-xl p-3 space-y-2"><h4 className="font-bold">{g.points[0].regen_site} · {g.points[0].regen_points} punkter</h4>{g.points.map(o=><div key={o.id} className="border-t border-white/10 pt-2 text-sm"><p className="text-xs text-slate-400">{date(o.observed_at)}</p><p>Levende dekke: {fmt(percent(o.regen_cover_points,o.regen_points))} {o.regen_cover_points!==null?'('+o.regen_cover_points+'/'+o.regen_points+')':''}</p><p>Synlige erosjonstegn: {fmt(percent(o.regen_erosion_points,o.regen_points))} {o.regen_erosion_points!==null?'('+o.regen_erosion_points+'/'+o.regen_points+')':''}</p>{o.notes&&<p className="text-xs whitespace-pre-wrap text-slate-400">{o.notes}</p>}</div>)}</article>)}
 </div>:null}
 <p className="text-xs text-slate-500">Viser andel av undersøkte punkter, ikke prosent av hele parsellens areal. Ulike steder eller antall punkter blandes ikke. Fravær av erosjonstegn er ikke bevis på fravær av erosjon. Ingen automatisk effektvurdering.</p>
 </section>
 <BiodiversityPanel parcelId={parcel} year={year}/>
 <CircularFarmPanel parcelId={parcel} year={year}/>
 <SoilLabPanel parcelId={parcel} year={year}/>
 </section>
}
