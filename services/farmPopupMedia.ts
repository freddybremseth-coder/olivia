import type L from 'leaflet';
import {supabase} from './supabaseClient';
import {parseFieldMediaReference} from './privateFieldMediaReference';
import {downloadPrivateFieldMedia} from './privateFieldMediaData';
// Private references never enter an HTML src. Fetch only while the popup is open.
export function attachFarmPopupImage(marker:L.CircleMarker,reference:string,alt:string):()=>void{
 let disposeImage:(()=>void)|undefined;
 const close=()=>{disposeImage?.();disposeImage=undefined;};
 const open=()=>{
  close();
  const host=marker.getPopup()?.getElement()?.querySelector<HTMLElement>('[data-olivia-popup-image]');
  if(!host)return;
  const parsed=parseFieldMediaReference(reference);
  let live=true,objectUrl='',ownerId='',sessionId='',invalidated=false;
  const clear=()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl='';host.replaceChildren();};
  const status=(message:string)=>{clear();host.textContent=message;};
  const show=(url:string)=>{host.replaceChildren();const image=document.createElement('img');image.src=url;image.alt=alt;image.style.cssText='width:100%;height:100%;object-fit:cover;border-radius:8px';host.append(image);};
  if(parsed.kind==='legacy'){show(parsed.url);disposeImage=()=>{live=false;clear();};return;}
  if(parsed.kind==='invalid'){status('Ugyldig bildereferanse');disposeImage=()=>{live=false;clear();};return;}
  status('Henter privat bilde…');
  const {data:subscription}=supabase.auth.onAuthStateChange((event,session)=>{
   const next=session?.user.id??'';
   if(event==='SIGNED_OUT'||!next||(sessionId&&next!==sessionId)||(ownerId&&next!==ownerId)){invalidated=true;if(live)status('Privat bilde utilgjengelig');}
   sessionId=next;
  });
  disposeImage=()=>{live=false;subscription.subscription.unsubscribe();clear();};
  downloadPrivateFieldMedia(reference).then(result=>{
   if(!live||invalidated||(sessionId&&sessionId!==result.ownerId))return;
   ownerId=result.ownerId;objectUrl=URL.createObjectURL(result.blob);show(objectUrl);
  }).catch(()=>{if(live&&!invalidated)status('Privat bilde utilgjengelig');});
 };
 marker.on('popupopen',open);marker.on('popupclose',close);marker.on('remove',close);
 return ()=>{close();marker.off('popupopen',open);marker.off('popupclose',close);marker.off('remove',close);};
}
