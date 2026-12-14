import {getAiMode} from './aiPolicy';
import { supabase } from './supabaseClient';
import { fileToBase64 } from './expenseCapture';
import { createFarmQuestion } from './farmIntelligence';
import { harvestSeasonForExpense } from './harvestSeason';

export type FarmDocumentKind =
  | 'invoice'|'receipt'|'quote'|'proforma'|'agronomy_plan'|'message'
  | 'photo'|'video'|'lab'|'rain_record'|'work_order'|'other';

export type FarmEvidenceStatus =
  | 'completed'|'planned'|'recommended'|'ordered'|'purchased'|'observed'|'unknown';

export type FarmEventStatus =
  | 'completed'|'planned'|'recommended'|'ordered'|'purchased'|'observed';

export type FarmEventType =
  | 'spraying'|'pruning'|'cultivation'|'desuckering'|'young_tree_care'|'planting'
  | 'fertilization'|'irrigation'|'rain'|'inspection'|'maintenance'|'harvest'
  | 'purchase'|'soil_work'|'pest_control'|'disease_control'|'training'|'other';

export type FarmProductEvidence = {
  name:string;
  composition?:string;
  purpose?:string;
  dose?:string;
  quantity?:number|null;
  unit?:string;
  organicNote?:string;
};

export type FarmScannedEvent = {
  eventType:FarmEventType;
  eventStatus:FarmEventStatus;
  title:string;
  description?:string;
  occurredOn?:string|null;
  plannedFor?:string|null;
  periodLabel?:string;
  datePrecision?:'exact'|'month'|'window'|'invoice_date_only'|'unknown';
  parcelHint?:string;
  sourceRef?:string;
  vendor?:string;
  amount?:number;
  currency?:string;
  treeCountDelta?:number|null;
  recurrenceCandidate?:boolean;
  recurrenceReason?:string;
  products?:FarmProductEvidence[];
  confidence?:number;
};

export type FarmKnowledgeCandidate={
  knowledgeKey:string;
  subjectType:'farm'|'parcel'|'well'|'product'|'supplier'|'operation'|'other';
  category:string;
  statement:string;
  value?:any;
  confidence?:number;
  requiresConfirmation?:boolean;
  question?:string;
};

export type FarmQuestionCandidate={
  question:string;
  reason?:string;
  priority?:'low'|'medium'|'high'|'critical';
  relatedKnowledgeKey?:string;
};

export type FarmScanResult = {
  documentKind:FarmDocumentKind;
  evidenceStatus:FarmEvidenceStatus;
  documentDate?:string|null;
  sourceName?:string;
  title:string;
  summary:string;
  confidence?:number;
  events:FarmScannedEvent[];
  products:FarmProductEvidence[];
  facts:FarmKnowledgeCandidate[];
  questions:FarmQuestionCandidate[];
  warnings:string[];
};

export type FarmDocument = {
  id:string;
  title:string;
  document_kind:FarmDocumentKind;
  evidence_status:FarmEvidenceStatus;
  document_date?:string|null;
  source_name?:string|null;
  parcel_id?:string|null;
  storage_bucket:string;
  storage_path?:string|null;
  original_filename?:string|null;
  mime_type?:string|null;
  file_size_bytes?:number|null;
  plain_text?:string|null;
  extracted_summary?:string|null;
  scan_json?:FarmScanResult|null;
  confidence?:number|null;
  review_status:'needs_review'|'verified'|'rejected';
  notes?:string|null;
  created_at:string;
};

export type FarmEvent = {
  id:string;
  title:string;
  event_type:FarmEventType;
  event_status:FarmEventStatus;
  occurred_on?:string|null;
  planned_for?:string|null;
  period_label?:string|null;
  date_precision:'exact'|'month'|'window'|'invoice_date_only'|'unknown';
  parcel_id?:string|null;
  scope:'farm'|'parcel';
  description?:string|null;
  source_document_id?:string|null;
  source_kind?:string|null;
  source_ref?:string|null;
  vendor?:string|null;
  products:FarmProductEvidence[];
  amount?:number|null;
  currency?:string|null;
  tree_count_delta?:number|null;
  recurrence_candidate:boolean;
  recurrence_reason?:string|null;
  confidence?:number|null;
  verified:boolean;
  created_at:string;
};

export type FarmYearWheelItem = {
  id:string;
  title:string;
  activity_type:string;
  target_year:number;
  target_month:number;
  target_day?:number|null;
  period_label?:string|null;
  parcel_id?:string|null;
  source_event_id?:string|null;
  basis:string;
  status:'suggested'|'approved'|'in_progress'|'postponed'|'done'|'skipped';
  notes?:string|null;
  started_at?:string|null;
  postponed_until?:string|null;
  postponed_reason?:string|null;
  status_changed_at?:string|null;
};

export type RainMeasurement = {
  id:string;
  measured_on:string;
  mm:number;
  source:'manual_gauge'|'weather_station'|'sensor'|'document'|'other';
  parcel_id?:string|null;
  notes?:string|null;
  source_document_id?:string|null;
  created_at:string;
};

export type FarmInputEvidenceLine={
  id:string;
  evidenceKind:'used'|'application'|'document_line';
  truthLabel:'Bekreftet brukt'|'Utført behandling'|'Innkjøpt'|'Bestilt / proforma'|'Planlagt / tilbud'|'Anbefalt'|'Dokumentert';
  sourceDocumentId?:string|null;
  sourceEventId?:string|null;
  sourceTitle:string;
  documentKind?:FarmDocumentKind|null;
  evidenceStatus:FarmEvidenceStatus|FarmEventStatus;
  date?:string|null;
  season:string;
  supplier?:string|null;
  filename?:string|null;
  category?:string|null;
  name:string;
  quantity?:number|null;
  unit?:string|null;
  unitPrice?:number|null;
  amount?:number|null;
  currency?:string|null;
  composition?:string|null;
  intendedUse?:string|null;
  dose?:string|null;
  confirmedUsed:boolean;
  productName?:string|null;
  detailsMissing?:boolean;
};

