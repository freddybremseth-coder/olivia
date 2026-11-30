import React,{useState} from 'react';
import {LineChart,Line,XAxis,YAxis,Tooltip,ResponsiveContainer,CartesianGrid} from 'recharts';
import {buildJournalEntry,comparableMeasurements,phIncreased,unresolvedJournalDeviations,type JournalEntry,type JournalInput,type SaltBasis} from '../services/tableOliveJournal';
const input='w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white';
const localTime=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
const empty=():JournalInput=>({at:localTime(),point:'',method:'',kind:'measurement',ph:'',salt:'',saltBasis:'',temperature:'',note:'',resolves:'',documentRef:''});
const dateLabel=(v:string)=>new Date(v).toLocaleString('nb-NO',{timeZone:'Europe/Madrid',dateStyle:'short',timeStyle:'short'});
const saltLabel=(v?:SaltBasis)=>v==='mass_percent'?'% m/m':v==='g_per_l'?'g/L':'';
export default function TableOliveJournalPanel({rows,harvestDate,onAdd,disabled}:{rows:JournalEntry[];harvestDate:string;onAdd:(r:JournalEntry)=>void;disabled:boolean}){
 const [form,setForm]=useState<JournalInput>(empty),[error,setError]=useState(''),[group,setGroup]=useState('');
 const field=<K extends keyof JournalInput,>(k:K,v:JournalInput[K])=>setForm(p=>({...p,[k]:v}));
 const open=unresolvedJournalDeviations(rows);
 const groups=Array.from(new Map(rows.filter(r=>r.kind==='measurement').map(r=>[JSON.stringify([r.point,r.method]),[r.point,r.method]])).entries());
 const selected=groups.find(([id])=>id===group)||groups[0];
 const series=selected?comparableMeasurements(rows,selected[1][0],selected[1][1]):[];
 const plot=(key:'ph'|'salt'|'temperature',label:string,basis?:SaltBasis)=>{
  const data=series.filter(r=>typeof r[key]==='number'&&Number.isFinite(r[key])&&(!basis||r.saltBasis===basis)).map(r=>({time:Date.parse(r.at),value:r[key]}));
  if(!data.length)return null;
  return <div key={label} className="min-w-0 rounded-xl border border-white/10 p-2"><p className="text-xs text-slate-300 mb-2">{label} · {data.length} målinger</p><div className="h-40"><ResponsiveContainer width="100%" height="100%"><LineChart data={data}><CartesianGrid stroke="#334155" strokeDasharray="3 3"/><XAxis dataKey="time" type="number" domain={['dataMin','dataMax']} tickFormatter={v=>new Date(v).toLocaleDateString('nb-NO',{timeZone:'Europe/Madrid'})} tick={{fontSize:10,fill:'#94a3b8'}}/><YAxis tick={{fontSize:10,fill:'#94a3b8'}} domain={['auto','auto']}/><Tooltip labelFormatter={v=>dateLabel(new Date(Number(v)).toISOString())}/><Line dataKey="value" name={label} stroke="#a78bfa" dot={true} isAnimationActive={false}/></LineChart></ResponsiveContainer></div></div>;
 };
 const add=()=>{setError('');try{onAdd(buildJournalEntry(form,rows,harvestDate));setForm({...empty(),point:form.point,method:form.method});}catch(e){setError(e instanceof Error?e.message:'Kunne ikke registrere hendelsen.');}};
 return <section className="mt-4 rounded-2xl border border-purple-500/25 bg-purple-500/[0.04] p-4 space-y-3">
  <h4 className="font-black text-white">Fermenteringsjournal · faktiske målinger og avvik</h4>
  <p className="text-xs text-slate-400">Registrer prøvetid, metode og prøvepunkt. Historikken viser rådata, ikke en sikkerhetsklassifisering. Tid registreres i enhetens lokale tid; visning er spansk fastlandstid. Bruk godkjent SOP, kalibrert utstyr og avviksrutine.</p>
  <p className={open.length?'text-sm text-amber-200':'text-sm text-slate-400'}>{open.length?open.length+' uavklarte journalavvik – sperr partiet fysisk og vurder med mattrygghetsansvarlig.':'Ingen åpne avvik registrert i journalen. Dette er ikke bevis på trygghet.'}</p>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="text-xs text-slate-400">Hendelse<select className={input} value={form.kind} onChange={e=>field('kind',e.target.value as JournalInput['kind'])}><option value="measurement">Måling</option><option value="deviation">Avvik / mistanke</option><option value="resolution">Dokumentert avviksbehandling</option></select></label>
   <label className="text-xs text-slate-400">Faktisk tidspunkt<input type="datetime-local" className={input} value={form.at} onChange={e=>field('at',e.target.value)}/></label>
   {form.kind==='resolution'&&<label className="text-xs text-slate-400 sm:col-span-2">Åpent avvik<select className={input} value={form.resolves} onChange={e=>{const target=open.find(r=>r.id===e.target.value);setForm(p=>({...p,resolves:e.target.value,point:target?.point||p.point}));}}><option value="">Velg avvik</option>{open.map(r=><option key={r.id} value={r.id}>{dateLabel(r.at)} · {r.point} · {r.note.slice(0,80)}</option>)}</select></label>}
   <label className="text-xs text-slate-400">Prøvepunkt / beholder<input maxLength={100} className={input} value={form.point} onChange={e=>field('point',e.target.value)} placeholder="Tank A / lake"/></label>
   <label className="text-xs text-slate-400">Målemetode / utstyr<input maxLength={150} className={input} value={form.method} onChange={e=>field('method',e.target.value)} placeholder="Metode og kalibreringsreferanse"/></label>
   {form.kind==='measurement'&&<><label className="text-xs text-slate-400">pH<input type="number" step="0.01" min="0" max="14" className={input} value={form.ph} onChange={e=>field('ph',e.target.value)}/></label><label className="text-xs text-slate-400">Temperatur °C<input type="number" step="0.1" className={input} value={form.temperature} onChange={e=>field('temperature',e.target.value)}/></label><label className="text-xs text-slate-400">Målt salt<input type="number" step="0.01" min="0" className={input} value={form.salt} onChange={e=>field('salt',e.target.value)}/></label><label className="text-xs text-slate-400">Saltenhet<select className={input} value={form.saltBasis} onChange={e=>field('saltBasis',e.target.value as SaltBasis|'')}><option value="">Velg enhet</option><option value="mass_percent">% m/m</option><option value="g_per_l">g/L</option></select></label></>}
   <label className="text-xs text-slate-400 sm:col-span-2">Dokumentreferanse (ingen personopplysninger)<input maxLength={150} className={input} value={form.documentRef} onChange={e=>field('documentRef',e.target.value)}/></label>
   <label className="text-xs text-slate-400 sm:col-span-2">Observasjon / avviksbehandling<textarea maxLength={1000} className={input} value={form.note} onChange={e=>field('note',e.target.value)}/></label>
  </div>
  {error&&<p role="alert" className="text-xs text-red-300">{error}</p>}
  <button type="button" disabled={disabled} onClick={add} className="rounded-xl bg-purple-400 px-4 py-2 text-black text-sm font-bold disabled:opacity-50">Legg til i journalutkast</button>
  <p className="text-xs text-slate-400">Trykk «Lagre journal og dokumentasjon» nedenfor for å lagre på batchen uten å endre produksjonssteg.</p>
  {selected&&<><label className="block text-xs text-slate-400">Måleserie (samme prøvepunkt og metode)<select className={input} value={selected[0]} onChange={e=>setGroup(e.target.value)}>{groups.map(([id,g])=><option key={id} value={id}>{g.join(' · ')}</option>)}</select></label>
  {phIncreased(series)&&<p className="text-xs text-amber-200">Siste sammenlignbare pH er høyere enn forrige. Vurder måleusikkerhet, prosessfase og gjeldende SOP; registrer avvik ved behov. Dette er ikke en diagnose.</p>}
  <div className="grid gap-2 sm:grid-cols-2">{plot('ph','pH')}{plot('temperature','Temperatur °C')}{plot('salt','Salt % m/m','mass_percent')}{plot('salt','Salt g/L','g_per_l')}</div></>}
  <details className="rounded-xl border border-white/10 p-3" open={rows.length<=5}><summary className="cursor-pointer text-sm font-bold text-white">Journalhistorikk · {rows.length} hendelser</summary>{[...rows].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)).map(r=><article key={r.id} className="border-t border-white/10 mt-2 pt-2 text-xs text-slate-300"><p className="font-bold">{dateLabel(r.at)} · {r.point} · {r.kind==='measurement'?'Måling':r.kind==='deviation'?'Avvik':'Avviksbehandling'}</p><p>{r.method} {r.ph!==undefined?' · pH '+r.ph:''}{r.salt!==undefined?' · salt '+r.salt+' '+saltLabel(r.saltBasis):''}{r.temperature!==undefined?' · '+r.temperature+' °C':''}</p><p className="whitespace-pre-wrap">{r.note}</p>{r.documentRef&&<p>Dokument: {r.documentRef}</p>}{r.resolves&&<p>Avviks-ID: {r.resolves}</p>}<p className="text-slate-500">Registrert {dateLabel(r.recordedAt)} · {r.id.slice(-8)}</p></article>)}</details>
 </section>;
}
