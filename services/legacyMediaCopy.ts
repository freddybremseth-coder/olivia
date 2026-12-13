import {privateFieldMediaReference,isPrivateFieldImage} from './privateFieldMediaReference';
import {sha256,type Digest} from './fieldOfflineMedia';
export const LEGACY_BUCKET='olivia-field-observations';
export const LEGACY_ORIGIN='https://ereapsfcsqtdmzosgnnn.supabase.co';
export type LegacyRef={table:'farm_media_evidence'|'pruning_history';id:string;column:'media_url'|'images'|'after_images';index?:number};
export type LegacyItem={path:string;refs:LegacyRef[]};
export type CopyItem=LegacyItem&{destination:string;reference:string;digest:string;size:number;mime:string};
export type CopyPlan={ownerId:string;items:CopyItem[]};
export function buildLegacyInventory(media:{id:string;media_url:string}[],history:{id:string;images:unknown;after_images:unknown}[],paths:string[]):LegacyItem[]{
 const map=new Map<string,LegacyItem>();
 const add=(value:unknown,ref:LegacyRef)=>{
  if(typeof value!=='string'||!value.includes('/'+LEGACY_BUCKET+'/'))return;
  const u=new URL(value),prefix='/storage/v1/object/public/'+LEGACY_BUCKET+'/';
  if(u.origin!==LEGACY_ORIGIN||u.username||u.password||u.search||u.hash||!u.pathname.startsWith(prefix))throw Error('Uventet eldre bildeadresse.');
  const path=decodeURIComponent(u.pathname.slice(prefix.length));
  if(!/^agent-evidence\/[A-Za-z0-9._/-]+$/.test(path)||path.split('/').some(s=>!s||s==='.'||s==='..'))throw Error('Ugyldig eldre bildesti.');
  const item=map.get(path)||{path,refs:[]};item.refs.push(ref);map.set(path,item);
 };
 for(const row of media)add(row.media_url,{table:'farm_media_evidence',id:row.id,column:'media_url'});
 for(const row of history)for(const column of ['images','after_images'] as const){
  const values=row[column];if(values!=null&&!Array.isArray(values))throw Error('Uventet historikkformat.');
  (Array.isArray(values)?values:[]).forEach((value,index)=>add(value,{table:'pruning_history',id:row.id,column,index}));
 }
 const items=[...map.values()].sort((a,b)=>a.path.localeCompare(b.path)).map(item=>({...item,refs:item.refs.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))}));
 if(items.length!==15||paths.length!==15||new Set(paths).size!==15||items.some(x=>!paths.includes(x.path)||x.refs.length!==2||x.refs.filter(r=>r.table==='farm_media_evidence').length!==1||x.refs.filter(r=>r.table==='pruning_history'&&r.column==='images').length!==1))throw Error('Lageret avviker fra kartlagte 15 bilder og 30 referanser. Ny gjennomgang kreves.');
 return items;
}
export async function legacyCopyItem(item:LegacyItem,blob:Blob,hash:Digest=sha256):Promise<CopyItem>{
 if(!isPrivateFieldImage(blob))throw Error('Ugyldig bildeformat eller størrelse.');
 const ext:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/heic':'heic','image/heif':'heif'};
 const digest=await hash(await blob.arrayBuffer());
 const scope=await hash(new TextEncoder().encode(JSON.stringify(['legacy-copy-v1',LEGACY_BUCKET,item.path])).buffer);
 const destination='offline-v1/'+scope+'/01-'+digest+'.'+ext[blob.type];
 return {...item,destination,reference:privateFieldMediaReference(destination),digest,size:blob.size,mime:blob.type};
}
export async function verifyLegacyCopy(item:CopyItem,ops:{assertOwner:()=>Promise<void>;source:(path:string)=>Promise<Blob>;target:(path:string)=>Promise<Blob>;upload:(path:string,blob:Blob)=>Promise<void>},hash:Digest=sha256){
 await ops.assertOwner();
 const blob=await ops.source(item.path);
 const current=await legacyCopyItem({path:item.path,refs:item.refs},blob,hash);
 if(JSON.stringify(current)!==JSON.stringify(item))throw Error('Kildebildet er endret etter kartlegging.');
 await ops.assertOwner();
 let target:Blob|null=null;
 try{target=await ops.target(item.destination);}catch{}
 if(!target){await ops.assertOwner();try{await ops.upload(item.destination,blob);}catch{}await ops.assertOwner();target=await ops.target(item.destination);}
 if(target.size!==item.size||await hash(await target.arrayBuffer())!==item.digest)throw Error('Privat kopi kunne ikke verifiseres.');
 await ops.assertOwner();
 return item.reference;
}