const allowedKinds:FarmDocumentKind[]=['invoice','receipt','quote','proforma','agronomy_plan','message','photo','video','lab','rain_record','work_order','other'];
const allowedEvidence:FarmEvidenceStatus[]=['completed','planned','recommended','ordered','purchased','observed','unknown'];
const allowedStatuses:FarmEventStatus[]=['completed','planned','recommended','ordered','purchased','observed'];
const allowedEventTypes:FarmEventType[]=['spraying','pruning','cultivation','desuckering','young_tree_care','planting','fertilization','irrigation','rain','inspection','maintenance','harvest','purchase','soil_work','pest_control','disease_control','training','other'];
const datePrecisions=['exact','month','window','invoice_date_only','unknown'] as const;

function enumValue<T extends string>(value:unknown, allowed:readonly T[], fallback:T):T{
  const raw=String(value||'') as T;
  return allowed.includes(raw)?raw:fallback;
}
function numberOrUndefined(value:unknown){
  const num=Number(value);
  return Number.isFinite(num)?num:undefined;
}
function isoOrNull(value:unknown){
  const raw=String(value||'');
  return /^\d{4}-\d{2}-\d{2}$/.test(raw)?raw:null;
}
function safeFilename(name:string){
  return name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/-+/g,'-').slice(-150);
}
function normalizeName(value:string){
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim().slice(0,180);
}

function normalizeProduct(raw:any):FarmProductEvidence{
  return{
    name:String(raw?.name||'').trim(),
    composition:String(raw?.composition||'').trim()||undefined,
    purpose:String(raw?.purpose||'').trim()||undefined,
    dose:String(raw?.dose||'').trim()||undefined,
    quantity:raw?.quantity==null?null:numberOrUndefined(raw.quantity),
    unit:String(raw?.unit||'').trim()||undefined,
    organicNote:String(raw?.organicNote||'').trim()||undefined,
  };
}

function normalizeScan(raw:any):FarmScanResult{
  const events=(Array.isArray(raw?.events)?raw.events:[]).map((event:any):FarmScannedEvent=>({
    eventType:enumValue(event?.eventType,allowedEventTypes,'other'),
    eventStatus:enumValue(event?.eventStatus,allowedStatuses,'observed'),
    title:String(event?.title||'Hendelse').trim().slice(0,240),
    description:String(event?.description||'').trim()||undefined,
    occurredOn:isoOrNull(event?.occurredOn),
    plannedFor:isoOrNull(event?.plannedFor),
    periodLabel:String(event?.periodLabel||'').trim()||undefined,
    datePrecision:enumValue(event?.datePrecision,datePrecisions,'unknown'),
    parcelHint:String(event?.parcelHint||'').trim()||undefined,
    sourceRef:String(event?.sourceRef||'').trim()||undefined,
    vendor:String(event?.vendor||'').trim()||undefined,
    amount:numberOrUndefined(event?.amount),
    currency:String(event?.currency||'EUR').toUpperCase(),
    treeCountDelta:event?.treeCountDelta==null?null:numberOrUndefined(event.treeCountDelta),
    recurrenceCandidate:Boolean(event?.recurrenceCandidate),
    recurrenceReason:String(event?.recurrenceReason||'').trim()||undefined,
    products:(Array.isArray(event?.products)?event.products:[]).map(normalizeProduct).filter((p:FarmProductEvidence)=>p.name),
    confidence:Math.max(0,Math.min(1,numberOrUndefined(event?.confidence)??0)),
  }));
  return{
    documentKind:enumValue(raw?.documentKind,allowedKinds,'other'),
    evidenceStatus:enumValue(raw?.evidenceStatus,allowedEvidence,'unknown'),
    documentDate:isoOrNull(raw?.documentDate),
    sourceName:String(raw?.sourceName||'').trim()||undefined,
    title:String(raw?.title||'Nytt gårdsdokument').trim().slice(0,240),
    summary:String(raw?.summary||'').trim(),
    confidence:Math.max(0,Math.min(1,numberOrUndefined(raw?.confidence)??0)),
    events,
    products:(Array.isArray(raw?.products)?raw.products:[]).map(normalizeProduct).filter((p:FarmProductEvidence)=>p.name),
    facts:(Array.isArray(raw?.facts)?raw.facts:[]).map((fact:any):FarmKnowledgeCandidate=>({
      knowledgeKey:String(fact?.knowledgeKey||'').trim().slice(0,220),
      subjectType:enumValue(fact?.subjectType,['farm','parcel','well','product','supplier','operation','other'] as const,'farm'),
      category:String(fact?.category||'general').trim().slice(0,120),
      statement:String(fact?.statement||'').trim().slice(0,1000),
      value:fact?.value??null,
      confidence:Math.max(0,Math.min(1,numberOrUndefined(fact?.confidence)??0)),
      requiresConfirmation:Boolean(fact?.requiresConfirmation),
      question:String(fact?.question||'').trim()||undefined,
    })).filter((fact:FarmKnowledgeCandidate)=>fact.knowledgeKey&&fact.statement).slice(0,30),
    questions:(Array.isArray(raw?.questions)?raw.questions:[]).map((q:any):FarmQuestionCandidate=>({
      question:String(q?.question||'').trim().slice(0,700),
      reason:String(q?.reason||'').trim().slice(0,1000)||undefined,
      priority:enumValue(q?.priority,['low','medium','high','critical'] as const,'medium'),
      relatedKnowledgeKey:String(q?.relatedKnowledgeKey||'').trim().slice(0,220)||undefined,
    })).filter((q:FarmQuestionCandidate)=>q.question).slice(0,20),
    warnings:(Array.isArray(raw?.warnings)?raw.warnings:[]).map(String).filter(Boolean).slice(0,12),
  };
}

