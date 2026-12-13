import {supabase} from './supabaseClient';
import {buildExperience,sameExperience} from './reviewedExperience';
export async function saveReviewedExperience(row:ReturnType<typeof buildExperience>){
 const {error}=await supabase.from('farm_knowledge_items').upsert(row,{onConflict:'id',ignoreDuplicates:true});
 if(error)throw Error('Lagring kunne ikke bekreftes. Prøv samme erfaring igjen.');
 const read=await supabase.from('farm_knowledge_items').select('id,knowledge_key,subject_type,subject_id,category,statement,value_json,confidence,status,learned_from,source_ref').eq('id',row.id).single();
 if(read.error||!read.data||!sameExperience(row,read.data))throw Error('Lagring ikke bekreftet. Ingen eksisterende erfaring overskrives.');
}
export async function fetchReviewedExperiences(parcel:string){
 const {data,error,count}=await supabase.from('farm_knowledge_items').select('id,statement,status,source_ref,created_at',{count:'exact'}).eq('subject_type','parcel').eq('subject_id',parcel).eq('category','reviewed_experience').order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100);
 if(error||!data||count===null)throw Error('Kunne ikke hente lagrede erfaringer.');
 return {rows:data,total:count};
}
