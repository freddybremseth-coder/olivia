import {fieldSessionGate} from './fieldSessionSafety';
import {partitionFieldQueue,committedLocalTransaction} from './fieldOfflineReliability';
import { supabase } from './supabaseClient';
import type { FarmObservation } from '../types/farmIoT';
import type { FarmGeoContext } from '../types/farmGeo';
import { insertFarmObservation } from './farmIoT';
import { registerFarmMediaEvidence } from './farmMediaEvidence';
import {offlineMediaRoute,privateOfflinePath,privateOfflineReference,type OfflineMediaVersion} from './privateOfflineUpload';
import {PRIVATE_FIELD_MEDIA_BUCKET,parseFieldMediaReference} from './privateFieldMediaReference';
import {uploadOfflineImages} from './fieldOfflineMedia';
import {FIELD_OBSERVATION_IMAGE_BUCKET} from './fieldObservationStorage';
import {
  linkObservationToIssue,
  upsertFarmIssueFromObservation,
  type FarmIssueDraft,
} from './farmIssues';

const DB_NAME='olivia-field-offline';
const DB_VERSION=1;
const STORE='field_observations';

export type QueuedFieldObservation={
  id:string;
  ownerId?:string; // Legacy rows without an owner remain quarantined.
  createdAt:string;
  updatedAt:string;
  attempts:number;
  lastError?:string;
  observation:Omit<FarmObservation,'id'|'image_urls'>;
  imageDataUrls:string[];
  uploadedUrls?:string[];
  mediaUploadVersion?:OfflineMediaVersion;
  geo?:FarmGeoContext|null;
  issueDraft?:FarmIssueDraft;
  existingIssueId?:string;
};

function openDb():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    if(typeof indexedDB==='undefined'){
      reject(new Error('Lokal offline-lagring er ikke tilgjengelig i denne nettleseren.'));
      return;
    }
    const request=indexedDB.open(DB_NAME,DB_VERSION);
    request.onupgradeneeded=()=>{
      const db=request.result;
      if(!db.objectStoreNames.contains(STORE)){
        const store=db.createObjectStore(STORE,{keyPath:'id'});
        store.createIndex('createdAt','createdAt',{unique:false});
      }
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||new Error('Kunne ikke åpne lokal feltkø.'));
  });
}

async function withStore<T>(
  mode:IDBTransactionMode,
  run:(store:IDBObjectStore,resolve:(value:T)=>void,reject:(reason?:unknown)=>void)=>void,
):Promise<T>{
  const db=await openDb();
  try{
    const tx=db.transaction(STORE,mode);
    const store=tx.objectStore(STORE);
    return await committedLocalTransaction<T>(tx,()=>db.close(),(ok,fail)=>run(store,ok,fail));
  }catch(error){db.close();throw error;}
}

async function localOwner(){
 const {data,error}=await supabase.auth.getSession();
 if(error||!data.session?.user?.id)throw Error('Ingen bekreftet lokal innlogging. Behold skjemaet åpent til kontoen kan bekreftes.');
 return data.session.user.id;
}
async function assertOwner(ownerId?:string,online=false){
 if(!ownerId||await localOwner()!==ownerId)throw Error('Feltposten tilhører ikke gjeldende konto, eller eierskapet er ukjent.');
 if(online){
  const {data,error}=await supabase.auth.getUser();
  if(error||data.user?.id!==ownerId||await localOwner()!==ownerId)throw Error('Innloggingen kunne ikke bekreftes før synkronisering.');
 }
 return ownerId;
}
export async function queueFieldObservation(item:QueuedFieldObservation){
  await assertOwner(item.ownerId);
  item.updatedAt=new Date().toISOString();
  // New observations never start a public upload protocol.
  if(item.mediaUploadVersion===undefined&&!item.uploadedUrls?.length)item.mediaUploadVersion=2;
  await withStore<void>('readwrite',(store,resolve,reject)=>{
    const req=store.add(item);
    req.onsuccess=()=>resolve();
    req.onerror=()=>reject(req.error);
  });
}

async function readAll():Promise<QueuedFieldObservation[]>{
  return withStore<QueuedFieldObservation[]>('readonly',(store,resolve,reject)=>{
    const req=store.getAll();
    req.onsuccess=()=>resolve((req.result||[]).sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt))));
    req.onerror=()=>reject(req.error);
  });
}

export async function listQueuedFieldObservations():Promise<QueuedFieldObservation[]>{
 return partitionFieldQueue(await readAll(),await localOwner()).own;
}
export async function fieldQueueStatus(){
 const ownerId=await localOwner();
 const result=partitionFieldQueue(await readAll(),ownerId);
 return {pending:result.own.length,unassigned:result.unassigned};
}
async function removeQueuedFieldObservation(id:string,ownerId:string){
 await assertOwner(ownerId);
  await withStore<void>('readwrite',(store,resolve,reject)=>{
    const get=store.get(id);
    get.onerror=()=>reject(get.error);
    get.onsuccess=()=>{
      if(get.result?.ownerId!==ownerId){reject(Error('Lokal post kunne ikke bekreftes.'));return;}
      const req=store.delete(id);
      req.onsuccess=()=>resolve();
      req.onerror=()=>reject(req.error);
    };
  });
}

async function updateQueueItem(id:string,ownerId:string,patch:Partial<QueuedFieldObservation>){
 await assertOwner(ownerId);
 await withStore<void>('readwrite',(store,resolve,reject)=>{
  const get=store.get(id);
  get.onerror=()=>reject(get.error);
  get.onsuccess=()=>{
   if(get.result?.ownerId!==ownerId){reject(Error('Lokal post kunne ikke bekreftes.'));return;}
   const req=store.put({...get.result,...patch,id,ownerId,updatedAt:new Date().toISOString()});
   req.onsuccess=()=>resolve();req.onerror=()=>reject(req.error);
  };
 });
}

