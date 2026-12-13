import {harvestEvidence,type HarvestEvidence,type BatchEvidence} from './harvestEvidence';
const text=(v:unknown)=>typeof v==='string'&&v.trim().length>0?v.trim():null;
const num=(v:unknown,min=0,max=Infinity)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const day=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
export function qualityIntelligence(harvests:HarvestEvidence[],batches:BatchEvidence[],season:string,now=new Date(),complete=true){
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const today=['year','month','day'].map(k=>p.find(x=>x.type===k)?.value).join('-');
 const basis=harvestEvidence(harvests,batches,season,now,complete);
 const rows=basis.linked.filter(x=>x.batch.yield_type==='Oil').map(x=>{
  const e=obj(x.batch.metadata?.oil_quality_evidence),m=obj(x.batch.quality_metrics);
  const pressed=day(e.pressed_on)&&e.pressed_on>=x.harvest.date&&e.pressed_on<=today?e.pressed_on:null;
  const analyzed=day(e.lab_analysis_date)&&e.lab_analysis_date>=x.harvest.date&&e.lab_analysis_date<=today&&(!pressed||e.lab_analysis_date>=pressed)?e.lab_analysis_date:null;
  const lab=text(e.lab_name),sample=text(e.lab_sample_id),report=text(e.lab_report_reference);
  const reportContext=!!(pressed&&analyzed&&lab&&sample&&report);
  const method=text(e.phenol_method),analyte=text(e.phenol_analyte);
  const phenols=num(m.phenols);
  return {...x,pressed,analyzed,lab,sample,report,reportContext,method,analyte,
   hours:pressed?num(e.harvest_to_press_hours):null,
   temperature:pressed?num(e.processing_temperature_c):null,
   maturity:num(e.maturity_index,0,7),
   malaxation:pressed?num(e.malaxation_minutes):null,
   extraction:text(e.extraction_method),fruit:text(e.fruit_condition),
   acidity:num(m.acidity,0,100),peroxide:num(m.peroxide),k232:num(m.k232),k270:num(m.k270),deltaK:num(m.deltaK,-Infinity),
   phenols,panel:text(e.panel_report_reference),storage:text(e.storage_notes)};
 });
 // A reference alone is not proof of an independent lab result. Repeated
 // sample references across batches cannot be treated as independent measurements.
 const sampleCounts=new Map<string,number>();
 const reportKey=(lab:string|null,report:string|null,sample:string|null)=>JSON.stringify([lab,report,sample]);
 for(const b of batches){if(b.yield_type!=='Oil')continue;const e=obj(b.metadata?.oil_quality_evidence);const lab=text(e.lab_name),report=text(e.lab_report_reference),sample=text(e.lab_sample_id);if(lab&&report&&sample){const key=reportKey(lab,report,sample);sampleCounts.set(key,(sampleCounts.get(key)||0)+1);}}
 const groups=new Map<string,typeof rows>();
 let excluded=0;
 for(const x of rows){
  if(!x.reportContext||!x.method||!x.analyte||x.phenols===null||sampleCounts.get(reportKey(x.lab,x.report,x.sample))!==1){excluded++;continue}
  const key=JSON.stringify([x.lab,x.method,x.analyte]);
  const list=groups.get(key)||[];list.push(x);groups.set(key,list);
 }
 return {rows,groups:[...groups].map(([key,points])=>({key,points:points.sort((a,b)=>a.harvest.date.localeCompare(b.harvest.date)||a.batch.id.localeCompare(b.batch.id))})),excluded,unlinked:basis.unlinked};
}