export async function analyzeFarmSource(input:{file?:File|null;text?:string}):Promise<FarmScanResult>{
  const file=input.file||null;
  const mode=getAiMode();
  if(mode==='off'&&!file?.type.startsWith('video/'))throw Error('Valgfri AI er deaktivert i Innstillinger.');
  const body:any={aiMode:mode};
  if(file){
    if(file.type.startsWith('video/')){
      return{
        documentKind:'video',
        evidenceStatus:'observed',
        documentDate:null,
        title:file.name||'Feltvideo',
        summary:'Video lagres som visuell dokumentasjon. Automatisk videotolkning er ikke aktivert; legg inn en kort beskrivelse før lagring.',
        confidence:1,
        events:[],
        products:[],
        facts:[],
        questions:[{question:'Hvilken parsell og hva viser denne videoen?',reason:'Video lagres som bevis, men videotolkning er ikke aktivert.',priority:'medium'}],
        warnings:['Video er ikke automatisk tolket. Beskrivelse og parsell må bekreftes manuelt.'],
      };
    }
    body.file=await fileToBase64(file);
    body.mimeType=file.type||(file.name.toLowerCase().endsWith('.pdf')?'application/pdf':'application/octet-stream');
  }
  if(input.text?.trim())body.text=input.text.trim();
  const {data,error}=await supabase.functions.invoke('olivia-farm-scan',{body});
  if(error)throw new Error(error.message||'AI-skanning av gårdskilde feilet.');
  if(data?.error)throw new Error(String(data.error)+(Array.isArray(data.details)?' · '+data.details.join(' | '):''));
  return normalizeScan(data?.result||{});
}

async function uploadFarmFile(file:File):Promise<{bucket:string;path:string}>{
  const {data:auth}=await supabase.auth.getUser();
  if(!auth.user)throw new Error('Du må være innlogget i Olivia OS.');
  const bucket='olivia-farm-documents';
  const dateFolder=new Date().toISOString().slice(0,10);
  const path=auth.user.id+'/'+dateFolder+'/'+Date.now()+'-'+safeFilename(file.name||'farm-document');
  const {error}=await supabase.storage.from(bucket).upload(path,file,{contentType:file.type||undefined,upsert:false});
  if(error)throw new Error('Kunne ikke lagre gårdsdokumentet: '+error.message);
  return{bucket,path};
}

async function upsertProducts(products:FarmProductEvidence[],documentId?:string|null){
  const unique=new Map<string,FarmProductEvidence>();
  for(const product of products){
    const key=normalizeName(product.name);
    if(key&&!unique.has(key))unique.set(key,product);
  }
  for(const [key,product] of unique){
    const {data:existing}=await supabase.from('farm_inputs').select('id,composition,intended_use,dose,organic_note,first_source_document_id,last_source_document_id').eq('normalized_name',key).maybeSingle();
    const row:any={
      id:existing?.id||'input-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),
      normalized_name:key,
      name:product.name,
      composition:product.composition||existing?.composition||null,
      intended_use:product.purpose||existing?.intended_use||null,
      dose:product.dose||existing?.dose||null,
      organic_note:product.organicNote||existing?.organic_note||null,
      last_seen_at:new Date().toISOString(),
    };
    if(existing?.first_source_document_id)row.first_source_document_id=existing.first_source_document_id;
    else if(documentId)row.first_source_document_id=documentId;
    if(documentId)row.last_source_document_id=documentId;
    else if(existing?.last_source_document_id)row.last_source_document_id=existing.last_source_document_id;

    const {error}=await supabase.from('farm_inputs').upsert(row,{onConflict:'normalized_name'});
    if(error)console.warn('[farmJournal] input upsert failed',product.name,error);
  }
}

export async function saveFarmEvidenceImage(input:{
  file:File;
  title:string;
  documentDate:string;
  parcelId?:string|null;
  notes?:string;
}):Promise<string>{
  const {data:auth}=await supabase.auth.getUser();
  if(!auth.user)throw new Error('Du må være innlogget i Olivia OS.');
  const storage=await uploadFarmFile(input.file);
  const documentId='farmdoc-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
  const {error}=await supabase.from('farm_documents').insert({
    id:documentId,
    title:input.title,
    document_kind:'photo',
    evidence_status:'completed',
    document_date:input.documentDate,
    source_name:'Olivia årshjul',
    parcel_id:input.parcelId||null,
    storage_bucket:storage.bucket,
    storage_path:storage.path,
    original_filename:input.file.name||null,
    mime_type:input.file.type||null,
    file_size_bytes:input.file.size||null,
    plain_text:null,
    extracted_summary:'Bilde lagt ved som dokumentasjon på utført arbeid.',
    scan_json:null,
    confidence:1,
    review_status:'verified',
    notes:input.notes?.trim()||null,
    created_by:auth.user.id,
  });
  if(error){
    await supabase.storage.from(storage.bucket).remove([storage.path]).catch(()=>undefined);
    throw new Error(error.message);
  }
  return documentId;
}

