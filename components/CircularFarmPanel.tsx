import React,{useEffect,useRef,useState} from 'react';
import {circularLabels,validCircular,madridDate,type CircularKind,type CircularEvent} from '../services/circularFarmMetrics';
import {fetchCircular,saveCircular} from '../services/circularFarmEvents';
const cls='w-full rounded-xl border border-white/10 bg-[#181818] p-3 text-white';
export default function CircularFarmPanel({parcelId,year}:{parcelId:string;year:number}){
 const [kind,setKind]=useState<CircularKind>('prunings_collected'),[revision,setRevision]=useState(0),[saving,setSaving]=useState(false),[retry,setRetry]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [data,setData]=useState<{key:string;result:Awaited<ReturnType<typeof fetchCircular>>}|null>(null),[loading,setLoading]=useState(false),[historyError,setHistoryError]=useState('');
 const pending=useRef<CircularEvent|null>(null),lock=useRef(false),formRef=useRef<HTMLFormElement>(null);
 const key=parcelId+':'+year+':'+revision;
 useEffect(()=>{let active=true;setData(null);setHistoryError('');setLoading(false);if(!parcelId)return;
 setLoading(true);fetchCircular(parcelId,year).then(result=>{if(active)setData({key,result})}).catch(()=>{if(active)setHistoryError('Historikken kunne ikke hentes.')}).finally(()=>{if(active)setLoading(false)});
 return()=>{active=false}},[key]);
 const result=data?.key===key?data.result:null;
 const events=result?.events?.rows.filter(o=>validCircular(o))??[];
 async function persist(){
 if(lock.current||!pending.current)return;
 lock.current=true;setSaving(true);setError('');setMessage('');
 try{await saveCircular(pending.current);pending.current=null;setRetry(false);formRef.current?.reset();setRevision(n=>n+1);setMessage('Hendelsen er lagret i driftsjournalen. Velg hendelsens kalenderår for å se den.')}
 catch(e){setRetry(true);setError(e instanceof Error?e.message:'Lagring kunne ikke bekreftes.')}
 finally{lock.current=false;setSaving(false)}
 }
 async function save(e:React.FormEvent<HTMLFormElement>){
 e.preventDefault();if(lock.current||pending.current)return;
 const f=new FormData(e.currentTarget),v=(k:string)=>String(f.get(k)||'').trim();
 const poultry=kind==='poultry_rotation',kg=v('kg');
 const o:CircularEvent={id:crypto.randomUUID(),parcel_id:parcelId,title:circularLabels[kind],event_type:'other',event_status:'completed',verified:true,date_precision:'exact',scope:'parcel',occurred_on:v('date'),source_kind:'regenerative_manual',description:v('notes')||null,circular_kind:kind,circular_material:poultry?null:v('material'),circular_kg:poultry||kg===''?null:Number(kg),circular_mass_basis:poultry||kg===''?null:v('basis') as CircularEvent['circular_mass_basis'],circular_start:poultry?v('start'):null,circular_birds:poultry?Number(v('birds')):null};
 if(!validCircular(o)){setError('Kontroller dato, materiale, mengde og målegrunnlag.');return}
 pending.current=o;await persist();
 }
 const field=(name:string,label:string,type='text',extra:React.InputHTMLAttributes<HTMLInputElement>={})=><label className="block text-sm">{label}<input className={cls} name={name} type={type} required {...extra}/></label>;
 return <section className="rounded-2xl border border-white/10 p-4 space-y-3">
 <h3 className="font-bold">Sirkulær gårdsdrift</h3>
 <p className="text-sm text-slate-400">Registrer utført materialhåndtering eller avsluttet hønserotasjon én gang i driftsjournalen. Faktisk gjødsling registreres i Cuaderno de campo, ikke her.</p>
 {error&&<p role="alert" className="text-red-300">{error}</p>}{message&&<p role="status" className="text-green-300">{message}</p>}
 <form ref={formRef} onSubmit={save}><fieldset disabled={!parcelId||saving||retry} className="space-y-3">
 <label className="block text-sm">Utført aktivitet<select className={cls} value={kind} onChange={e=>setKind(e.target.value as CircularKind)}>{Object.entries(circularLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 {field('date',kind==='poultry_rotation'?'Siste dag på parsellen':'Dato utført','date',{max:madridDate()})}
 {kind==='poultry_rotation'?<React.Fragment key="poultry">{field('start','Første dag på parsellen','date',{max:madridDate()})}{field('birds','Antall høns','number',{min:1,max:100000,step:1})}<p className="text-xs text-slate-400">Registrer en avsluttet periode med samme antall høns. Del opp dersom antallet endret seg. Ingen beregning av gjødselmengde eller næringsstoffer.</p></React.Fragment>:<React.Fragment key="material">{field('material','Materiale / parti-ID','text',{maxLength:150})}{field('kg','Mengde (kg), valgfritt','number',{required:false,min:0,max:100000000,step:'any'})}<label className="block text-sm">Mengdegrunnlag<select name="basis" className={cls} defaultValue=""><option value="">Velg dersom mengde er oppgitt</option><option value="measured">Veid</option><option value="estimated">Estimert</option></select></label><p className="text-xs text-slate-400">Tom mengde betyr ukjent. Oppgi materialets tilstand og parti i notatene. Innsamling, klargjøring og lagring er ikke tilførsel til jord.</p></React.Fragment>}
 <label className="block text-sm">Notater<textarea className={cls} name="notes" maxLength={4000}/></label>
 <button type="submit" className="w-full rounded-xl bg-green-500 text-black font-bold p-3 disabled:opacity-40">{saving?'Lagrer…':'Lagre utført hendelse'}</button>
 </fieldset></form>
 {retry&&<div className="space-y-2"><p className="text-sm text-amber-300">Uavklart registrering for parsell {pending.current?.parcel_id}. Nytt forsøk bruker identisk innhold.</p><button type="button" disabled={saving} onClick={()=>void persist()} className="rounded-xl bg-green-500 text-black font-bold p-3">Prøv samme lagring igjen</button><button type="button" disabled={saving} className="block text-sm underline" onClick={()=>{if(!lock.current&&window.confirm('Forsøket kan ha blitt lagret. Kontroller historikken før ny registrering. Avslutte?')){pending.current=null;setRetry(false);formRef.current?.reset();setError('');setRevision(n=>n+1)}}}>Avslutt uavklart forsøk</button></div>}
 <div className="flex items-center justify-between"><h4 className="font-bold">Historikk · {year}</h4><button type="button" disabled={!parcelId||loading} onClick={()=>setRevision(n=>n+1)} className="text-sm underline">Oppdater</button></div>
 {!parcelId?<p className="text-sm text-slate-400">Velg parsell ovenfor.</p>:loading?<p role="status">Henter historikk…</p>:historyError?<p role="alert" className="text-amber-300">{historyError}</p>:result?<div className="space-y-3">
 <h5 className="font-bold text-sm">Materialhåndtering og hønserotasjon</h5>
 {!result.events?<p role="alert" className="text-amber-300 text-sm">Driftsjournalen kunne ikke bekreftes.</p>:<><p className="text-xs text-slate-400">{result.events.rows.length} av {result.events.total} registreringer · {result.events.rows.length-events.length} utelatt. {result.events.total>result.events.rows.length?'Ufullstendig historikk.':''}</p>{!events.length?<p className="text-sm text-slate-400">Ingen kvalifiserte hendelser. Faktisk aktivitet er ukjent.</p>:events.map(o=><article key={o.id} className="border border-white/10 rounded-xl p-3 text-sm"><strong>{o.title}</strong><p>{o.occurred_on}</p><p>{o.circular_kind==='poultry_rotation'?o.circular_birds+' høns · '+o.circular_start+' til '+o.occurred_on:o.circular_material+' · '+(o.circular_kg===null?'ukjent mengde':o.circular_kg.toLocaleString('no-NO')+' kg · '+(o.circular_mass_basis==='measured'?'veid':'estimert'))}</p>{o.description&&<p className="text-xs text-slate-400 whitespace-pre-wrap">{o.description}</p>}</article>)}</>}
 <h5 className="font-bold text-sm">Registrert gjødsling · Cuaderno de campo</h5>
 {!result.applications?<p role="alert" className="text-amber-300 text-sm">Gjødselsjournalen kunne ikke bekreftes.</p>:<><p className="text-xs text-slate-400">{result.applications.rows.length} av {result.applications.total} registreringer. {result.applications.total>result.applications.rows.length?'Ufullstendig historikk.':''} Alle gjødseltyper vises; organisk opprinnelse er ikke automatisk klassifisert.</p>{!result.applications.rows.length?<p className="text-sm text-slate-400">Ingen registrerte gjødslinger.</p>:result.applications.rows.map(o=><div key={o.id} className="border-t border-white/10 pt-2 text-sm">{o.date} · {o.product_name} · {o.total_quantity==null||!o.quantity_unit?'mengde eller enhet ukjent':o.total_quantity+' '+o.quantity_unit}</div>)}</>}
 </div>:null}
 <p className="text-xs text-slate-500">Ingen summering på tvers av materialstadier: samme parti kan opptre flere ganger. Ingen automatisk næringsberegning, behandlingseffekt eller bekreftelse av lovlig gjødselbruk.</p>
 </section>
}
