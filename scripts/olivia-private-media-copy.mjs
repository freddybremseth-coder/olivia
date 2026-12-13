// Run from a trusted local shell with a short-lived internal user session.
// Never use a service-role key. Never send tokens or manifests in chat or commit them.
import {createClient} from '@supabase/supabase-js';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {OLD,PRIVATE,legacyInventory,assertInventory,planCopies,verifiedCopy} from './lib/oliviaLegacyMediaCopy.mjs';

const args=process.argv.slice(2);
if(args.length!==3||!['--plan','--copy'].includes(args[0])||args[1]!=='--manifest')throw Error('Usage: node scripts/olivia-private-media-copy.mjs --plan|--copy --manifest /secure/path/manifest.json');
const mode=args[0],file=resolve(args[2]);
const origin='https://ereapsfcsqtdmzosgnnn.supabase.co';
const key=process.env.OLIVIA_PUBLIC_KEY,token=process.env.OLIVIA_ACCESS_TOKEN;
if(!key||!token)throw Error('Configure OLIVIA_PUBLIC_KEY and a short-lived internal OLIVIA_ACCESS_TOKEN locally.');
const client=createClient(origin,key,{db:{schema:'olivia'},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:'Bearer '+token}}});
const {data:session,error:sessionError}=await client.auth.getUser(token);
if(sessionError||!session.user?.id)throw Error('Could not verify internal session');
const ownerId=session.user.id;
async function assertOwner(){
 const {data,error}=await client.auth.getUser(token);
 if(error||data.user?.id!==ownerId)throw Error('Session no longer verified');
 const result=await client.from('user_profiles').select('role').eq('id',ownerId).single();
 if(result.error||result.data?.role!=='super_admin')throw Error('Super-admin access required');
}
await assertOwner();
async function completeRows(table,columns){
 const {data,error,count}=await client.from(table).select(columns,{count:'exact'}).order('id').limit(1000);
 if(error||!data||count!==data.length)throw Error('Incomplete inventory: '+table);
 return data;
}
async function download(bucket,path){
 const {data,error}=await client.storage.from(bucket).download(path);
 if(error||!data)throw Error('Could not read Storage object');
 return data;
}
async function listPaths(prefix='',depth=0){
 if(depth>12)throw Error('Unexpected bucket depth');
 const {data,error}=await client.storage.from(OLD).list(prefix,{limit:1000,offset:0,sortBy:{column:'name',order:'asc'}});
 if(error||!data||data.length>=1000)throw Error('Incomplete source inventory');
 const paths=[];
 for(const item of data){
  const path=prefix?prefix+'/'+item.name:item.name;
  if(item.id)paths.push(path);
  else paths.push(...await listPaths(path,depth+1));
  if(paths.length>15)throw Error('Source bucket changed; re-audit first');
 }
 return paths;
}
const media=await completeRows('farm_media_evidence','id,media_url'),history=await completeRows('pruning_history','id,images,after_images');
const inventory=legacyInventory(media,history,origin);
assertInventory(inventory,await listPaths());
const plan=await planCopies(inventory,path=>download(OLD,path));
const manifest={version:1,project:'ereapsfcsqtdmzosgnnn',items:plan};
await assertOwner();
if(mode==='--plan'){
 await writeFile(file,JSON.stringify(manifest,null,2)+'\n',{mode:0o600,flag:'wx'});
 console.log('Verified source inventory: '+plan.length+' files, '+plan.reduce((sum,item)=>sum+item.refs.length,0)+' references. Manifest saved locally. No remote writes.');
}else{
 const meta=await stat(file);
 if((meta.mode&0o077)!==0)throw Error('Manifest must not be readable by other users.');
 const approved=JSON.parse(await readFile(file,'utf8'));
 if(JSON.stringify(approved)!==JSON.stringify(manifest))throw Error('Inventory or bytes changed since plan. Re-audit and create new manifest.');
 const receipts=[];
 for(const item of plan){
  receipts.push(await verifiedCopy(item,{
   assertOwner,
   source:path=>download(OLD,path),
   target:path=>download(PRIVATE,path),
   upload:async(path,blob)=>{
    const {error}=await client.storage.from(PRIVATE).upload(path,blob,{contentType:blob.type,upsert:false,cacheControl:'0'});
    if(error)throw Error('Upload not acknowledged');
   },
  }));
 }
 // This is a local receipt only; no database URL updates or deletion.
 await writeFile(file+'.verified.json',JSON.stringify({version:1,project:manifest.project,receipts},null,2)+'\n',{mode:0o600,flag:'wx'});
 console.log('Verified '+receipts.length+' private copies. Original files and database references unchanged.');
}