export async function saveFarmSource(params:{
  scan:FarmScanResult;
  file?:File|null;
  text?:string;
  parcelId?:string;
  notes?:string;
  verify?:boolean;
}):Promise<string>{
  const {data:auth}=await supabase.auth.getUser();
  if(!auth.user)throw new Error('Du må være innlogget i Olivia OS.');

  let storage:{bucket:string;path:string}|null=null;
  if(params.file)storage=await uploadFarmFile(params.file);

  const documentId='farmdoc-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
  const scan=params.scan;
  const {error:docError}=await supabase.from('farm_documents').insert({
    id:documentId,
    title:scan.title,
    document_kind:scan.documentKind,
    evidence_status:scan.evidenceStatus,
    document_date:scan.documentDate||null,
    source_name:scan.sourceName||null,
    parcel_id:params.parcelId||null,
    storage_bucket:storage?.bucket||'olivia-farm-documents',
    storage_path:storage?.path||null,
    original_filename:params.file?.name||null,
    mime_type:params.file?.type||null,
    file_size_bytes:params.file?.size||null,
    plain_text:params.text?.trim()||null,
    extracted_summary:scan.summary||null,
    scan_json:scan,
    confidence:scan.confidence??null,
    review_status:'needs_review',
    notes:params.notes||null,
    created_by:auth.user.id,
  });
  if(docError){
    if(storage)await supabase.storage.from(storage.bucket).remove([storage.path]).catch(()=>undefined);
    throw new Error(docError.message);
  }

  const sourceEvents:FarmScannedEvent[]=scan.events.length?scan.events:[{
    eventType:'inspection' as FarmEventType,
    eventStatus:(scan.evidenceStatus==='completed'?'completed':scan.evidenceStatus==='planned'?'planned':scan.evidenceStatus==='recommended'?'recommended':scan.evidenceStatus==='ordered'?'ordered':scan.evidenceStatus==='purchased'?'purchased':'observed') as FarmEventStatus,
    title:scan.title,
    description:scan.summary,
    occurredOn:scan.evidenceStatus==='observed'||scan.evidenceStatus==='completed'?scan.documentDate:null,
    plannedFor:scan.evidenceStatus==='planned'||scan.evidenceStatus==='recommended'?scan.documentDate:null,
    periodLabel:scan.documentDate?undefined:'Dato ikke dokumentert',
    datePrecision:scan.documentDate?'exact':'unknown',
    recurrenceCandidate:false,
    products:scan.products,
    confidence:scan.confidence,
  }];
  const events=sourceEvents.map((event,index)=>({
    id:'farmevent-'+Date.now()+'-'+index+'-'+Math.random().toString(36).slice(2,6),
    title:event.title,
    event_type:event.eventType,
    event_status:event.eventStatus,
    occurred_on:event.occurredOn||null,
    planned_for:event.plannedFor||null,
    period_label:event.periodLabel||null,
    date_precision:event.datePrecision||'unknown',
    parcel_id:params.parcelId||null,
    scope:params.parcelId?'parcel':'farm',
    description:event.description||null,
    source_document_id:documentId,
    source_kind:scan.documentKind,
    source_ref:event.sourceRef||null,
    vendor:event.vendor||scan.sourceName||null,
    products:event.products||[],
    amount:event.amount??null,
    currency:event.currency||'EUR',
    tree_count_delta:event.treeCountDelta??null,
    recurrence_candidate:Boolean(event.recurrenceCandidate),
    recurrence_reason:event.recurrenceReason||null,
    confidence:event.confidence??scan.confidence??null,
    verified:false,
  }));

  if(events.length){
    const {error:eventError}=await supabase.from('farm_events').insert(events);
    if(eventError)throw new Error(eventError.message);
  }

  const allProducts=[
    ...scan.products,
    ...scan.events.flatMap(event=>event.products||[]),
  ];
  await upsertProducts(allProducts,documentId);

  if(scan.facts?.length){
    const rows=scan.facts.map((fact,index)=>({
      id:'knowledge-'+documentId+'-'+index,
      knowledge_key:fact.knowledgeKey,
      subject_type:fact.subjectType,
      subject_id:fact.subjectType==='parcel'?(params.parcelId||null):null,
      category:fact.category||'general',
      statement:fact.statement,
      value_json:fact.value??null,
      confidence:fact.confidence??scan.confidence??0.5,
      status:fact.requiresConfirmation?'provisional':'verified',
      learned_from:'document',
      source_document_id:documentId,
      source_ref:scan.title,
      last_confirmed_at:fact.requiresConfirmation?null:new Date().toISOString(),
      notes:fact.requiresConfirmation?'AI fant et mulig faktum som må avklares før det brukes som bekreftet kunnskap.':null,
    }));
    const {error:knowledgeError}=await supabase.from('farm_knowledge_items').insert(rows);
    if(knowledgeError)console.warn('[farmJournal] knowledge insert failed',knowledgeError);
  }

  if(params.verify!==false)await verifyFarmDocument(documentId);

  for(const fact of scan.facts||[]){
    if(!fact.requiresConfirmation&&!fact.question)continue;
    await createFarmQuestion({
      question:fact.question||('Kan du bekrefte dette: '+fact.statement),
      reason:'Olivia fant et mulig faktum i kilden, men sikkerheten er ikke høy nok til å bruke det som fasit uten avklaring.',
      questionType:'confirmation',
      priority:'medium',
      parcelId:params.parcelId,
      agentType:'source_scanner',
      sourceDocumentId:documentId,
      relatedKnowledgeKey:fact.knowledgeKey,
      dedupeKey:'source-fact:'+documentId+':'+normalizeName(fact.knowledgeKey),
    }).catch(()=>null);
  }

  for(const question of scan.questions||[]){
    await createFarmQuestion({
      question:question.question,
      reason:question.reason||'Kildeskanneren trenger avklaring før informasjonen kan brukes sikkert.',
      questionType:'clarification',
      priority:question.priority||'medium',
      parcelId:params.parcelId,
      agentType:'source_scanner',
      sourceDocumentId:documentId,
      relatedKnowledgeKey:question.relatedKnowledgeKey,
      dedupeKey:'source-question:'+documentId+':'+normalizeName(question.question),
    }).catch(()=>null);
  }

  for(const warning of scan.warnings||[]){
    await createFarmQuestion({
      question:'Kan du avklare dette fra «'+scan.title+'»: '+warning,
      reason:'Kildeskanneren markerte dette som usikkert. Olivia lagrer heller et spørsmål enn å gjøre en antakelse.',
      questionType:'clarification',
      priority:'medium',
      parcelId:params.parcelId,
      agentType:'source_scanner',
      sourceDocumentId:documentId,
      dedupeKey:'source-warning:'+documentId+':'+normalizeName(warning),
    }).catch(()=>null);
  }

  if(!params.parcelId&&sourceEvents.some(event=>event.eventType==='planting'||event.treeCountDelta!=null)){
    await createFarmQuestion({
      question:'Hvilken parsell eller sone gjelder «'+scan.title+'»?',
      reason:'Kilden inneholder planting eller treantall, men ingen parsell er bekreftet. Olivia skal ikke flytte tredata til feil parsell.',
      questionType:'missing_fact',
      priority:'high',
      agentType:'source_scanner',
      sourceDocumentId:documentId,
      relatedKnowledgeKey:'source.'+documentId+'.parcel_scope',
      dedupeKey:'source-parcel:'+documentId,
    }).catch(()=>null);
  }

  return documentId;
}

export async function verifyFarmDocument(documentId:string){
  const {error}=await supabase.rpc('verify_farm_document',{p_document_id:documentId});
  if(error)throw new Error(error.message);
}

