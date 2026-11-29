import React,{useMemo,useState} from 'react';
import {BookOpen,Search,ExternalLink} from 'lucide-react';
import OliveResearchPanel from './OliveResearchPanel';
import OliveReferenceReviewPanel from './OliveReferenceReviewPanel';
import {OLIVE_LIBRARY_VERSION,OLIVE_REFERENCES,OLIVE_SOURCES,type OliveTopic} from '../services/oliveKnowledgeLibrary';
const labels:Record<OliveTopic,string>={biologi:'Oliventreets biologi',sorter:'Sorter og identifikasjon',beskjæring:'Beskjæring og fornyelse',vann:'Vann og tørke',jord:'Jord og næring',plantehelse:'Plantehelse',økologi:'Økologisk drift',høsting:'Høsting',olje:'Olivenolje og kvalitet',bordoliven:'Bordoliven og mattrygghet',økonomi:'Økonomi og marked',drift:'Gårdsdrift og læring'};
export default function OliveKnowledgePanel(){
 const [topic,setTopic]=useState<OliveTopic|'all'>('all');
 const [search,setSearch]=useState('');
 const [reviewRevision,setReviewRevision]=useState(0);
 const rows=useMemo(()=>{
   const term=search.trim().toLocaleLowerCase('nb-NO');
   return OLIVE_REFERENCES.filter(r=>(topic==='all'||r.topic===topic)&&(!term||[r.title,r.principle,r.check,labels[r.topic],...r.sources].join(' ').toLocaleLowerCase('nb-NO').includes(term)));
 },[topic,search]);
 return <section className="rounded-[2rem] border border-green-500/20 bg-green-500/[0.03] p-4 sm:p-6 space-y-4">
  <header className="flex items-start gap-3"><BookOpen size={24} className="text-green-300 shrink-0"/><div><h3 className="text-xl font-black text-white">Olivias fagbibliotek</h3><p className="text-sm text-slate-400 mt-1">{OLIVE_REFERENCES.length} fagpunkter · {Object.keys(labels).length} emner · {Object.keys(OLIVE_SOURCES).length} kildehenvisninger · versjon {OLIVE_LIBRARY_VERSION}</p><p className="text-xs text-slate-400 mt-2">Rådgiverne får relevante fagpunkter ved analyse, også uten valgt parsell. Biblioteket er redaksjonelt referansemateriale, adskilt fra gårdens egne bekreftede data. Ikke en løpende kontroll av regler, lokale varsler eller produkter.</p></div></header>
  <OliveResearchPanel onCandidateSaved={()=>setReviewRevision(v=>v+1)}/>
  <OliveReferenceReviewPanel revision={reviewRevision}/>
  <div className="grid gap-2 sm:grid-cols-2"><label className="flex gap-2 items-center rounded-xl border border-white/10 bg-black/30 px-3"><Search size={16} className="text-slate-400"/><input className="w-full bg-transparent py-3 text-white outline-none text-sm" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Søk f.eks. repilo, vann eller polyfenoler" aria-label="Søk i fagbiblioteket"/></label><select className="rounded-xl border border-white/10 bg-[#151915] px-3 py-3 text-sm text-white" aria-label="Velg fagområde" value={topic} onChange={e=>setTopic(e.target.value as OliveTopic|'all')}><option value="all">Alle fagområder</option>{Object.entries(labels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>
  <p className="text-xs text-slate-400">{rows.length} av {OLIVE_REFERENCES.length} fagpunkter</p>
  <div className="space-y-2">{rows.map(row=><details key={row.id} className="rounded-xl border border-white/10 bg-black/20 p-3"><summary className="cursor-pointer text-sm font-bold text-white">{row.title} <span className="ml-1 text-[10px] font-normal text-slate-400">{labels[row.topic]} · {row.id}</span></summary><p className="text-sm text-slate-200 mt-3">{row.principle}</p><p className="text-sm text-green-200 mt-2"><b>Kontroller:</b> {row.check}</p><div className="mt-3 space-y-1">{row.sources.length?row.sources.map(id=><a key={id} href={OLIVE_SOURCES[id].url} target="_blank" rel="noreferrer" className="flex gap-1 items-start text-xs text-blue-300 underline"><ExternalLink size={12} className="shrink-0"/><span>{OLIVE_SOURCES[id].title}{OLIVE_SOURCES[id].kind==='live_check'?' · gjeldende versjon må kontrolleres':''}</span></a>):<p className="text-xs text-slate-400">Olivia arbeidsregel · ikke ekstern fagkilde.</p>}</div></details>)}</div>
  {!rows.length&&<p className="text-sm text-slate-400">Ingen treff. Prøv et annet søkeord eller fagområde.</p>}
 </section>;
}
