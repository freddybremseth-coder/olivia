import React,{useEffect,useRef,useState} from 'react';
import {supabase} from '../services/supabaseClient';
import {assertLegacyMediaAdmin,prepareLegacyCopyPlan,copyLegacyMedia} from '../services/legacyMediaCopyData';
import type {CopyPlan} from '../services/legacyMediaCopy';
import {fieldSessionGate} from '../services/fieldSessionSafety';
import {useInvestmentDraftGuard} from '../services/investmentDraftGuard';
export default function LegacyMediaCopyPanel(){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[approved,setApproved]=useState(false),[progress,setProgress]=useState(0);
 const [plan,setPlan]=useState<CopyPlan|null>(null),[message,setMessage]=useState(''),[error,setError]=useState('');
 const lock=useRef(false),mounted=useRef(false),revision=useRef(0),account=useRef('');
 useInvestmentDraftGuard(false,busy,false);
 useEffect(()=>{
  mounted.current=true;
  const {data:sub}=supabase.auth.onAuthStateChange((event,session)=>{
   const next=session?.user.id??'';
   if(event==='SIGNED_OUT'||!next||(account.current&&next!==account.current)){
    revision.current++;setPlan(null);setApproved(false);setProgress(0);setMessage('');
   }
   account.current=next;
  });
  return()=>{mounted.current=false;revision.current++;sub.subscription.unsubscribe();};
 },[]);
 const run=async(copy:boolean)=>{
  if(lock.current||(copy&&(!approved||!plan)))return;
  let release:()=>void;
  try{release=fieldSessionGate.beginActivity();}catch{setError('Utlogging pågår.');return;}
  lock.current=true;setBusy(true);setError('');setMessage('');setProgress(0);setApproved(false);
  const ticket=revision.current;
  const active=()=>mounted.current&&revision.current===ticket;
  try{
   if(copy&&plan){
    const result=await copyLegacyMedia(plan,true,active,n=>{if(active())setProgress(n);});
    if(active())setMessage(result.verified+' private kopier verifisert mot originalene. '+result.referenceCount+' gamle referanser og alle originalfiler er uendret.');
   }else{
    setPlan(null);
    const id=await assertLegacyMediaAdmin();
    const next=await prepareLegacyCopyPlan(id,active);
    if(active())setPlan(next);
   }
  }catch(e){if(active())setError((e instanceof Error?e.message:'Operasjonen mislyktes.')+' Originalene er ikke flyttet. Eventuelle delkopier beholdes; ny kartlegging og kopiering kan gjenopptas.');}
  finally{release();lock.current=false;if(mounted.current)setBusy(false);}
 };
 return <section className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
  <button className="font-bold text-white w-full text-left" disabled={busy} onClick={()=>{setOpen(v=>!v);setApproved(false);setPlan(null);setMessage('');setError('');}}>Bildepersonvern · eldre gårdsbilder {open?'−':'+'}</button>
  {open&&<>
   <p className="text-sm text-slate-400">Kun superadministrator. Kartlegg de 15 eldre bildene og 30 referansene. Kopier til privat lager og kontroller SHA-256 og filstørrelse. Originalene og gamle offentlige lenker beholdes. Ingen AI-analyse.</p>
   <button disabled={busy} className="rounded-xl border border-white/20 px-4 py-2 text-sm text-white disabled:opacity-40" onClick={()=>void run(false)}>Kartlegg og kontroller originaler</button>
   {plan&&<div className="space-y-3">
    <p className="text-sm text-slate-300">{plan.items.length} originaler / {plan.items.reduce((sum,item)=>sum+item.refs.length,0)} referanser kontrollert. {Math.round(plan.items.reduce((sum,item)=>sum+item.size,0)/1024)} KiB.</p>
    <label className="flex items-start gap-2 text-sm text-slate-300"><input type="checkbox" checked={approved} disabled={busy} onChange={e=>setApproved(e.target.checked)}/> Jeg godkjenner verifisert kopiering til privat gårdslager. Ingen eksisterende data slettes eller endres.</label>
    <button disabled={busy||!approved} className="rounded-xl bg-green-500 px-4 py-2 text-sm font-bold text-black disabled:opacity-40" onClick={()=>void run(true)}>Kopier og verifiser</button>
   </div>}
   {busy&&<p role="status" className="text-sm text-slate-300">Kontrollerer… {progress>0?progress+' av 15 private kopier verifisert.':''}</p>}
   {message&&<p role="status" className="text-sm text-green-300">{message}</p>}
   {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}
   <p className="text-xs text-slate-500">Kopiering alene gjør ikke de gamle lenkene private. Referansemigrering og fjerning av offentlig tilgang er separate trinn.</p>
  </>}
 </section>;
}