export async function rejectFarmDocument(documentId:string){
  const {error}=await supabase.from('farm_documents').update({review_status:'rejected'}).eq('id',documentId);
  if(error)throw new Error(error.message);
}

export async function fetchFarmDocuments(limit=100):Promise<FarmDocument[]>{
  const {data,error}=await supabase.from('farm_documents').select('*').order('created_at',{ascending:false}).limit(limit);
  if(error)throw new Error(error.message);
  return(data||[]) as FarmDocument[];
}

export async function fetchFarmEvents(limit=200):Promise<FarmEvent[]>{
  const {data,error}=await supabase.from('farm_events').select('*').eq('verified',true).order('occurred_on',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false}).limit(limit);
  if(error)throw new Error(error.message);
  return(data||[]) as FarmEvent[];
}

export async function fetchFarmInputs(){
  const {data,error}=await supabase.from('farm_inputs').select('*').order('name');
  if(error)throw new Error(error.message);
  return data||[];
}


function parseInputLineDate(name:string,fallback?:string|null):string|null{
  const match=String(name||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if(match){
    const dd=match[1].padStart(2,'0');
    const mm=match[2].padStart(2,'0');
    return match[3]+'-'+mm+'-'+dd;
  }
  return fallback||null;
}

function inputEvidenceTruthLabel(status:string,kind:'used'|'application'|'document_line'):FarmInputEvidenceLine['truthLabel']{
  if(kind==='used')return'Bekreftet brukt';
  if(kind==='application')return'Utført behandling';
  if(status==='purchased')return'Innkjøpt';
  if(status==='ordered')return'Bestilt / proforma';
  if(status==='planned')return'Planlagt / tilbud';
  if(status==='recommended')return'Anbefalt';
  return'Dokumentert';
}

function isRelevantInputLine(name:string,category?:string|null){
  const raw=(String(name||'')+' '+String(category||'')).toLowerCase();
  return /sulfat|sprøy|spray|tratamiento|fert|abono|gjød|naturalis|ph control|bio k|terrasorb|terra sorb|cunat|kdos|clin|cobre|amino|potasa|mojante|beauveria/.test(raw);
}

function inputEvidenceSeason(lineDate:string|null,category:string,sourceTitle?:string|null,filename?:string|null){
  if(lineDate)return harvestSeasonForExpense(lineDate,category);
  const yearMatch=(String(filename||'')+' '+String(sourceTitle||'')).match(/\b(20\d{2})\b/);
  if(yearMatch){
    const year=Number(yearMatch[1]);
    return year+'/'+String(year+1).slice(-2);
  }
  return'';
}

export async function fetchFarmInputEvidenceLines(limit=250):Promise<FarmInputEvidenceLine[]>{
  const [docsRes,eventsRes,inputsRes,expensesRes]=await Promise.all([
    supabase.from('farm_documents')
      .select('id,title,document_kind,evidence_status,document_date,source_name,original_filename,scan_json,review_status')
      .eq('review_status','verified')
      .not('scan_json','is',null)
      .order('document_date',{ascending:false,nullsFirst:false})
      .limit(limit),
    supabase.from('farm_events')
      .select('id,title,event_type,event_status,occurred_on,planned_for,products,source_document_id,vendor,currency,verified')
      .eq('verified',true)
      .eq('event_status','completed')
      .order('occurred_on',{ascending:false,nullsFirst:false})
      .limit(limit),
    supabase.from('farm_inputs').select('name,normalized_name,composition,intended_use,dose'),
    supabase.from('farm_expenses')
      .select('id,date,season,category,description,amount,currency,vendor,invoice_number,scan_json,accounting_status')
      .eq('accounting_status','posted')
      .order('date',{ascending:false})
      .limit(limit),
  ]);
  const err=docsRes.error||eventsRes.error||inputsRes.error||expensesRes.error;
  if(err)throw new Error(err.message);

  const catalog=(inputsRes.data||[]) as any[];
  const matchCatalog=(rawName:string)=>{
    const key=normalizeName(rawName);
    return catalog.find(row=>{
      const catalogKey=String(row.normalized_name||normalizeName(row.name||''));
      return key===catalogKey||key.startsWith(catalogKey+' ')||key.includes(' '+catalogKey+' ')||catalogKey.startsWith(key+' ');
    });
  };

  const lines:FarmInputEvidenceLine[]=[];

  for(const event of (eventsRes.data||[]) as any[]){
    for(const product of Array.isArray(event.products)?event.products:[]){
      const name=String(product?.name||'').trim();
      if(!name)continue;
      const cat=matchCatalog(name);
      const date=event.occurred_on||event.planned_for||null;
      lines.push({
        id:'event:'+event.id+':'+lines.length,
        evidenceKind:'used',
        truthLabel:'Bekreftet brukt',
        sourceDocumentId:event.source_document_id||null,
        sourceEventId:event.id,
        sourceTitle:event.title||'Utført driftshendelse',
        documentKind:null,
        evidenceStatus:'completed',
        date,
        season:inputEvidenceSeason(date,'sprøyting',event.title,null),
        supplier:event.vendor||null,
        category:event.event_type||null,
        name,
        productName:cat?.name||name,
        quantity:product?.quantity==null?null:Number(product.quantity),
        unit:product?.unit||null,
        amount:null,
        currency:event.currency||'EUR',
        composition:product?.composition||cat?.composition||null,
        intendedUse:product?.purpose||cat?.intended_use||null,
        dose:product?.dose||cat?.dose||null,
        confirmedUsed:true,
      });
    }
  }

  for(const doc of (docsRes.data||[]) as any[]){
    const scan=doc.scan_json||{};
    const category=String(scan.category||'');
    const currency=String(scan.currency||'EUR');
    const items=Array.isArray(scan.items)?scan.items:[];
    for(let i=0;i<items.length;i++){
      const item=items[i]||{};
      const name=String(item.name||'').trim();
      if(!name||!isRelevantInputLine(name,category))continue;
      const application=/sulfat|sprøy|spray|tratamiento/i.test(name)&&doc.evidence_status==='completed';
      const lineDate=parseInputLineDate(name,doc.document_date||null);
      const inputCategory=application?'sprøyting':(category||'sprøyting');
      const cat=matchCatalog(name);
      lines.push({
        id:'doc:'+doc.id+':'+i,
        evidenceKind:application?'application':'document_line',
        truthLabel:inputEvidenceTruthLabel(doc.evidence_status,application?'application':'document_line'),
        sourceDocumentId:doc.id,
        sourceEventId:null,
        sourceTitle:doc.title||doc.original_filename||'Dokument',
        documentKind:doc.document_kind,
        evidenceStatus:doc.evidence_status,
        date:lineDate,
        season:inputEvidenceSeason(lineDate,inputCategory,doc.title,doc.original_filename),
        supplier:doc.source_name||scan.vendor||null,
        filename:doc.original_filename||null,
        category:inputCategory,
        name,
        productName:cat?.name||name,
        quantity:item.quantity==null?null:Number(item.quantity),
        unit:item.unit||null,
        unitPrice:item.unitPrice==null?null:Number(item.unitPrice),
        amount:item.amount==null?null:Number(item.amount),
        currency,
        composition:cat?.composition||null,
        intendedUse:cat?.intended_use||null,
        dose:cat?.dose||null,
        confirmedUsed:false,
      });
    }
  }

  for(const expense of (expensesRes.data||[]) as any[]){
    const items=Array.isArray(expense.scan_json?.items)?expense.scan_json.items:[];
    if(items.length)continue;
    if(!isRelevantInputLine(expense.description||'',expense.category||''))continue;
    const date=expense.date||null;
    const category=String(expense.category||'sprøyting');
    lines.push({
      id:'expense:'+expense.id,
      evidenceKind:'document_line',
      truthLabel:'Dokumentert',
      sourceDocumentId:null,
      sourceEventId:null,
      sourceTitle:expense.invoice_number?'Bilag '+expense.invoice_number:'Registrert kostnad',
      documentKind:'invoice',
      evidenceStatus:'completed',
      date,
      season:inputEvidenceSeason(date,category,expense.description,null),
      supplier:expense.vendor||null,
      filename:null,
      category,
      name:String(expense.description||'Sprøytemidler / gjødsel'),
      productName:null,
      quantity:null,
      unit:null,
      unitPrice:null,
      amount:expense.amount==null?null:Number(expense.amount),
      currency:expense.currency||'EUR',
      composition:null,
      intendedUse:null,
      dose:null,
      confirmedUsed:false,
      detailsMissing:true,
    });
  }

  return lines.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||a.name.localeCompare(b.name,'no'));
}

