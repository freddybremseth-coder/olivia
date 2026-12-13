import { supabase, isSupabaseConfigured } from './supabaseClient';
import {uploadPrivateFarmImages} from './privateFarmUpload';
import { FIELD_OBSERVATION_IMAGE_BUCKET } from './fieldObservationStorage';
import type { FarmGeoContext } from './farmGeo';

export type FarmMediaSourceModule=
  |'field_observation'
  |'field_consultant'
  |'pruning'
  |'pruning_outcome'
  |'variety_reference'
  |'farm_journal'
  |string;

export type FarmMediaEvidenceRow={
  id:string;
  media_url:string;
  media_kind:string;
  source_module:string;
  source_ref?:string|null;
  parcel_id?:string|null;
  zone_id?:string|null;
  lat?:number|null;
  lon?:number|null;
  accuracy_m?:number|null;
  altitude_m?:number|null;
  heading_deg?:number|null;
  geo_captured_at?:string|null;
  geo_source:string;
  match_method:string;
  match_distance_m?:number|null;
  match_confidence?:number|null;
  metadata?:Record<string,unknown>|null;
  created_by?:string|null;
  created_at:string;
};

export async function fetchFarmMediaEvidence(limit=500):Promise<FarmMediaEvidenceRow[]>{
  if(!isSupabaseConfigured)return[];
  const {data,error}=await supabase.from('farm_media_evidence')
    .select('*')
    .not('lat','is',null)
    .not('lon','is',null)
    .order('geo_captured_at',{ascending:false,nullsFirst:false})
    .order('created_at',{ascending:false})
    .limit(limit);
  if(error)throw new Error(error.message);
  return(data||[]) as FarmMediaEvidenceRow[];
}

function makeId(prefix:string){
  if(typeof crypto!=='undefined'&&'randomUUID' in crypto)return prefix+'-'+crypto.randomUUID();
  return prefix+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
}

function stableMediaId(sourceModule:string,sourceRef:string|undefined,index:number){
  if(!sourceRef)return makeId('media');
  return 'media:'+sourceModule+':'+sourceRef+':'+index;
}

function safePart(value?:string|null){
  return String(value||'farm')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9-_]+/g,'-')
    .replace(/^-+|-+$/g,'')
    .slice(0,70)||'farm';
}

async function dataUrlToBlob(dataUrl:string){
  const match=dataUrl.match(/^data:([^;,]+)?;base64,(.+)$/);
  if(!match)throw new Error('Ugyldig bildeformat.');
  const mime=match[1]||'image/jpeg';
  const binary=atob(match[2]);
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return new Blob([bytes],{type:mime});
}

export async function uploadDataUrlFarmMedia(input:{
  images:string[];
  sourceModule:FarmMediaSourceModule;
  sourceRef:string;
  parcelId?:string;
}):Promise<string[]>{
  if(!input.images.length)return[];
  if(!isSupabaseConfigured)throw new Error('Supabase er ikke konfigurert.');
  if(['field_consultant','pruning','fixed_point_check'].includes(input.sourceModule))return uploadPrivateFarmImages(input);
  const dateFolder=new Date().toISOString().slice(0,10);
  const urls:string[]=[];
  for(let i=0;i<Math.min(input.images.length,8);i++){
    const value=input.images[i];
    if(/^https?:\/\//i.test(value)){urls.push(value);continue;}
    const blob=await dataUrlToBlob(value);
    const ext=blob.type==='image/png'?'png':blob.type==='image/webp'?'webp':'jpg';
    const path='agent-evidence/'+dateFolder+'/'+safePart(input.sourceModule)+'/'+safePart(input.parcelId)+'/'+safePart(input.sourceRef)+'/'+String(i+1).padStart(2,'0')+'-'+makeId('img')+'.'+ext;
    const {error}=await supabase.storage.from(FIELD_OBSERVATION_IMAGE_BUCKET).upload(path,blob,{
      contentType:blob.type||'image/jpeg',
      cacheControl:'86400',
      upsert:false,
    });
    if(error)throw new Error('Kunne ikke lagre gårdsbilde: '+error.message);
    const {data}=supabase.storage.from(FIELD_OBSERVATION_IMAGE_BUCKET).getPublicUrl(path);
    if(data.publicUrl)urls.push(data.publicUrl);
  }
  return urls;
}

export async function registerFarmMediaEvidence(input:{
  urls:string[];
  sourceModule:FarmMediaSourceModule;
  sourceRef?:string;
  parcelId?:string;
  zoneId?:string;
  geo?:FarmGeoContext|null;
  metadata?:Record<string,unknown>;
  createdBy?:string;
}){
  if(!input.urls.length||!isSupabaseConfigured)return;
  const parcelId=input.parcelId||input.geo?.parcelId||null;
  const rows=input.urls.map((url,index)=>({
    // Fixed-point captures share a landmark source_ref, but distinct private photos must not overwrite its history.
    id:input.sourceModule==='fixed_point_check'&&url.startsWith('olivia-private-media:v1/')? 'media:fixed_point_check:'+url:stableMediaId(input.sourceModule,input.sourceRef,index),
    media_url:url,
    media_kind:'photo',
    source_module:input.sourceModule,
    source_ref:input.sourceRef||null,
    parcel_id:parcelId,
    zone_id:input.zoneId||null,
    lat:input.geo?.lat??null,
    lon:input.geo?.lon??null,
    accuracy_m:input.geo?.accuracyM??null,
    altitude_m:input.geo?.altitudeM??null,
    heading_deg:input.geo?.headingDeg??null,
    geo_captured_at:input.geo?.capturedAt??null,
    geo_source:input.geo?.source||'none',
    match_method:input.geo?.matchMethod||'unmatched',
    match_distance_m:input.geo?.matchDistanceM??null,
    match_confidence:input.geo?.matchConfidence??null,
    metadata:{imageIndex:index,...(input.metadata||{})},
    created_by:input.createdBy||null,
  }));
  const {error}=await supabase.from('farm_media_evidence').upsert(rows,{onConflict:'id'});
  if(error)throw new Error(error.message);
}

export function geoContextToDb(geo?:FarmGeoContext|null){
  if(!geo)return null;
  return{
    lat:geo.lat,
    lon:geo.lon,
    accuracy_m:geo.accuracyM,
    altitude_m:geo.altitudeM??null,
    heading_deg:geo.headingDeg??null,
    captured_at:geo.capturedAt,
    source:geo.source,
    parcel_id:geo.parcelId??null,
    parcel_name:geo.parcelName??null,
    match_method:geo.matchMethod,
    match_distance_m:geo.matchDistanceM??null,
    match_confidence:geo.matchConfidence,
    ambiguous_parcel_ids:geo.ambiguousParcelIds||[],
  };
}
