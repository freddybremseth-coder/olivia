import {supabase} from './supabaseClient';

const bucket='olivia-farm-documents';
const allowed:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/heic':'heic','image/heif':'heif'};
const mimeByExt:Record<string,string>={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',heic:'image/heic',heif:'image/heif'};
export type QuestionPhoto={file:File;mime:string;key:string;uploadedPath?:string};
export function prepareQuestionPhotos(files:File[]):QuestionPhoto[]{
 if(files.length<1||files.length>5)throw new Error('Velg mellom 1 og 5 bilder.');
 return files.map(file=>{
   const mime=allowed[file.type]?file.type:(!file.type?mimeByExt[file.name.split('.').pop()?.toLowerCase()||'']:'');
   if(!mime||!allowed[mime])throw new Error('Bruk JPG, PNG, WebP, HEIC eller HEIF: '+file.name);
   if(file.size<1||file.size>20*1024*1024)throw new Error('Bildet må være under 20 MB: '+file.name);
   return {file,mime,key:crypto.randomUUID()+'.'+allowed[mime]};
 });
}
export async function saveQuestionPhotoAnswer(questionId:string, note:string, photos:QuestionPhoto[], batchId:string){
 if(!photos.length||photos.length>5)throw new Error('Velg mellom 1 og 5 bilder.');
 const {data,error}=await supabase.auth.getUser();
 if(error||!data.user)throw new Error('Logg inn på nytt før du laster opp bilder.');
 const prefix=data.user.id+'/question-answers/'+batchId;
 const files=photos.map(p=>({path:prefix+'/'+p.key,filename:p.file.name}));
 // First resolve a previous ambiguous response; a completed question may not be changed.
 const current=await supabase.from('farm_questions').select('status,answer_json').eq('id',questionId).single();
 if(current.error)throw new Error(current.error.message);
 if(current.data.status!=='open'){
   const existing=current.data.answer_json;
   const paths=files.map(f=>f.path).sort();
   if(current.data.status==='answered'&&existing?.kind==='photo_evidence'&&JSON.stringify(existing.paths)===JSON.stringify(paths))return existing;
   throw new Error('Spørsmålet er ikke lenger åpent. Oppdater listen.');
 }
 for(let i=0;i<photos.length;i++){
   const p=photos[i],path=files[i].path;
   if(p.uploadedPath===path)continue;
   const result=await supabase.storage.from(bucket).upload(path,p.file,{contentType:p.mime,upsert:false});
   if(result.error){
     // A lost upload response may still have created the object. Confirm the
     // exact random filename, rather than overwriting or creating a duplicate.
     const existing=await supabase.storage.from(bucket).list(prefix,{search:p.key,limit:10});
     if(existing.error||!existing.data?.some(row=>row.name===p.key&&Number(row.metadata?.size)===p.file.size))throw new Error('Kunne ikke laste opp '+p.file.name+': '+result.error.message);
   }
   p.uploadedPath=path;
 }
 const result=await supabase.rpc('answer_farm_question_with_photos',{p_question_id:questionId,p_note:note,p_files:files});
 if(result.error)throw new Error('Bildesvaret er ikke bekreftet. Forsøk å lagre samme bilder igjen. '+result.error.message);
 if(result.data?.kind!=='photo_evidence'||result.data?.document_ids?.length!==photos.length)throw new Error('Bildesvaret er ikke bekreftet. Forsøk samme bilder igjen.');
 return result.data;
}
