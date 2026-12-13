import React,{useEffect,useState} from 'react';
import {supabase} from '../services/supabaseClient';
import {parseFieldMediaReference} from '../services/privateFieldMediaReference';
import {downloadPrivateFieldMedia} from '../services/privateFieldMediaData';
function PrivateImage({reference,alt,className}:{reference:string;alt:string;className?:string}){
 const [url,setUrl]=useState(''),[error,setError]=useState(false);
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
 },[reference]);
 return url?<img src={url} alt={alt} className={className}/>:<div role="status" className={(className??'')+' flex items-center justify-center bg-black/30 text-xs text-slate-400'}>{error?'Privat bilde utilgjengelig':'Henter privat bilde…'}</div>;
}
export default function InternalFarmImage({reference,alt,className}:{reference:string;alt:string;className?:string}){
 const parsed=parseFieldMediaReference(reference);
 if(parsed.kind==='private')return <PrivateImage key={reference} reference={reference} alt={alt} className={className}/>;
 if(parsed.kind==='legacy')return <img src={parsed.url} alt={alt} className={className}/>;
 return <div role="status" className={(className??'')+' text-xs text-slate-400'}>Ugyldig bildereferanse</div>;
}
