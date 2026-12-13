import React,{useEffect,useState} from 'react';
import {supabase} from '../services/supabaseClient';
import {panelTotals,type Preference} from '../services/flavourPanel';

export default function FlavourPanel({canStart,onStart}:{canStart:boolean;onStart:(choice:Preference)=>void}){
  const [revision,reload]=useState(0);
  const [result,setResult]=useState<ReturnType<typeof panelTotals>|'loading'|'error'>('loading');
  useEffect(()=>{
    let active=true;
    async function read(){
      try {
        const {data,error}=await supabase.rpc('flavour_panel_totals');
        if(error) throw error;
        if(active) setResult(panelTotals(data));
      }catch{if(active)setResult('error');}
    }
    void read();
    return ()=>{active=false;};
  },[revision]);
  return <section className="space-y-3 rounded-xl bg-black/25 p-4" aria-label="Smakspanelet">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h4 className="font-bold text-white">Smakspanelet · Bordoliven</h4>
      <button type="button" className="text-sm text-green-300 underline py-2" disabled={result==='loading'} onClick={()=>{setResult('loading');reload(n=>n+1);}}>Oppdater</button>
    </div>
    <p role="status" className="text-sm text-slate-300">{result==='loading'?'Henter stemmer …':result==='error'?'Kunne ikke hente stemmene. Prøv å oppdatere.':result.total===0?'Ingen stemmer ennå.':result.total+' '+(result.total===1?'stemme':'stemmer')+' totalt. Samme person kan ha stemt flere ganger.'}</p>
    {typeof result==='object' && <>
      <div className="grid gap-3 sm:grid-cols-2">{result.results.map(({option,votes,percent})=>
        <div key={option.key} className="rounded-xl border border-white/10 p-3">
          <div className="flex justify-between gap-2 text-sm text-white"><strong>{option.name}</strong><span>{votes}{result.total>0?' · '+percent.toLocaleString('nb-NO',{maximumFractionDigits:1})+' %':''}</span></div>
          <div className="my-2 h-1.5 rounded bg-white/10"><div className="h-full rounded bg-amber-300" style={{width:percent+'%'}}/></div>
          <button type="button" className="py-2 text-sm text-green-300 disabled:text-slate-400" disabled={!canStart} onClick={()=>onStart(option)}>Lag utkast med {option.name.toLowerCase()} →</button>
        </div>)}</div>
      <p className="text-xs text-slate-300">{canStart?'Velg en smak for å fylle ut navn og smaksmål. Du velger sort og lagrer selv.':'Lagre eller tøm det påbegynte skjemaet før du starter en ny idé.'}</p>
    </>}
    <a className="inline-block text-sm text-amber-200 underline" href="https://www.donaanna.com/blogg/bordoliven-olivia-os#stem" target="_blank" rel="noopener noreferrer">Se avstemningen på Doña Anna ↗</a>
  </section>;
}