export async function confirmFarmInputUsage(input:{
  occurredOn:string;
  parcelId?:string|null;
  eventType:'spraying'|'fertilization';
  sourceDocumentId?:string|null;
  sourceTitle?:string;
  supplier?:string|null;
  notes?:string;
  products:FarmProductEvidence[];
}):Promise<string>{
  const occurredOn=String(input.occurredOn||'').trim();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(occurredOn))throw new Error('Velg faktisk dato for behandlingen.');
  const products=(input.products||[])
    .map(product=>normalizeProduct(product))
    .filter(product=>product.name);
  if(!products.length)throw new Error('Velg minst ett middel som faktisk ble brukt.');

  const sourceKey=input.sourceDocumentId||normalizeName(input.sourceTitle||'manual');
  const parcelKey=input.parcelId||'farm';
  const sourceRef='input-use:'+sourceKey+':'+occurredOn+':'+parcelKey+':'+input.eventType;

  const existing=await supabase.from('farm_events').select('id').eq('source_ref',sourceRef).eq('event_status','completed').maybeSingle();
  if(existing.error)throw new Error(existing.error.message);
  if(existing.data?.id)throw new Error('Denne behandlingen er allerede bekreftet for samme dato og område.');

  const eventId='farmevent-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
  const title=(input.eventType==='fertilization'?'Gjødsling':'Sprøyting')+' · '+products.map(p=>p.name).join(', ');
  const {error}=await supabase.from('farm_events').insert({
    id:eventId,
    title,
    event_type:input.eventType,
    event_status:'completed',
    occurred_on:occurredOn,
    planned_for:null,
    period_label:null,
    date_precision:'exact',
    parcel_id:input.parcelId||null,
    scope:input.parcelId?'parcel':'farm',
    description:input.notes?.trim()||'Bruk av innsatsmidler bekreftet manuelt i Olivia.',
    source_document_id:input.sourceDocumentId||null,
    source_kind:'user_confirmation',
    source_ref:sourceRef,
    vendor:input.supplier||null,
    products,
    amount:null,
    currency:'EUR',
    tree_count_delta:null,
    recurrence_candidate:true,
    recurrence_reason:'Bekreftet faktisk bruk av innsatsmidler.',
    confidence:1,
    verified:true,
  });
  if(error)throw new Error(error.message);

  await upsertProducts(products,input.sourceDocumentId||null);
  return eventId;
}

export async function addManualYearWheelItem(input:{id:string;year:number;month:number;title:string;activityType:FarmEventType;parcelId?:string;notes?:string}):Promise<FarmYearWheelItem>{
  if(!input.id||!Number.isInteger(input.year)||input.year<2000||input.year>2100||!Number.isInteger(input.month)||input.month<1||input.month>12||!input.title.trim())throw new Error('Velg år, måned og en tydelig aktivitet.');
  if(!allowedEventTypes.includes(input.activityType))throw new Error('Ugyldig aktivitetstype.');
  const {data,error}=await supabase.from('farm_year_wheel_items').insert({
    id:input.id,title:input.title.trim(),activity_type:input.activityType,target_year:input.year,target_month:input.month,
    parcel_id:input.parcelId||null,basis:'manual',status:'suggested',notes:input.notes?.trim()||null
  }).select('*').single();
  if(error)throw new Error(error.message);
  return data as FarmYearWheelItem;
}

export async function fetchYearWheel(year:number):Promise<FarmYearWheelItem[]>{
  const {data,error}=await supabase.from('farm_year_wheel_items').select('*').eq('target_year',year).order('target_month').order('target_day');
  if(error)throw new Error(error.message);
  return(data||[]) as FarmYearWheelItem[];
}

