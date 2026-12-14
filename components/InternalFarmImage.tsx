import React,{useEffect,useState} from 'react';
import {supabase} from '../services/supabaseClient';
import {parseFieldMediaReference} from '../services/privateFieldMediaReference';
import {downloadPrivateFieldMedia} from '../services/privateFieldMediaData';
function PrivateImage({reference,alt,className}:{reference:string;alt:string;className?:string}){
 const [url,setUrl]=useState(''),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let active=true,objectUrl='',ownerId='',sessionId='',authRevision=0;
  setUrl('');setError(false);
  const clear=()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl='';};
  const {data:subscription}=supabase.auth.onAuthStateChange((_event,session)=>{
   const next=session?.user.id??'';
   if(_event==='SIGNED_OUT'||!next||(sessionId&&next!==sessionId)||(ownerId&&next!==ownerId)){
    authRevision++;clear();if(active){setUrl('');setError(true);}
   }
   sessionId=next;
  });
  const revision=authRevision;
  downloadPrivateFieldMedia(reference).then(result=>{
   if(!active||revision!==authRevision||(sessionId&&sessionId!==result.ownerId))return;
   ownerId=result.ownerId;objectUrl=URL.createObjectURL(result.blob);setUrl(objectUrl);
  }).catch(()=>{if(active)setError(true)});
  return()=>{active=false;subscription.subscription.unsubscribe();clear();};
 },[reference,attempt]);
 return url?<img src={url} alt={alt} className={className} onError={()=>{setUrl('');setError(true);}}/>:<div role="status" className={(className??'')+' flex flex-col gap-2 items-center justify-center text-center bg-black/30 text-xs text-slate-400'}>{error?<><span>Privat bilde utilgjengelig</span><button type="button" className="rounded border border-white/20 px-2 py-1 text-slate-200" onClick={()=>setAttempt(n=>n+1)}>Prøv igjen</button></>:'Henter privat bilde…'}</div>;
}
export default function InternalFarmImage({reference,alt,className}:{reference:string;alt:string;className?:string}){
 const parsed=parseFieldMediaReference(reference);
 if(parsed.kind==='private')return <PrivateImage key={reference} reference={reference} alt={alt} className={className}/>;
 if(parsed.kind==='legacy')return <img src={parsed.url} alt={alt} className={className}/>;
 return <div role="status" className={(className??'')+' text-xs text-slate-400'}>Ugyldig bildereferanse</div>;
}
