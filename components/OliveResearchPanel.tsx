import React,{useEffect,useRef,useState} from 'react';
import {RESEARCH_TOPICS,type ResearchTopic,type ResearchRecord} from '../services/oliveResearchFeed';
import {submitOliveReference} from '../services/oliveReferenceReviews';
import {ExternalLink,RefreshCcw,BookOpen} from 'lucide-react';
const authority=[
 {title:'CAECV · Normativa',url:'https://www.caecv.com/normativa/',detail:'Økologisk regelverk, QNT og innsatsmidler. Kontroller gjeldende utgave.'},
 {title:'CAECV · Producción vegetal',url:'https://www.caecv.com/produccion-vegetal/',detail:'Skjemaer og produksjonsregister.'},
 {title:'Generalitat Valenciana · Boletín de avisos',url:'https://portalagrari.gva.es/es/agricultura/boletin-de-avisos',detail:'Lokal plantehelsevarsling. Åpne og les aktuell utgave; ingen automatisk sonekontroll.'},
 {title:'MAPA · Preparatregister',url:'https://servicio.mapa.gob.es/regfiweb',detail:'Kontroller produkt, kultur, bruksområde og gyldighet.'},
 {title:'IFAPA · Vanning under knapp nedbør (2023)',url:'https://www.juntadeandalucia.es/agriculturaypesca/ifapa/servifapa/registro-servifapa/7257cf50-7f90-4212-b8e8-adbf02e922c2',detail:'Historisk faglig veiledning fra Andalucía, ikke lokal vanningsordre.'},
 {title:'International Olive Council',url:'https://www.internationaloliveoil.org/publications/',detail:'Fagpublikasjoner og standarder.'},
];
type Feed={topic:ResearchTopic;fetchedAt:string;hitCount:number;records:ResearchRecord[]};
export default function OliveResearchPanel({onCandidateSaved}:{onCandidateSaved?:()=>void}){
 const [topic,setTopic]=useState<ResearchTopic>('water');
 const [expanded,setExpanded]=useState(false);
 const [feed,setFeed]=useState<Feed|null>(null);
 const [error,setError]=useState('');
 const [loading,setLoading]=useState(false);
 const sequence=useRef(0);
 const saveLock=useRef(false);
 const [saving,setSaving]=useState(''),[saveNotice,setSaveNotice]=useState('');
 async function saveCandidate(record:ResearchRecord,t:ResearchTopic){
  if(saveLock.current)return;
  saveLock.current=true;setSaving(record.id);setSaveNotice('');
  try{const row=await submitOliveReference({url:record.url,title:record.title,topic:t,date:record.date});setSaveNotice(row.status==='pending'?'Kilden ligger nå til faglig vurdering.':'Kilden er allerede registrert og vurdert.');onCandidateSaved?.();}
  catch(e){setSaveNotice(e instanceof Error?e.message:'Registreringen kunne ikke bekreftes.');}
  finally{saveLock.current=false;setSaving('');}
 }
 async function load(t:ResearchTopic){
  const id=++sequence.current;setLoading(true);setError('');setFeed(null);
  try{
   const res=await fetch('/api/research/olive?topic='+encodeURIComponent(t));
   const data=await res.json();
   if(!res.ok||data.topic!==t||!Array.isArray(data.records)||!data.fetchedAt)throw new Error(data.error||'Ugyldig svar fra forskningskilden');
   if(id===sequence.current)setFeed(data);
  }catch(e){if(id===sequence.current)setError(e instanceof Error?e.message:'Forskningskilden er utilgjengelig');}
  finally{if(id===sequence.current)setLoading(false);}
 }
 useEffect(()=>{if(expanded)void load(topic);return()=>{sequence.current++;};},[expanded,topic]);
 return <section className="rounded-2xl border border-cyan-500/20 bg-cyan-500/[0.03] p-4 space-y-3">
 <div className="flex items-start gap-3"><BookOpen size={22} className="text-cyan-300 shrink-0"/><div><h3 className="font-bold text-white">Forskning og myndighetsvarsler</h3><p className="text-xs text-slate-400 mt-1">Nye publikasjoner er kandidater til faglig vurdering. De endrer ikke Olivias råd eller gårdsdata automatisk.</p></div></div>
 <button type="button" className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-cyan-200 font-bold" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Lukk forskningsoversikt':'Åpne forskningsoversikt'}</button>
 {expanded&&<div className="space-y-4">
 <div className="flex gap-2"><select aria-label="Forskningsemne" value={topic} onChange={e=>setTopic(e.target.value as ResearchTopic)} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-slate-900 p-3 text-white text-sm">{Object.entries(RESEARCH_TOPICS).map(([id,t])=><option key={id} value={id}>{t.label}</option>)}</select><button type="button" disabled={loading} onClick={()=>void load(topic)} aria-label="Oppdater forskning" className="p-3 rounded-xl border border-white/10 disabled:opacity-40"><RefreshCcw size={18}/></button></div>
 <p className="text-xs text-slate-400">Europe PMC · bibliografisk søk siste to år. Treff er ikke nødvendigvis fagfellevurdert, relevante for Alicante eller kvalitetssikret. Datoer kan være beregnet av kilden.</p>
 {loading&&<p role="status" className="text-sm text-slate-400">Henter publikasjoner …</p>}
 {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}
 {saveNotice&&<p role="status" className="text-xs text-cyan-200">{saveNotice}</p>}
 {feed&&<div className="space-y-2"><p className="text-xs text-slate-400">Kilden returnerte {feed.hitCount} treff · viser {feed.records.length} · hentet {new Date(feed.fetchedAt).toLocaleString('nb-NO',{timeZone:'Europe/Madrid'})}</p>{feed.records.map(r=><article key={r.id} className="rounded-xl border border-white/10 p-3"><p className="text-xs text-amber-200">Ikke faglig vurdert{r.preprint?' · preprint':''}</p><a href={r.url} target="_blank" rel="noreferrer" className="block text-sm font-bold text-white mt-1 underline">{r.title}</a><p className="text-xs text-slate-400 mt-1">{[r.date||'Ukjent dato',r.journal,r.publicationType].filter(Boolean).join(' · ')}</p>{r.authors&&<p className="text-xs text-slate-400 mt-1">{r.authors}</p>}<button type="button" className="mt-3 rounded-xl border border-cyan-500/30 px-3 py-2 text-xs font-bold text-cyan-200 disabled:opacity-40" disabled={!!saving} onClick={()=>void saveCandidate(r,feed.topic)}>{saving===r.id?'Registrerer …':'Legg til faglig vurdering'}</button></article>)}{!feed.records.length&&<p className="text-sm text-slate-400">Ingen visbare treff for dette søket.</p>}</div>}
 <a href="https://europepmc.org/" target="_blank" rel="noreferrer" className="text-xs text-blue-300 underline">Søk direkte i Europe PMC</a>
 </div>}
 <details className="rounded-xl border border-white/10 p-3"><summary className="cursor-pointer font-bold text-sm text-white">Offisielle kilder · kontroller gjeldende informasjon</summary><div className="space-y-3 mt-3">{authority.map(a=><div key={a.url}><a href={a.url} target="_blank" rel="noreferrer" className="text-sm text-blue-300 underline inline-flex gap-1 items-center"><ExternalLink size={13}/>{a.title}</a><p className="text-xs text-slate-400 mt-1">{a.detail}</p></div>)}</div></details>
 </section>;
}
