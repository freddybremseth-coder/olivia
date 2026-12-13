import {supabase} from './supabaseClient';
import {PRIVATE_FIELD_MEDIA_BUCKET,parseFieldMediaReference,isPrivateFieldImage} from './privateFieldMediaReference';
export async function downloadPrivateFieldMedia(reference:string):Promise<{blob:Blob;ownerId:string}>{
 const parsed=parseFieldMediaReference(reference);
 if(parsed.kind!=='private')throw Error('Ugyldig privat bildereferanse.');
 const {data:before,error:authError}=await supabase.auth.getUser();
 if(authError||!before.user?.id)throw Error('Innlogging må bekreftes for privat gårdsbilde.');
 const {data,error}=await supabase.storage.from(PRIVATE_FIELD_MEDIA_BUCKET).download(parsed.path);
 if(error||!data||!isPrivateFieldImage(data))throw Error('Privat bilde kunne ikke hentes.');
 const {data:after,error:sessionError}=await supabase.auth.getSession();
 if(sessionError||after.session?.user.id!==before.user.id)throw Error('Innloggingen er endret.');
 return {blob:data,ownerId:before.user.id};
}
