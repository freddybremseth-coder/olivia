import {supabase} from './supabaseClient';
import {PRIVATE_FIELD_MEDIA_BUCKET} from './privateFieldMediaReference';
import {LEGACY_BUCKET,buildLegacyInventory,legacyCopyItem,verifyLegacyCopy,type CopyPlan} from './legacyMediaCopy';
export async function assertLegacyMediaAdmin(expected?:string){
 const {data,error}=await supabase.auth.getUser();
 const id=data.user?.id;
 if(error||!id||(expected&&id!==expected))throw Error('Administratorinnlogging må bekreftes.');
 const profile=await supabase.from('user_profiles').select('role').eq('id',id).single();
 if(profile.error||profile.data?.role!=='super_admin')throw Error('Kun superadministrator kan utføre bildemigrering.');
 const session=await supabase.auth.getSession();
 if(session.error||session.data.session?.user.id!==id)throw Error('Innloggingen er endret.');
 return id;
}
async function download(bucket:string,path:string){
 const {data,error}=await supabase.storage.from(bucket).download(path);
 if(error||!data)throw Error('Kunne ikke hente bildefil fra lageret.');
 return data;
}
async function listPaths(check:()=>Promise<void>,prefix='',depth=0):Promise<string[]>{
 if(depth>12)throw Error('Uventet mappedybde.');
 await check();
 const {data,error}=await supabase.storage.from(LEGACY_BUCKET).list(prefix,{limit:1000,offset:0,sortBy:{column:'name',order:'asc'}});
 if(error||!data||data.length>=1000)throw Error('Ufullstendig bildelager.');
 const paths:string[]=[];
 for(const item of data){
  const path=prefix?prefix+'/'+item.name:item.name;
  if(item.id)paths.push(path);else paths.push(...await listPaths(check,path,depth+1));
  if(paths.length>15)throw Error('Bildelageret har endret seg. Ny kartlegging kreves.');
 }
 return paths;
}
export async function prepareLegacyCopyPlan(expected:string,active:()=>boolean):Promise<CopyPlan>{
 const check=async()=>{if(!active())throw Error('Operasjonen er avbrutt.');await assertLegacyMediaAdmin(expected);if(!active())throw Error('Operasjonen er avbrutt.');};
 await check();
 const [media,history]=await Promise.all([
  supabase.from('farm_media_evidence').select('id,media_url',{count:'exact'}).order('id').limit(1000),
  supabase.from('pruning_history').select('id,images,after_images',{count:'exact'}).order('id').limit(1000),
 ]);
 if(media.error||history.error||!media.data||!history.data||media.count!==media.data.length||history.count!==history.data.length)throw Error('Ufullstendig kartlegging av bildereferanser.');
 const inventory=buildLegacyInventory(media.data,history.data,await listPaths(check));
 const items:CopyPlan['items']=[];
 for(const item of inventory){await check();items.push(await legacyCopyItem(item,await download(LEGACY_BUCKET,item.path)));}
 await check();return {ownerId:expected,items};
}
export async function copyLegacyMedia(plan:CopyPlan,approved:boolean,active:()=>boolean,onProgress:(count:number)=>void){
 if(!approved)throw Error('Kopiering må godkjennes.');
 const check=async()=>{if(!active())throw Error('Operasjonen er avbrutt.');await assertLegacyMediaAdmin(plan.ownerId);if(!active())throw Error('Operasjonen er avbrutt.');};
 const current=await prepareLegacyCopyPlan(plan.ownerId,active);
 if(JSON.stringify(current)!==JSON.stringify(plan))throw Error('Bildelager eller referanser er endret. Kartlegg på nytt.');
 const refs:string[]=[];
 for(const item of current.items){
  refs.push(await verifyLegacyCopy(item,{
   assertOwner:check,
   source:path=>download(LEGACY_BUCKET,path),
   target:path=>download(PRIVATE_FIELD_MEDIA_BUCKET,path),
   upload:async(path,blob)=>{
    await check();
    const {error}=await supabase.storage.from(PRIVATE_FIELD_MEDIA_BUCKET).upload(path,blob,{contentType:blob.type,upsert:false,cacheControl:'0'});
    if(error)throw Error('Opplasting ikke bekreftet.');
   },
  }));
  onProgress(refs.length);
 }
 await check();
 return {verified:refs.length,referenceCount:current.items.reduce((sum,item)=>sum+item.refs.length,0)};
}
