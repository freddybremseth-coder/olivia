const extensions:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/heic':'heic','image/heif':'heif'};
export type OfflineImage={path:string;blob:Blob;digest:string};
export type Digest=(data:ArrayBuffer)=>Promise<string>;
export const sha256:Digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
export async function prepareOfflineImage(ownerId:string,observationId:string,index:number,value:string,hash:Digest=sha256):Promise<OfflineImage>{
 if(!ownerId||!observationId||!Number.isInteger(index)||index<0||index>=8)throw Error('Ugyldig bildereferanse.');
 const match=value.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);
 if(!match||!Object.prototype.hasOwnProperty.call(extensions,match[1]))throw Error('Ugyldig lokalt bildeformat.');
 const binary=atob(match[2]);if(!binary.length||binary.length>10485760)throw Error('Bildestørrelse utenfor tillatt grense.');
 const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
 const digest=await hash(bytes.buffer);
 const scope=await hash(new TextEncoder().encode(JSON.stringify([ownerId,observationId])).buffer);
 if(!/^[a-f0-9]{64}$/.test(digest)||!/^[a-f0-9]{64}$/.test(scope))throw Error('Kunne ikke bekrefte bildets identitet.');
 return {path:'agent-evidence/offline-v1/'+scope+'/'+String(index+1).padStart(2,'0')+'-'+digest+'.'+extensions[match[1]],blob:new Blob([bytes],{type:match[1]}),digest};
}
export type OfflineMediaOperations={
 assertOwner:()=>Promise<unknown>;
 publicUrl:(path:string)=>string;
 upload:(image:OfflineImage)=>Promise<void>;
 read:(url:string)=>Promise<Blob>;
 checkpoint:(urls:string[])=>Promise<void>;
};
export async function uploadOfflineImages(input:{ownerId:string;observationId:string;images:string[];previous:string[]},ops:OfflineMediaOperations,hash:Digest=sha256){
 if(input.images.length>8||input.previous.length>input.images.length)throw Error('Ugyldig bildehistorikk.');
 const urls:string[]=[];
 for(let i=0;i<input.images.length;i++){
  const image=await prepareOfflineImage(input.ownerId,input.observationId,i,input.images[i],hash);
  const url=ops.publicUrl(image.path);if(!url)throw Error('Bildeadresse mangler.');
  if(i<input.previous.length){
   if(input.previous[i]!==url)throw Error('Tidligere bildekvittering stemmer ikke med originalen.');
   urls.push(url);continue;
  }
  await ops.assertOwner();
  try{await ops.upload(image)}
  catch(error){
   // A lost response or duplicate path is not a success until the existing bytes match.
   await ops.assertOwner();
   let stored:Blob;
   try{stored=await ops.read(url)}catch{throw error;}
   if(stored.size!==image.blob.size||await hash(await stored.arrayBuffer())!==image.digest)throw Error('Eksisterende bilde kunne ikke bekreftes. Ingen fil overskrives.');
  }
  await ops.assertOwner();
  urls.push(url);
  await ops.checkpoint([...urls]);
 }
 return urls;
}
