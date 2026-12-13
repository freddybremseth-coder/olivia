import {parseFieldMediaReference} from './privateFieldMediaReference';
export type ImagePayload={data:string;mimeType:string;label:string}|{url:string;mimeType:string;label:string};
type PrivateReader=(reference:string)=>Promise<{blob:Blob;ownerId:string}>;
const supported=new Set(['image/jpeg','image/png','image/webp','image/gif']);
export async function prepareConsentedPruningVision(before:string[],after:string[],consented:boolean,ownerId:string,read:PrivateReader,assertOwner:()=>Promise<void>):Promise<ImagePayload[]>{
 if(!consented||!ownerId)throw Error('Godkjenn bildeanalyse før bilder hentes for AI.');
 if(!before.length||!after.length)throw Error('Før- og etterbilder kreves.');
 const selected=[...before.slice(0,3).map((value,index)=>({value,label:'FØR · bilde '+(index+1)})),...after.slice(0,3).map((value,index)=>({value,label:'ETTER · bilde '+(index+1)}))];
 return prepareConsentedReferenceImages(selected,consented,ownerId,read,assertOwner);
}
export async function prepareConsentedReferenceImages(selected:{value:string;label:string}[],consented:boolean,ownerId:string,read:PrivateReader,assertOwner:()=>Promise<void>,initialBase64Length=0):Promise<ImagePayload[]>{
 if(!consented||!ownerId)throw Error('Godkjenn bildeanalyse før bilder hentes for AI.');
 if(!selected.length||selected.length>9||!Number.isSafeInteger(initialBase64Length)||initialBase64Length<0||initialBase64Length>16000000)throw Error('Ugyldig bildegrunnlag.');
 const payload:ImagePayload[]=[];let total=initialBase64Length;
 for(const {value,label} of selected){
  await assertOwner();
  const parsed=parseFieldMediaReference(value);
  let mimeType:string,data:string;
  if(parsed.kind==='private'){
   const image=await read(value);
   if(image.ownerId!==ownerId)throw Error('Innloggingen er endret.');
   mimeType=image.blob.type;
   if(!supported.has(mimeType)||image.blob.size<=0||image.blob.size>3000000)throw Error('Privat bilde har et format eller en størrelse AI ikke støtter.');
   const bytes=new Uint8Array(await image.blob.arrayBuffer());let binary='';
   for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
   data=btoa(binary);
  }else if(parsed.kind==='legacy'){
   payload.push({url:parsed.url,mimeType:'image/jpeg',label});continue;
  }else{
   const match=value.match(/^data:([^;,]+);base64,([A-Za-z0-9+/]+={0,2})$/);
   if(!match||!supported.has(match[1]))throw Error('Ugyldig bildegrunnlag for AI.');
   mimeType=match[1];data=match[2];
  }
  total+=data.length;
  if(data.length>4000000||total>16000000)throw Error('Bildegrunnlaget er for stort for AI.');
  payload.push({data,mimeType,label});
 }
 await assertOwner();
 return payload;
}
