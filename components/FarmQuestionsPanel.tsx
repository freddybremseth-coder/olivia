import React,{useEffect,useRef,useState} from 'react';
import { CheckCircle2, HelpCircle, Loader2, MessageSquareText, RefreshCcw, X, Camera, ImagePlus } from 'lucide-react';
import {
  answerFarmQuestion,
  dismissFarmQuestion,
  fetchOpenFarmQuestions,
  fetchOpenFarmQuestionById,
  type FarmAgentType,
  type FarmQuestion,
} from '../services/farmIntelligence';

import { prepareQuestionPhotos,saveQuestionPhotoAnswer,type QuestionPhoto } from '../services/questionPhotoAnswers';

function priorityClass(priority:string){
  if(priority==='critical')return'border-red-500/30 bg-red-500/10 text-red-300';
  if(priority==='high')return'border-amber-400/30 bg-amber-400/10 text-amber-200';
  if(priority==='medium')return'border-blue-500/25 bg-blue-500/10 text-blue-200';
  return'border-white/10 bg-white/5 text-slate-300';
}

const FarmQuestionsPanel:React.FC<{
  questionId?:string;
  parcelId?:string;
  agentType?:FarmAgentType;
  title?:string;
  compact?:boolean;
  onAnswered?:()=>void;
}>=({questionId,parcelId,agentType,title='Olivia trenger svar',compact=false,onAnswered})=>{
  const[rows,setRows]=useState<FarmQuestion[]>([]);
  const[answers,setAnswers]=useState<Record<string,string>>({});
  const[loading,setLoading]=useState(true);
  const[saving,setSaving]=useState('');
  const[error,setError]=useState('');
  const[notice,setNotice]=useState('');
  const [photos,setPhotos]=useState<Record<string,QuestionPhoto[]>>({});
  const batches=useRef<Record<string,string>>({});
  const writeLock=useRef(false);
  const requestId=useRef(0);

  const load=async()=>{
    const id=++requestId.current;
    setLoading(true);setError('');
    try{
      const selected=questionId?await fetchOpenFarmQuestionById(questionId):null;
      const next=questionId?(selected?[selected]:[]):await fetchOpenFarmQuestions({parcelId,agentType,limit:compact?5:25});
      if(id===requestId.current)setRows(next);
    }catch(e:any){if(id===requestId.current){setRows([]);setError(e?.message||'Kunne ikke hente spørsmål.');}}
    finally{if(id===requestId.current)setLoading(false);}
  };
  useEffect(()=>{void load();return()=>{requestId.current++;};},[questionId,parcelId,agentType,compact]);

  const addPhotos=(id:string,files:File[])=>{
    if(!files.length||writeLock.current)return;
    setError('');
    try{
      const current=photos[id]||[];
      if(current.length+files.length>5)throw new Error('Du kan legge ved opptil 5 bilder per spørsmål.');
      if(current.some(p=>p.uploadedPath))throw new Error('Fullfør påbegynt bildesvar før du endrer vedlegg.');
      const next=prepareQuestionPhotos(files);
      if(!batches.current[id])batches.current[id]=crypto.randomUUID();
      setPhotos(prev=>({...prev,[id]:[...current,...next]}));
    }catch(e:any){setError(e?.message||'Kunne ikke velge bilder.');}
  };
  const submitPhotos=async(row:FarmQuestion)=>{
    if(writeLock.current||!photos[row.id]?.length)return;
    writeLock.current=true;setSaving(row.id);setError('');setNotice('');
    try{
      await saveQuestionPhotoAnswer(row.id,answers[row.id]||'',photos[row.id],batches.current[row.id]);
      setPhotos(prev=>({...prev,[row.id]:[]}));
      delete batches.current[row.id];
      setAnswers(prev=>({...prev,[row.id]:''}));
      setNotice('Bildene er lagret som dokumentasjon. Innholdet avventer faglig vurdering.');
      await load();onAnswered?.();
    }catch(e:any){setError(e?.message||'Bildesvaret er ikke bekreftet. Forsøk samme bilder igjen.');}
    finally{writeLock.current=false;setSaving('');}
  };

  const answer=async(row:FarmQuestion,value?:string)=>{
    const text=(value??answers[row.id]??'').trim();
    if(!text||writeLock.current||photos[row.id]?.length)return;
    writeLock.current=true;setSaving(row.id);setError('');setNotice('');
    try{
      await answerFarmQuestion(row.id,text);
      setAnswers(prev=>({...prev,[row.id]:''}));
      setNotice('Svaret er lagret.');
      await load();
      onAnswered?.();
    }catch(e:any){setError(e?.message||'Kunne ikke bekrefte at svaret ble lagret. Oppdater listen før du forsøker igjen.');}
    finally{writeLock.current=false;setSaving('');}
  };

  const dismiss=async(id:string)=>{
    if(writeLock.current||photos[id]?.length)return;
    writeLock.current=true;setSaving(id);setError('');setNotice('');
    try{await dismissFarmQuestion(id);setNotice('Spørsmålet er lukket.');await load();onAnswered?.();}
    catch(e:any){setError(e?.message||'Kunne ikke lukke spørsmålet.');}
    finally{writeLock.current=false;setSaving('');}
  };

  if(!questionId&&!loading&&!rows.length&&!error&&!notice){
    return <div className="rounded-2xl border border-green-500/15 bg-green-500/[0.04] p-4 flex items-center gap-3"><CheckCircle2 size={18} className="text-green-400"/><div><p className="text-sm font-bold text-white">Ingen åpne spørsmål</p><p className="text-xs text-slate-500 mt-1">Olivia har ikke registrert noe den trenger avklaring på i denne konteksten.</p></div></div>;
  }

  return <div className="glass rounded-[2rem] border border-blue-500/20 bg-blue-500/[0.04] p-5">
    <div className="flex items-start justify-between gap-3">
      <div><p className="text-[10px] uppercase tracking-widest font-black text-blue-300">Læringssløyfe</p><h3 className="text-lg font-black text-white mt-1 flex items-center gap-2"><HelpCircle size={18}/>{title}</h3><p className="text-xs text-slate-500 mt-1">Når Olivia er usikker, spør den i stedet for å gjette. Tekstsvar kan lagres som bekreftet kunnskap. Bilder lagres som dokumentasjon til faglig vurdering.</p></div>
      <button onClick={load} disabled={loading||!!saving} className="p-2 rounded-xl border border-white/10 bg-white/5 text-blue-300 disabled:opacity-40">{loading?<Loader2 size={15} className="animate-spin"/>:<RefreshCcw size={15}/>}</button>
    </div>
    {loading&&<p role="status" className="text-sm text-slate-400 mt-3">Henter spørsmål …</p>}
    {notice&&<p role="status" className="text-sm text-green-300 mt-3">{notice}</p>}
    {!loading&&!rows.length&&!error&&!notice&&<p className="text-sm text-slate-400 mt-3">{questionId?'Spørsmålet er ikke lenger åpent. Oppdater Min arbeidsdag.':'Ingen åpne spørsmål.'}</p>}
    {error&&<div className="mt-3 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-200">{error}</div>}
    <div className="space-y-3 mt-4">
      {rows.map(row=><div key={row.id} className="rounded-2xl border border-white/10 bg-black/20 p-4">
        <div className="flex flex-wrap gap-2 items-center"><span className={'rounded-full border px-2 py-0.5 text-[9px] font-black '+priorityClass(row.priority)}>{row.priority==='critical'?'Kritisk':row.priority==='high'?'Høy':row.priority==='medium'?'Middels':'Lav'}</span>{row.agent_type&&<span className="text-[9px] uppercase tracking-widest text-slate-600">{String(row.agent_type).replaceAll('_',' ')}</span>}</div>
        <p className="text-sm font-bold text-white mt-2">{row.question}</p>
        {row.reason&&<p className="text-xs text-slate-500 mt-2">{row.reason}</p>}
        {Array.isArray(row.suggested_choices)&&row.suggested_choices.length>0&&<div className="flex flex-wrap gap-2 mt-3">{row.suggested_choices.map((choice:any)=><button key={String(choice)} disabled={!!saving||loading||!!photos[row.id]?.length} onClick={()=>answer(row,String(choice))} className="rounded-xl border border-blue-500/20 bg-blue-500/10 px-3 py-2 text-xs font-bold text-blue-200 hover:bg-blue-500/20">{String(choice)}</button>)}</div>}
        <div className="mt-4 rounded-xl border border-blue-500/20 bg-blue-500/[0.04] p-3">
          <p className="text-sm font-bold text-white">Legg ved bilder</p>
          <p className="text-xs text-slate-400 mt-1">Ta et bilde eller velg opptil 5 bilder, maks 20 MB hver. Bildene knyttes til dette spørsmålet og eventuell parsell. Kommentar er valgfri.</p>
          <div className="flex flex-wrap gap-2 mt-3">
            <label className="cursor-pointer rounded-xl bg-white/10 border border-white/10 px-3 py-3 text-xs font-bold text-white flex gap-2 items-center"><Camera size={17}/> Ta bilde<input type="file" accept="image/*" capture="environment" className="sr-only" disabled={!!saving||loading||(photos[row.id]?.length||0)>=5||!!photos[row.id]?.some(p=>p.uploadedPath)} onChange={e=>{addPhotos(row.id,Array.from(e.target.files||[]));e.target.value='';}}/></label>
            <label className="cursor-pointer rounded-xl bg-white/10 border border-white/10 px-3 py-3 text-xs font-bold text-white flex gap-2 items-center"><ImagePlus size={17}/> Velg bilder<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" multiple className="sr-only" disabled={!!saving||loading||(photos[row.id]?.length||0)>=5||!!photos[row.id]?.some(p=>p.uploadedPath)} onChange={e=>{addPhotos(row.id,Array.from(e.target.files||[]));e.target.value='';}}/></label>
          </div>
          {!!photos[row.id]?.length&&<div className="mt-3 space-y-2">{photos[row.id].map(p=><div key={p.key} className="flex items-center justify-between gap-2 text-xs text-slate-300"><span className="break-all">{p.file.name}{p.uploadedPath?' · lastet opp':''}</span><button type="button" aria-label={'Fjern '+p.file.name} disabled={!!saving||photos[row.id].some(x=>x.uploadedPath)} className="p-2 disabled:opacity-40" onClick={()=>setPhotos(prev=>({...prev,[row.id]:prev[row.id].filter(x=>x.key!==p.key)}))}><X size={15}/></button></div>)}</div>}
        </div>
        <div className="flex flex-col md:flex-row gap-2 mt-3">
          <input aria-label="Svar på Olivias spørsmål" disabled={!!saving||loading} value={answers[row.id]||''} onChange={e=>setAnswers(prev=>({...prev,[row.id]:e.target.value}))} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();if(!photos[row.id]?.length)answer(row);}}} placeholder={photos[row.id]?.length?"Valgfri kommentar til bildene...":"Skriv svaret..."} className="flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500/40"/>
          <button onClick={()=>photos[row.id]?.length?submitPhotos(row):answer(row)} disabled={!!saving||loading||(!photos[row.id]?.length&&!(answers[row.id]||'').trim())} className="rounded-xl bg-blue-400 px-4 py-2.5 text-xs font-black text-black disabled:opacity-40 flex items-center justify-center gap-2">{saving===row.id?<Loader2 size={14} className="animate-spin"/>:<MessageSquareText size={14}/>}{photos[row.id]?.length?"Lagre bildesvar":"Svar"}</button>
          <button onClick={()=>dismiss(row.id)} disabled={!!saving||loading||!!photos[row.id]?.length} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs text-slate-400 flex items-center justify-center gap-1"><X size={13}/>Ikke relevant</button>
        </div>
      </div>)}
    </div>
  </div>;
};

export default FarmQuestionsPanel;