const activeSync=new Set<string>();
export async function syncQueuedFieldObservation(requested:QueuedFieldObservation){
 const release=fieldSessionGate.beginActivity();
 try{
 const ownerId=await assertOwner(requested.ownerId,true);
 const key=ownerId+':'+requested.id;
 const run=async()=>{
  if(activeSync.has(key))throw Error('Synkronisering pågår allerede.');
  activeSync.add(key);
  try{
   const stored=(await listQueuedFieldObservations()).find(r=>r.id===requested.id);
   if(!stored)throw Error('Lokal post finnes ikke lenger. Oppdater historikken.');
   return await syncStoredObservation(stored,ownerId);
  }finally{activeSync.delete(key);}
 };
 if(typeof navigator!=='undefined'&&navigator.locks)return await navigator.locks.request('olivia-field:'+key,run);
 return await run();
 }finally{release();}
}
async function syncStoredObservation(item:QueuedFieldObservation,ownerId:string){
  let uploadedUrls=item.uploadedUrls||[];
  try{
    await assertOwner(ownerId,true);
    const route=offlineMediaRoute(item.mediaUploadVersion,uploadedUrls,item.imageDataUrls.length);
    if(route!=='legacy-complete'){
      const privateUpload=route==='private-v2';
      const version:OfflineMediaVersion=privateUpload?2:1;
      const bucket=supabase.storage.from(privateUpload?PRIVATE_FIELD_MEDIA_BUCKET:FIELD_OBSERVATION_IMAGE_BUCKET);
      // Persist the selected protocol before any remote write. Never switch an existing v1 upload.
      if(item.mediaUploadVersion!==version)await updateQueueItem(item.id,ownerId,{mediaUploadVersion:version,uploadedUrls:[]});
      uploadedUrls=await uploadOfflineImages({ownerId,observationId:item.id,images:item.imageDataUrls,previous:uploadedUrls},{
        assertOwner:()=>assertOwner(ownerId,true),
        publicUrl:path=>privateUpload?privateOfflineReference(path):bucket.getPublicUrl(path).data.publicUrl,
        upload:async image=>{
          const path=privateUpload?privateOfflinePath(image.path):image.path;
          const {error}=await bucket.upload(path,image.blob,{contentType:image.blob.type,cacheControl:privateUpload?'0':'86400',upsert:false});
          if(error)throw Error('Bildeopplasting ikke bekreftet: '+error.message);
        },
        read:async ref=>{
          if(privateUpload){
            const parsed=parseFieldMediaReference(ref);
            if(parsed.kind!=='private')throw Error('Ugyldig privat bildereferanse.');
            const {data,error}=await bucket.download(parsed.path);
            if(error||!data)throw Error('Privat bilde ikke tilgjengelig.');
            return data;
          }
          const response=await fetch(ref,{cache:'no-store',credentials:'omit'});
          if(!response.ok)throw Error('Opplastet bilde ikke tilgjengelig.');
          return response.blob();
        },
        checkpoint:async urls=>{
          await updateQueueItem(item.id,ownerId,{mediaUploadVersion:version,uploadedUrls:urls});
          uploadedUrls=urls;
        },
      });
    }

    await assertOwner(ownerId,true);
    const saved=await insertFarmObservation({
      id:item.id,
      ...item.observation,
      image_urls:uploadedUrls,
    });

    await assertOwner(ownerId,true);
    await registerFarmMediaEvidence({
      urls:uploadedUrls,
      sourceModule:'field_observation',
      sourceRef:item.id,
      parcelId:item.geo?undefined:(saved.parcel_id||undefined),
      zoneId:saved.zone_id,
      geo:item.geo,
      metadata:{observationParcelId:saved.parcel_id||null,category:saved.category,offlineQueue:true},
      createdBy:'Olivia',
    });

    await assertOwner(ownerId,true);
    if(item.issueDraft){
      await upsertFarmIssueFromObservation({
        draft:{
          ...item.issueDraft,
          parcelId:item.issueDraft.parcelId||saved.parcel_id,
          zoneId:item.issueDraft.zoneId||saved.zone_id,
          treeGroupId:item.issueDraft.treeGroupId||saved.tree_group_id,
          geo:item.issueDraft.geo||item.geo,
        },
        observation:saved,
      });
    }else if(item.existingIssueId){
      await linkObservationToIssue(item.existingIssueId,saved);
    }

    await removeQueuedFieldObservation(item.id,ownerId);
    window.dispatchEvent(new CustomEvent('olivia:farm-truth-updated'));
    return saved;
  }catch(error:any){
    await updateQueueItem(item.id,ownerId,{
      attempts:(item.attempts||0)+1,
      lastError:error?.message||String(error),
      uploadedUrls,
    }).catch(()=>undefined);
    throw error;
  }
}

export async function syncPendingFieldObservations(){
  if(typeof navigator!=='undefined'&&!navigator.onLine){
    return{synced:0,failed:0,pending:(await listQueuedFieldObservations()).length};
  }
  const items=await listQueuedFieldObservations();
  let synced=0,failed=0;
  for(const item of items){
    try{
      await syncQueuedFieldObservation(item);
      synced++;
    }catch{
      failed++;
      break;
    }
  }
  return{synced,failed,pending:Math.max(0,items.length-synced)};
}

export async function queuedFieldObservationCount(){
  return (await listQueuedFieldObservations()).length;
}
