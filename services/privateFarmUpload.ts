import {supabase} from './supabaseClient';
import {uploadOfflineImages} from './fieldOfflineMedia';
import {privateOfflinePath,privateOfflineReference} from './privateOfflineUpload';
import {PRIVATE_FIELD_MEDIA_BUCKET,parseFieldMediaReference} from './privateFieldMediaReference';
export async function uploadPrivateFarmImages(input:{images:string[];sourceModule:string;sourceRef:string;ownerId?:string}):Promise<string[]>{
 if(!input.images.length)return [];
 if(!input.sourceRef.trim()||!input.sourceModule.trim()||input.images.length>8)throw Error('Ugyldig bildegrunnlag.');
 const {data,error}=await supabase.auth.getUser();
 const ownerId=data.user?.id;
 if(error||!ownerId||(input.ownerId&&ownerId!==input.ownerId))throw Error('Innlogging må bekreftes før privat bildeopplasting.');
 const assertOwner=async()=>{const {data,error}=await supabase.auth.getUser();if(error||data.user?.id!==ownerId)throw Error('Innloggingen er endret.');};
 const bucket=supabase.storage.from(PRIVATE_FIELD_MEDIA_BUCKET);
 const refs=await uploadOfflineImages({ownerId,observationId:JSON.stringify([input.sourceModule,input.sourceRef]),images:input.images,previous:[]},{
  assertOwner,
  publicUrl:privateOfflineReference,
  upload:async image=>{
   const {error}=await bucket.upload(privateOfflinePath(image.path),image.blob,{contentType:image.blob.type,cacheControl:'0',upsert:false});
   if(error)throw Error('Privat bildeopplasting ikke bekreftet: '+error.message);
  },
  read:async ref=>{
   const parsed=parseFieldMediaReference(ref);
   if(parsed.kind!=='private')throw Error('Ugyldig privat bildereferanse.');
   const {data,error}=await bucket.download(parsed.path);
   if(error||!data)throw Error('Privat bilde ikke tilgjengelig.');
   return data;
  },
  checkpoint:async()=>{},
 });
 await assertOwner();
 return refs;
}
