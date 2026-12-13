import {createHash} from 'node:crypto';
export const OLD='olivia-field-observations',PRIVATE='olivia-private-field-media';
const extensions={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/heic':'heic','image/heif':'heif'};
const sha=value=>createHash('sha256').update(value).digest('hex');
export function legacyPath(url,origin){
 const u=new URL(url),prefix='/storage/v1/object/public/'+OLD+'/';
 if(u.origin!==origin||u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!u.pathname.startsWith(prefix))throw Error('Unexpected legacy image URL');
 const path=decodeURIComponent(u.pathname.slice(prefix.length));
 if(!/^agent-evidence\/[A-Za-z0-9._/-]+$/.test(path)||path.split('/').some(s=>!s||s==='.'||s==='..'))throw Error('Unexpected legacy image path');
 return path;
}
export function legacyInventory(media,history,origin){
 const map=new Map();
 function add(url,where){
  if(typeof url!=='string'||!url.includes('/'+OLD+'/'))return;
  const path=legacyPath(url,origin);
  const item=map.get(path)||{path,refs:[]};
  item.refs.push(where);map.set(path,item);
 }
 for(const row of media)add(row.media_url,{table:'farm_media_evidence',id:row.id,column:'media_url'});
 for(const row of history)for(const column of ['images','after_images']){
  if(row[column]!=null&&!Array.isArray(row[column]))throw Error('Unexpected history image format');
  for(const [index,url] of (row[column]||[]).entries())add(url,{table:'pruning_history',id:row.id,column,index});
 }
 return [...map.values()].sort((a,b)=>a.path.localeCompare(b.path)).map(item=>({...item,refs:item.refs.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))}));
}
export function migrationDestination(path,bytes,mime){
 if(!Object.hasOwn(extensions,mime)||!bytes.length||bytes.length>10485760)throw Error('Unsupported source image');
 const digest=sha(bytes),scope=sha(JSON.stringify(['legacy-copy-v1',OLD,path]));
 const destination='offline-v1/'+scope+'/01-'+digest+'.'+extensions[mime];
 return {destination,reference:'olivia-private-media:v1/'+destination,digest,size:bytes.length,mime};
}
export function assertInventory(items,paths){
 if(items.length!==15||paths.length!==15||new Set(paths).size!==15||items.some(x=>!paths.includes(x.path)||x.refs.length!==2||x.refs.filter(r=>r.table==='farm_media_evidence').length!==1||x.refs.filter(r=>r.table==='pruning_history'&&r.column==='images').length!==1))throw Error('Inventory differs from approved 15-file/30-reference snapshot; re-audit before proceeding');
}
export async function planCopies(items,download){
 const plan=[];
 for(const item of items){
  const blob=await download(item.path);
  const bytes=Buffer.from(await blob.arrayBuffer());
  plan.push({...item,...migrationDestination(item.path,bytes,blob.type)});
 }
 return plan;
}
export async function verifiedCopy(item,ops){
 const blob=await ops.source(item.path),bytes=Buffer.from(await blob.arrayBuffer());
 const current=migrationDestination(item.path,bytes,blob.type);
 for(const key of ['destination','reference','digest','size','mime'])if(current[key]!==item[key])throw Error('Source changed since manifest');
 await ops.assertOwner();
 let existing=null;
 try{existing=await ops.target(item.destination);}catch{/* missing or unavailable; no overwrite allowed */}
 if(!existing){
  try{await ops.upload(item.destination,blob);}catch{/* duplicate or lost response; only verified readback counts */}
  await ops.assertOwner();
  existing=await ops.target(item.destination);
 }
 if(!existing||existing.size!==item.size||sha(Buffer.from(await existing.arrayBuffer()))!==item.digest)throw Error('Private copy verification failed');
 await ops.assertOwner();
 return {destination:item.destination,digest:item.digest,size:item.size};
}