export async function updateYearWheelStatus(
  id:string,
  status:FarmYearWheelItem['status'],
  input:{postponedUntil?:string|null;postponedReason?:string|null}={}
){
  const now=new Date().toISOString();
  const patch:any={status,updated_at:now,status_changed_at:now};

  if(status==='in_progress'){
    const {data:existing,error:readError}=await supabase.from('farm_year_wheel_items').select('started_at').eq('id',id).maybeSingle();
    if(readError)throw new Error(readError.message);
    patch.started_at=existing?.started_at||now;
    patch.postponed_until=null;
    patch.postponed_reason=null;
  }else if(status==='postponed'){
    patch.postponed_until=input.postponedUntil||null;
    patch.postponed_reason=input.postponedReason?.trim()||null;
  }else if(status==='approved'){
    patch.postponed_until=null;
    patch.postponed_reason=null;
  }else if(status==='done'||status==='skipped'){
    patch.postponed_until=null;
    patch.postponed_reason=null;
  }

  const {error}=await supabase.from('farm_year_wheel_items').update(patch).eq('id',id);
  if(error)throw new Error(error.message);
}

export async function completeYearWheelItem(item:FarmYearWheelItem, input:{
  occurredOn?:string;
  notes?:string;
  parcelId?:string|null;
  productName?:string;
  productQuantity?:number|null;
  productUnit?:string;
  evidenceDocumentId?:string|null;
}={}){
  const occurredOn=input.occurredOn||new Date().toISOString().slice(0,10);
  const sourceRef='year-wheel:'+item.id;
  const parcelId=input.parcelId===undefined?(item.parcel_id||null):input.parcelId;
  const cleanProductName=String(input.productName||'').trim();
  const productQuantity=input.productQuantity==null?null:Number(input.productQuantity);
  if(productQuantity!=null&&(!Number.isFinite(productQuantity)||productQuantity<0))throw new Error('Mengde må være 0 eller mer.');
  const products:FarmProductEvidence[]=cleanProductName?[{
    name:cleanProductName,
    quantity:productQuantity,
    unit:String(input.productUnit||'').trim()||undefined,
  }]:[];

  const existing=await supabase.from('farm_events').select('id').eq('source_ref',sourceRef).eq('event_status','completed').maybeSingle();
  if(existing.error)throw new Error(existing.error.message);

  if(!existing.data){
    const eventType=allowedEventTypes.includes(item.activity_type as FarmEventType)?item.activity_type as FarmEventType:'other';
    const {error:eventError}=await supabase.from('farm_events').insert({
      id:'farmevent-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),
      title:item.title,
      event_type:eventType,
      event_status:'completed',
      occurred_on:occurredOn,
      planned_for:null,
      period_label:null,
      date_precision:'exact',
      parcel_id:parcelId,
      scope:parcelId?'parcel':'farm',
      description:[item.notes,input.notes].filter(Boolean).join(' · ')||'Utført fra Olivia årshjul.',
      source_document_id:input.evidenceDocumentId||null,
      source_kind:input.evidenceDocumentId?'photo':'year_wheel',
      source_ref:sourceRef,
      vendor:null,
      products,
      amount:null,
      currency:'EUR',
      tree_count_delta:null,
      recurrence_candidate:item.basis!=='manual'&&eventType!=='planting'&&eventType!=='purchase',
      recurrence_reason:item.basis!=='manual'&&eventType!=='planting'&&eventType!=='purchase'?'Bekreftet utført aktivitet fra årshjulet.':null,
      confidence:1,
      verified:true,
    });
    if(eventError)throw new Error(eventError.message);
    if(products.length)await upsertProducts(products,input.evidenceDocumentId||null);
  }

  await updateYearWheelStatus(item.id,'done');
}

export async function addRainMeasurement(input:{measuredOn:string;mm:number;parcelId?:string;notes?:string;source?:RainMeasurement['source']}){
  if(!Number.isFinite(input.mm)||input.mm<0)throw new Error('Regnmengde må være 0 mm eller mer.');
  const {data:auth}=await supabase.auth.getUser();
  const {error}=await supabase.from('rain_measurements').insert({
    id:'rain-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),
    measured_on:input.measuredOn,
    mm:input.mm,
    source:input.source||'manual_gauge',
    parcel_id:input.parcelId||null,
    notes:input.notes||null,
    created_by:auth.user?.id||null,
  });
  if(error)throw new Error(error.message);
}

export async function fetchRainMeasurements(limit=365):Promise<RainMeasurement[]>{
  const {data,error}=await supabase.from('rain_measurements').select('*').order('measured_on',{ascending:false}).limit(limit);
  if(error)throw new Error(error.message);
  return(data||[]) as RainMeasurement[];
}

export async function fetchFarmContextImages(parcelId?:string,limit=6):Promise<Array<{url:string;title:string;observedAt:string;parcelId?:string}>>{
  let observations=supabase.from('farm_observations').select('title,observed_at,parcel_id,image_urls').not('image_urls','is',null).order('observed_at',{ascending:false}).limit(30);
  // Analysis evidence also includes photos without GEO coordinates.
  let evidence=supabase.from('farm_media_evidence').select('media_url,source_module,parcel_id,created_at,geo_captured_at').eq('media_kind','photo').order('created_at',{ascending:false}).limit(30);
  if(parcelId){observations=observations.eq('parcel_id',parcelId);evidence=evidence.eq('parcel_id',parcelId);}
  const [obs,media]=await Promise.all([observations,evidence]);
  if(obs.error||media.error)throw Error('Kunne ikke hente fullstendig bildehistorikk.');
  const out:Array<{url:string;title:string;observedAt:string;parcelId?:string}>=[];
  for(const row of obs.data||[])for(const url of Array.isArray(row.image_urls)?row.image_urls:[]){
    if(typeof url==='string'&&url)out.push({url,title:String(row.title||'Feltbilde'),observedAt:String(row.observed_at||''),parcelId:row.parcel_id||undefined});
  }
  const labels:Record<string,string>={field_consultant:'Feltanalyse',pruning:'Beskjæringsanalyse',pruning_outcome:'Etterbilde',fixed_point_check:'Kontrollbilde',variety_reference:'Sortsreferanse'};
  for(const row of media.data||[]){
    if(typeof row.media_url==='string'&&row.media_url)out.push({url:row.media_url,title:labels[row.source_module]||'Gårdsbilde',observedAt:String(row.geo_captured_at||row.created_at||''),parcelId:row.parcel_id||undefined});
  }
  const seen=new Set<string>();
  return out.sort((a,b)=>b.observedAt.localeCompare(a.observedAt)).filter(item=>{if(seen.has(item.url))return false;seen.add(item.url);return true;}).slice(0,limit);
}

export async function getFarmDocumentUrl(doc:Pick<FarmDocument,'storage_bucket'|'storage_path'>):Promise<string|null>{
  if(!doc.storage_path)return null;
  const {data,error}=await supabase.storage.from(doc.storage_bucket||'olivia-farm-documents').createSignedUrl(doc.storage_path,900);
  if(error)throw new Error(error.message);
  return data.signedUrl;
}

export async function fetchFarmTruthSummary(){
  const currentYear=new Date().getFullYear();
  const [docs,events,currentWheel,nextWheel,rain,parcelsRes,observationsRes]=await Promise.all([
    fetchFarmDocuments(50),
    fetchFarmEvents(100),
    fetchYearWheel(currentYear),
    fetchYearWheel(currentYear+1),
    fetchRainMeasurements(120),
    supabase.from('parcels').select('id,name,tree_count,tree_variety').order('name'),
    supabase.from('farm_observations').select('id,title,observed_at,parcel_id,category').order('observed_at',{ascending:false}).limit(300),
  ]);
  const wheel=[...currentWheel,...nextWheel];
  const today=new Date();
  today.setHours(12,0,0,0);
  const since30=new Date(today);since30.setDate(since30.getDate()-30);
  const rain30=rain.filter(row=>new Date(row.measured_on+'T12:00:00')>=since30).reduce((sum,row)=>sum+Number(row.mm||0),0);
  const upcoming=wheel.filter(item=>item.status!=='done'&&item.status!=='skipped').filter(item=>{
    const target=item.target_day
      ?new Date(item.target_year,item.target_month-1,item.target_day)
      :new Date(item.target_year,item.target_month,0);
    const diff=(target.getTime()-today.getTime())/86400000;
    return diff>=-14&&diff<=180;
  });
  const observations=observationsRes.data||[];
  const latestObservationByParcel:Record<string,any>={};
  for(const observation of observations as any[]){
    const key=observation.parcel_id||'farm';
    if(!latestObservationByParcel[key])latestObservationByParcel[key]=observation;
  }

  const latestEventByParcel:Record<string,any>={};
  for(const event of events as any[]){
    const key=event.parcel_id||'farm';
    if(!latestEventByParcel[key])latestEventByParcel[key]=event;
  }

  return{
    documents:docs,
    events,
    observations,
    latestObservationByParcel,
    latestEventByParcel,
    yearWheel:wheel,
    rain,
    parcels:parcelsRes.data||[],
    needsReview:docs.filter(doc=>doc.review_status==='needs_review').length,
    completedEvents:events.filter(event=>event.event_status==='completed').length,
    upcoming,
    rain30,
    treeCount:(parcelsRes.data||[]).reduce((sum:number,row:any)=>sum+Number(row.tree_count||0),0),
  };
}

export async function buildFarmContext(parcelId?:string):Promise<string>{
  const [eventsRes,obsRes,rainRes,parcelRes]=await Promise.all([
    supabase.from('farm_events').select('title,event_type,event_status,occurred_on,planned_for,period_label,description,products,tree_count_delta').eq('verified',true).or(parcelId?'parcel_id.eq.'+parcelId+',parcel_id.is.null':'parcel_id.is.null').order('created_at',{ascending:false}).limit(30),
    supabase.from('farm_observations').select('title,category,notes,observed_at').or(parcelId?'parcel_id.eq.'+parcelId+',parcel_id.is.null':'parcel_id.is.null').order('observed_at',{ascending:false}).limit(12),
    supabase.from('rain_measurements').select('measured_on,mm,source').order('measured_on',{ascending:false}).limit(30),
    parcelId?supabase.from('parcels').select('id,name,tree_count,tree_variety,irrigation_status').eq('id',parcelId).maybeSingle():Promise.resolve({data:null,error:null} as any),
  ]);
  const lines:string[]=[];
  const failed=[['Driftshistorikk',eventsRes.error],['Feltobservasjoner',obsRes.error],['Regnmålinger',rainRes.error],['Parsellregister',parcelRes.error]].filter(([,error])=>!!error).map(([label])=>label);
  if(failed.length)lines.push('KILDER UTILGJENGELIGE: '+failed.join(', ')+'. Ikke tolk dette som at data ikke finnes.');
  const parcel:any=parcelRes.data;
  if(parcel)lines.push('PARSELL: '+parcel.name+' · registrert treantall '+(parcel.tree_count??'ukjent')+' · sort '+(parcel.tree_variety||'ukjent')+' · vanning '+(parcel.irrigation_status||'ukjent'));
  const events=(eventsRes.data||[]) as any[];
  if(events.length){
    lines.push('VERIFISERT DRIFTSHISTORIKK:');
    events.slice(0,15).forEach(event=>lines.push('- '+(event.occurred_on||event.planned_for||event.period_label||'dato ukjent')+' · '+event.event_status+' · '+event.title+(event.description?' · '+event.description:'')));
  }
  const observations=(obsRes.data||[]) as any[];
  if(observations.length){
    lines.push('FELTOBSERVASJONER:');
    observations.slice(0,8).forEach(obs=>lines.push('- '+String(obs.observed_at).slice(0,10)+' · '+obs.category+' · '+obs.title+(obs.notes?' · '+obs.notes:'')));
  }
  const rain=(rainRes.data||[]) as any[];
  if(rain.length){
    lines.push('MANUELLE/REGISTRERTE REGNMÅLINGER:');
    rain.slice(0,12).forEach(row=>lines.push('- '+row.measured_on+' · '+row.mm+' mm · '+row.source));
  }
  return lines.join('\n').slice(0,12000);
}
