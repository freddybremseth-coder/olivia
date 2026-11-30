import React,{useEffect,useMemo,useState}from'react';
import{CheckCircle2,Factory,FlaskConical,Loader2,Save,Scale,X}from'lucide-react';
import type{Batch,ProductionStage}from'../types';
import{upsertBatch}from'../services/db';
import { readOilQualityEvidence, oilLitersPer100Kg, oilEvidenceChecks, type OilQualityEvidence } from '../services/oilQualityEvidence';
import CostSuggestionReview from './CostSuggestionReview';
import TableOliveJournalPanel from './TableOliveJournalPanel';
import {readTableJournal,unresolvedJournalDeviations,type JournalEntry} from '../services/tableOliveJournal';

const TABLE_RECORD_FIELDS=[['process_ref','Validert prosess / SOP-versjon'],['measurement_ref','Målejournal (pH, salt med enhet, temperatur, prøvetid/metode)'],['marinade_ref','Vurdering av sluttlake og marinade (også ved uendret prosess)'],['packaging_ref','Emballasje, lagring, merking og holdbarhetsvurdering'],['release_ref','Signert frigivelsesdokument (lot-ID og dato)']] as const;
type TableEvidence=Partial<Record<typeof TABLE_RECORD_FIELDS[number][0],string>> & {deviation_state?:'unknown'|'open'|'resolved'};
function readTableEvidence(metadata:Batch['metadata']):TableEvidence{
 const raw=metadata?.table_olive_evidence; const result:TableEvidence={};
 if(!raw||typeof raw!=='object')return result;
 for(const [key] of TABLE_RECORD_FIELDS)if(typeof raw[key]==='string')result[key]=raw[key].slice(0,250);
 if(['unknown','open','resolved'].includes(raw.deviation_state))result.deviation_state=raw.deviation_state;
 return result;
}
function tableStageBlock(stage:ProductionStage,e:TableEvidence,journal:JournalEntry[]){
 if(!['MARINERING','PAKKING','SALG'].includes(stage))return '';
 if(unresolvedJournalDeviations(journal).length)return 'Journalen inneholder uavklarte avvik. Dokumenter avviksbehandling før dette steget.';
 if(e.deviation_state!=='resolved')return 'Avvik må være vurdert og ingen uavklarte avvik kan gjenstå før dette steget.';
 if(!e.process_ref?.trim()||!e.measurement_ref?.trim()||!e.marinade_ref?.trim())return 'Registrer referanser til validert prosess, målejournal og vurdering av sluttlake/marinade.';
 if(['PAKKING','SALG'].includes(stage)&&!e.packaging_ref?.trim())return 'Registrer dokumentert vurdering av emballasje, lagring, merking og holdbarhet.';
 if(stage==='SALG'&&!e.release_ref?.trim())return 'Registrer referanse til ansvarlig signert frigivelse. Olivia godkjenner ikke mattrygghet.';
 return '';
}
const input='w-full rounded-xl border border-white/10 bg-black/40 px-3 py-3 text-white outline-none focus:border-green-500/50';
const OIL_STAGES:ProductionStage[]=['MOTTATT','PRESSING','DEKANTERING','LAGRING_TANK','ANALYSE','PAKKING','SALG'];
const TABLE_STAGES:ProductionStage[]=['PLUKKING','LAKE','SKYLLING','MARINERING','LAGRING','PAKKING','SALG'];
const label=(s?:ProductionStage)=>({MOTTATT:'Mottatt',PRESSING:'Pressing',DEKANTERING:'Dekantering',LAGRING_TANK:'Tanklagring',ANALYSE:'Analyse',PLUKKING:'Plukking',LAKE:'Lake',SKYLLING:'Skylling',MARINERING:'Marinering',LAGRING:'Lagring',PAKKING:'Pakking',SALG:'Klar for salg'} as any)[s||'']||s||'Ikke startet';

const BatchProductionWorkflow:React.FC<{
 batches:Batch[];
 onSaved:()=>void;
 initialBatchId?:string|null;
 onContextConsumed?:()=>void;
}>=({batches,onSaved,initialBatchId,onContextConsumed})=>{
 const active=useMemo(()=>batches.filter(b=>b.status==='ACTIVE'),[batches]);
 const [selected,setSelected]=useState<Batch|null>(null),[saving,setSaving]=useState(false),[error,setError]=useState('');
 const [handledInitialBatchId,setHandledInitialBatchId]=useState('');
 const [stage,setStage]=useState<ProductionStage>('MOTTATT'),[oilLiters,setOilLiters]=useState(''),[tableKg,setTableKg]=useState('');
 const [quality,setQuality]=useState<Batch['quality']>('Standard'),[score,setScore]=useState(''),[acidity,setAcidity]=useState(''),[peroxide,setPeroxide]=useState(''),[phenols,setPhenols]=useState(''),[k232,setK232]=useState(''),[k270,setK270]=useState(''),[deltaK,setDeltaK]=useState('');
 const [location,setLocation]=useState(''),[tank,setTank]=useState(''),[processDate,setProcessDate]=useState(new Date().toISOString().slice(0,10)),[notes,setNotes]=useState('');

 const [evidence,setEvidence]=useState<OilQualityEvidence>({});
 const [tableEvidence,setTableEvidence]=useState<TableEvidence>({});
 const [journal,setJournal]=useState<JournalEntry[]>([]);
 const [hours,setHours]=useState(''),[temperature,setTemperature]=useState(''),[maturity,setMaturity]=useState('');
 const open=(b:Batch)=>{setJournal(readTableJournal(b.metadata));setTableEvidence(readTableEvidence(b.metadata));const e=readOilQualityEvidence(b.metadata);setEvidence(e);setHours(e.harvest_to_press_hours==null?'':String(e.harvest_to_press_hours));setTemperature(e.processing_temperature_c==null?'':String(e.processing_temperature_c));setMaturity(e.maturity_index==null?'':String(e.maturity_index));setSelected(b);setStage((b.yieldType==='Oil'?OIL_STAGES:TABLE_STAGES).includes(b.currentStage as ProductionStage)?b.currentStage!:(b.yieldType==='Oil'?'MOTTATT':'PLUKKING'));setOilLiters(b.oilYieldLiters==null?'':String(b.oilYieldLiters));setTableKg(b.tableOliveYieldKg==null?'':String(b.tableOliveYieldKg));setQuality(b.quality||'Standard');setScore(b.qualityScore==null?'':String(b.qualityScore));setAcidity(b.qualityMetrics?.acidity==null?'':String(b.qualityMetrics.acidity));setPeroxide(b.qualityMetrics?.peroxide==null?'':String(b.qualityMetrics.peroxide));setPhenols(b.qualityMetrics?.phenols==null?'':String(b.qualityMetrics.phenols));setK232(b.qualityMetrics?.k232==null?'':String(b.qualityMetrics.k232));setK270(b.qualityMetrics?.k270==null?'':String(b.qualityMetrics.k270));setDeltaK(b.qualityMetrics?.deltaK==null?'':String(b.qualityMetrics.deltaK));setLocation(String(b.metadata?.processing_location||''));setTank(String(b.metadata?.tank_id||''));setProcessDate(String(b.metadata?.last_process_date||new Date().toISOString().slice(0,10)));setNotes('');setError('');};
 useEffect(()=>{
  if(!initialBatchId||initialBatchId===handledInitialBatchId)return;
  const batch=active.find(item=>item.id===initialBatchId);
  if(!batch)return;
  open(batch);
  setHandledInitialBatchId(initialBatchId);
  onContextConsumed?.();
 },[initialBatchId,handledInitialBatchId,active,onContextConsumed]);
 const n=(v:string)=>v.trim()===''?undefined:Number(v);
 const checks=selected?.yieldType==='Oil'?oilEvidenceChecks({...selected,oilYieldLiters:n(oilLiters),qualityMetrics:{...selected.qualityMetrics,acidity:n(acidity),peroxide:n(peroxide),phenols:n(phenols),k232:n(k232),k270:n(k270),deltaK:n(deltaK)},metadata:{...selected.metadata,tank_id:tank,oil_quality_evidence:{...evidence,harvest_to_press_hours:n(hours),processing_temperature_c:n(temperature),maturity_index:n(maturity)}}}):[];
 const saveJournal=async()=>{if(!selected||selected.yieldType!=='Table')return;setSaving(true);setError('');try{
 const evidenceToSave={...tableEvidence,deviation_state:unresolvedJournalDeviations(journal).length?'open' as const:tableEvidence.deviation_state};
 await upsertBatch({...selected,metadata:{...selected.metadata,table_olive_evidence:evidenceToSave,table_olive_journal:journal}});
 setSelected(null);await onSaved();
 }catch(e:any){setError(e?.message||'Kunne ikke lagre journal.');}finally{setSaving(false);}};
 const save=async()=>{if(!selected)return;setSaving(true);setError('');try{
   const validStages=selected.yieldType==='Oil'?OIL_STAGES:TABLE_STAGES;
   if(!validStages.includes(stage))throw new Error('Velg et gyldig produksjonssteg.');
   if(!processDate||processDate<selected.harvestDate.slice(0,10))throw new Error('Produksjonsdato kan ikke være før høstedato.');
   const numericFields=[selected.yieldType==='Oil'?oilLiters:tableKg,score,acidity,peroxide,phenols,k232,k270];
   if(numericFields.some(v=>v.trim()!==''&&(!Number.isFinite(Number(v))||Number(v)<0)))throw new Error('Mengder og analyseverdier må være gyldige, ikke-negative tall.');
   if(deltaK.trim()!==''&&!Number.isFinite(Number(deltaK)))throw new Error('Delta K må være et gyldig tall.');
   const output=n(selected.yieldType==='Oil'?oilLiters:tableKg);
   if(['PAKKING','SALG'].includes(stage)&&!(output!=null&&output>0))throw new Error('Registrer dokumentert positivt produksjonsutbytte før pakking eller salg.');
   if(selected.yieldType==='Table'){
     const block=tableStageBlock(stage,tableEvidence,journal);if(block)throw new Error(block);
   }
   if(selected.yieldType==='Oil'){
     if([hours,temperature,maturity].some(v=>v.trim()!==''&&(!Number.isFinite(Number(v))||Number(v)<0)))throw new Error('Prosesstall må være gyldige, ikke-negative tall.');
     if(evidence.malaxation_minutes!=null&&(!Number.isFinite(evidence.malaxation_minutes)||evidence.malaxation_minutes<0))throw new Error('Malakseringstid må være et gyldig, ikke-negativt tall.');
     if(maturity.trim()!==''&&Number(maturity)>7)throw new Error('Modningsindeks skal være mellom 0 og 7.');
     if(evidence.pressed_on&&evidence.pressed_on<selected.harvestDate.slice(0,10))throw new Error('Pressedato kan ikke være før høsting.');
     if(evidence.lab_analysis_date&&evidence.pressed_on&&evidence.lab_analysis_date<evidence.pressed_on)throw new Error('Analysedato kan ikke være før pressing.');
   }
   const oilEvidence:OilQualityEvidence={...evidence,harvest_to_press_hours:n(hours),processing_temperature_c:n(temperature),maturity_index:n(maturity)};
   const metrics={...selected.qualityMetrics,acidity:n(acidity),peroxide:n(peroxide),phenols:n(phenols),k232:n(k232),k270:n(k270),deltaK:n(deltaK)};
   Object.keys(metrics).forEach(k=>{if((metrics as any)[k]===undefined)delete(metrics as any)[k];});
   const completed=Array.from(new Set([...(selected.completedStages||[]),...(selected.currentStage&&selected.currentStage!==stage?[selected.currentStage]:[])]));
   const updated:Batch={...selected,currentStage:stage,stageStartDate:processDate,completedStages:completed,quality,qualityScore:n(score),oilYieldLiters:selected.yieldType==='Oil'?n(oilLiters):selected.oilYieldLiters,tableOliveYieldKg:selected.yieldType==='Table'?n(tableKg):selected.tableOliveYieldKg,qualityMetrics:Object.keys(metrics).length?metrics:undefined,metadata:{...(selected.metadata||{}),processing_location:location||undefined,tank_id:tank||undefined,last_process_date:processDate,...(selected.yieldType==='Oil'?{oil_quality_evidence:oilEvidence}:{table_olive_evidence:tableEvidence,table_olive_journal:journal})},logs:[...(selected.logs||[]),{stage,startDate:processDate,notes:notes||('Status oppdatert til '+label(stage))}]};
   await upsertBatch(updated);setSelected(null);await onSaved();
 }catch(e:any){setError(e?.message||'Kunne ikke lagre produksjonsdata.');}finally{setSaving(false);}};

 return <div className="rounded-[2rem] border border-blue-500/20 bg-blue-500/[0.05] p-6">
  <div className="flex items-start gap-3"><Factory className="text-blue-400 shrink-0"/><div><p className="text-[10px] uppercase tracking-widest font-black text-blue-400">Produksjonsflyt</p><h3 className="text-xl font-black text-white mt-1">Mottatt råvare → prosess → analyse → pakking</h3><p className="text-xs text-slate-500 mt-2">Oppdater bare når steget faktisk er utført. Labverdier og utbytte blir en del av sporbarheten når de er registrert.</p></div></div>
  <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 mt-5">{active.map(b=><button key={b.id} onClick={()=>open(b)} className="text-left rounded-2xl border border-white/10 bg-black/20 p-4 hover:border-blue-500/30"><div className="flex justify-between gap-3"><div><p className="font-black text-white">{b.traceabilityCode||b.id}</p><p className="text-xs text-slate-500 mt-1">{b.oliveType||'Sort ikke satt'} · {b.yieldType==='Oil'?'Olje':'Bordoliven'} · {b.weight} kg</p></div><span className="text-xs font-bold text-blue-300">{b.yieldType==='Table'&&unresolvedJournalDeviations(readTableJournal(b.metadata)).length?'Uavklarte journalavvik':label(b.currentStage)}</span></div><div className="flex gap-4 mt-3 text-xs text-slate-500">{b.oilYieldLiters!=null&&<span>{b.oilYieldLiters} L olje</span>}{b.tableOliveYieldKg!=null&&<span>{b.tableOliveYieldKg} kg bordoliven</span>}{b.qualityMetrics&&<span className="text-green-400"><CheckCircle2 size={12} className="inline mr-1"/>Kvalitetsdata registrert</span>}</div></button>)}</div>
  {!active.length&&<p className="text-sm text-slate-500 mt-4">Ingen aktive produksjonsbatcher. Opprett batch fra et mottatt høsteparti først.</p>}

  {selected&&<div className="fixed inset-0 z-[2350] flex items-end md:items-start justify-center bg-black/80 p-0 md:px-4 md:pt-14 md:pb-4 backdrop-blur-md"><div className="w-full md:max-w-4xl max-h-[calc(100dvh-4.5rem)] overflow-y-auto rounded-t-[2rem] md:rounded-[2rem] border border-white/15 bg-[#0b0f0c] p-6 shadow-2xl">
   <div className="flex justify-between gap-4"><div><p className="text-[10px] uppercase tracking-widest text-blue-400 font-black">{selected.traceabilityCode||selected.id}</p><h3 className="text-2xl font-black text-white mt-1">Registrer produksjon</h3><p className="text-xs text-slate-500 mt-1">{selected.oliveType} · {selected.weight} kg inn · {selected.yieldType==='Oil'?'olje':'bordoliven'}</p></div><button disabled={saving} onClick={()=>setSelected(null)} className="p-2 text-slate-400"><X/></button></div>
   {error&&<div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-100">{error}</div>}
   <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-5"><label className="text-xs text-slate-400">Steg<select value={stage} onChange={e=>setStage(e.target.value as ProductionStage)} className={input+' mt-1'}>{(selected.yieldType==='Oil'?OIL_STAGES:TABLE_STAGES).map(s=><option key={s} value={s}>{label(s)}</option>)}</select></label><label className="text-xs text-slate-400">Dato<input type="date" value={processDate} onChange={e=>setProcessDate(e.target.value)} className={input+' mt-1'}/></label><label className="text-xs text-slate-400">Intern kvalitetsvurdering<select value={quality} onChange={e=>setQuality(e.target.value as Batch['quality'])} className={input+' mt-1'}><option>Premium</option><option>Good</option><option>Standard</option><option>Commercial</option></select></label></div>
   <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">{selected.yieldType==='Oil'?<label className="text-xs text-slate-400">Produsert olje, liter<input type="number" step="0.01" value={oilLiters} onChange={e=>setOilLiters(e.target.value)} className={input+' mt-1'}/></label>:<label className="text-xs text-slate-400">Bordoliven etter sortering, kg<input type="number" step="0.01" value={tableKg} onChange={e=>setTableKg(e.target.value)} className={input+' mt-1'}/></label>}<label className="text-xs text-slate-400">Prosesseringssted<input value={location} onChange={e=>setLocation(e.target.value)} className={input+' mt-1'} placeholder="Fylles bare hvis dokumentert"/></label><label className="text-xs text-slate-400">Tank / beholder<input value={tank} onChange={e=>setTank(e.target.value)} className={input+' mt-1'} placeholder="Valgfritt"/></label></div>
   {selected.yieldType==='Table'&&<section className="mt-6 rounded-2xl border border-amber-500/25 bg-amber-500/[0.05] p-4">
    <h4 className="font-black text-white">Bordoliven · dokumentasjonskontroll</h4>
    <p className="text-xs text-slate-400 mt-1">Registrer referanser til faktiske dokumenter, ikke antatte målinger eller personopplysninger. Olivia kontrollerer bare at referanser finnes, ikke innholdet, prosessen eller produktets trygghet.</p>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">{TABLE_RECORD_FIELDS.map(([key,title])=><label key={key} className="text-xs text-slate-400">{title}<input maxLength={250} className={input+' mt-1'} value={tableEvidence[key]||''} onChange={e=>setTableEvidence(p=>({...p,[key]:e.target.value}))} placeholder="Dokument-ID / versjon"/></label>)}
    <label className="text-xs text-slate-400">Avviksstatus<select className={input+' mt-1'} value={tableEvidence.deviation_state||'unknown'} onChange={e=>setTableEvidence(p=>({...p,deviation_state:e.target.value as TableEvidence['deviation_state']}))}><option value="unknown">Ikke avklart</option><option value="open">Uavklarte avvik / sperret</option><option value="resolved">Vurdert – ingen uavklarte avvik</option></select></label></div>
    <p className="text-xs text-amber-200 mt-3">{tableStageBlock(stage,tableEvidence,journal)||'Ingen automatisk frigivelse. Kontroll av referanser erstatter ikke virksomhetens HACCP eller ansvarlig faglig beslutning.'}</p>
    <p className="text-xs text-slate-400 mt-2">Ved mistanke om forurensning: sperr fysisk, ikke smak på partiet, og kontakt mattrygghetsansvarlig. Endret marinade krever ny risikovurdering. <a className="underline" href="https://www.boe.es/buscar/act.php?id=BOE-A-2016-11953" target="_blank" rel="noreferrer">Spansk bordolivenstandard</a> · <a className="underline" href="https://eur-lex.europa.eu/eli/reg/2004/852" target="_blank" rel="noreferrer">EU 852/2004</a></p>
    <TableOliveJournalPanel key={selected.id} rows={journal} harvestDate={selected.harvestDate} disabled={saving} onAdd={entry=>{setJournal(p=>[...p,entry]);if(entry.kind==='deviation')setTableEvidence(p=>({...p,deviation_state:'open',release_ref:undefined}));}}/>
    <button type="button" disabled={saving} onClick={saveJournal} className="mt-3 w-full rounded-xl border border-purple-400/40 text-purple-200 py-3 font-bold disabled:opacity-40">Lagre journal og dokumentasjon (uten stegendring)</button>
   </section>}
   {selected.yieldType==='Oil'&&<section className="mt-6 rounded-2xl border border-[#d9b657]/20 bg-[#d9b657]/[0.04] p-4">
     <h4 className="font-black text-white">Pressing og råvarekvalitet</h4>
     <p className="text-xs text-slate-400 mt-1">Registrer bare dokumenterte fakta. Tidsintervallet fylles inn fra faktisk høste- og pressetid, ikke fra automatisk satt dato.</p>
     <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
       <label className="text-xs text-slate-400">Pressedato<input type="date" value={evidence.pressed_on||''} onChange={e=>setEvidence(p=>({...p,pressed_on:e.target.value||undefined}))} className={input+' mt-1'}/></label>
       <label className="text-xs text-slate-400">Timer fra høsting til pressing<input type="number" min="0" step="0.1" value={hours} onChange={e=>setHours(e.target.value)} className={input+' mt-1'}/></label>
       <label className="text-xs text-slate-400">Målt prosesstemperatur (°C)<input type="number" min="0" step="0.1" value={temperature} onChange={e=>setTemperature(e.target.value)} className={input+' mt-1'}/></label>
       <label className="text-xs text-slate-400">Faktisk modningsindeks (0–7)<input type="number" min="0" max="7" step="0.1" value={maturity} onChange={e=>setMaturity(e.target.value)} className={input+' mt-1'}/></label>
     </div>
     <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
<label className="text-xs text-slate-400">Råvarens tilstand<input maxLength={500} value={evidence.fruit_condition||''} onChange={e=>setEvidence(p=>({...p,fruit_condition:e.target.value}))} className={input+' mt-1'} placeholder="Frisk, skadet, sortering eller avvik"/></label>
<label className="text-xs text-slate-400">Ekstraksjonsmetode<input maxLength={500} value={evidence.extraction_method||''} onChange={e=>setEvidence(p=>({...p,extraction_method:e.target.value}))} className={input+' mt-1'} placeholder="Fra møllens prosessdokumentasjon"/></label>
<label className="text-xs text-slate-400">Malakseringstid (minutter)<input type="number" min="0" step="0.1" value={evidence.malaxation_minutes??''} onChange={e=>setEvidence(p=>({...p,malaxation_minutes:e.target.value===''?undefined:Number(e.target.value)}))} className={input+' mt-1'}/></label>
</div>
     <p className="mt-4 text-sm text-green-300 font-bold">Volumutbytte: {oilLiters.trim()!==''&&oilLitersPer100Kg({weight:selected.weight,oilYieldLiters:Number(oilLiters)})!=null?oilLitersPer100Kg({weight:selected.weight,oilYieldLiters:Number(oilLiters)})+' L per 100 kg':'Ikke registrert'}</p>
     <p className="text-xs text-slate-500 mt-1">Liter per 100 kg er ikke masseprosent.</p>
     <label className="flex items-start gap-2 mt-4 text-sm text-slate-300"><input type="checkbox" checked={evidence.share_process_data===true} onChange={e=>setEvidence(p=>({...p,share_process_data:e.target.checked}))} className="mt-1"/><span>Godkjenn disse fire prosessfeltene for neste manuelle publisering av produktlotens QR-side. Ingen automatisk publisering.</span></label>
   </section>}
   <div className="mt-6 flex items-center gap-2"><FlaskConical className="text-purple-400"/><h4 className="font-black text-white">Analyse / kvalitet</h4></div><p className="text-xs text-slate-500 mt-1">La feltene stå tomme til laboratorieresultat eller faktisk måling finnes.</p>
   <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3"><label className="text-xs text-slate-400">Syre %<input type="number" step="0.01" value={acidity} onChange={e=>setAcidity(e.target.value)} className={input+' mt-1'}/></label><label className="text-xs text-slate-400">Peroksid (mEq O₂/kg)<input type="number" step="0.01" value={peroxide} onChange={e=>setPeroxide(e.target.value)} className={input+' mt-1'}/></label><label className="text-xs text-slate-400">Polyfenoler mg/kg<input type="number" step="0.1" value={phenols} onChange={e=>setPhenols(e.target.value)} className={input+' mt-1'}/></label><label className="text-xs text-slate-400">Kvalitetsscore<input type="number" step="0.1" value={score} onChange={e=>setScore(e.target.value)} className={input+' mt-1'}/></label></div>
   <div className="grid grid-cols-3 gap-3 mt-3"><label className="text-xs text-slate-400">K232<input type="number" step="0.001" value={k232} onChange={e=>setK232(e.target.value)} className={input+' mt-1'}/></label><label className="text-xs text-slate-400">K270<input type="number" step="0.001" value={k270} onChange={e=>setK270(e.target.value)} className={input+' mt-1'}/></label><label className="text-xs text-slate-400">ΔK<input type="number" step="0.001" value={deltaK} onChange={e=>setDeltaK(e.target.value)} className={input+' mt-1'}/></label></div>
   {selected.yieldType==='Oil'&&<div className="mt-4 space-y-3">
    <h4 className="font-bold text-white">Dokumentasjon av analyse og smaking</h4>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
     <label className="text-xs text-slate-400">Laboratorium<input value={evidence.lab_name||''} onChange={e=>setEvidence(p=>({...p,lab_name:e.target.value}))} className={input+' mt-1'}/></label>
     <label className="text-xs text-slate-400">Rapportnummer / dokumentreferanse<input value={evidence.lab_report_reference||''} onChange={e=>setEvidence(p=>({...p,lab_report_reference:e.target.value}))} className={input+' mt-1'}/></label>
     <label className="text-xs text-slate-400">Analysedato<input type="date" value={evidence.lab_analysis_date||''} onChange={e=>setEvidence(p=>({...p,lab_analysis_date:e.target.value||undefined}))} className={input+' mt-1'}/></label>
    </div>
    <label className="block text-xs text-slate-400">Sensorisk vurdering (intern)<textarea value={evidence.sensory_notes||''} onChange={e=>setEvidence(p=>({...p,sensory_notes:e.target.value}))} className={input+' mt-1'} placeholder="Fruktighet, bitterhet, pikanthet, aroma og eventuelle avvik."/></label>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
<label className="text-xs text-slate-400">Prøve-ID<input maxLength={500} value={evidence.lab_sample_id||''} onChange={e=>setEvidence(p=>({...p,lab_sample_id:e.target.value}))} className={input+' mt-1'} placeholder="Eksakt ID fra laboratoriet"/></label>
<label className="text-xs text-slate-400">Fenolanalysemetode<input maxLength={500} value={evidence.phenol_method||''} onChange={e=>setEvidence(p=>({...p,phenol_method:e.target.value}))} className={input+' mt-1'} placeholder="F.eks. metode og revisjon fra rapporten"/></label>
<label className="text-xs text-slate-400">Analyttgruppe og uttrykksform<input maxLength={500} value={evidence.phenol_analyte||''} onChange={e=>setEvidence(p=>({...p,phenol_analyte:e.target.value}))} className={input+' mt-1'} placeholder="F.eks. hvilke fenoler og mg/kg-grunnlag"/></label>
<label className="text-xs text-slate-400">Referanse til sensorisk panelrapport<input maxLength={500} value={evidence.panel_report_reference||''} onChange={e=>setEvidence(p=>({...p,panel_report_reference:e.target.value}))} className={input+' mt-1'} placeholder="Kun faktisk rapport"/></label>
</div>
<label className="block text-xs text-slate-400">Lagring og håndtering (intern)<textarea maxLength={2000} value={evidence.storage_notes||''} onChange={e=>setEvidence(p=>({...p,storage_notes:e.target.value}))} className={input+' mt-1'} placeholder="Filtrering, temperatur, oksygen, tank og registrerte avvik."/></label>
<section className="rounded-2xl border border-[#d9b657]/25 bg-[#d9b657]/[0.04] p-4">
<h4 className="font-bold text-white">Dokumentasjon for kvalitetsprofil</h4>
<p className="text-xs text-slate-400 mt-1">{checks.filter(x=>x.recorded).length} av {checks.length} dokumentasjonsområder registrert i skjemaet. Dette er ikke en kvalitetskarakter, uavhengig kontroll, EVOO-klassifisering eller godkjenning for salg.</p>
<div className="mt-3 space-y-3">{checks.map(x=><div key={x.id} className="border-t border-white/10 pt-2"><p className="text-sm font-bold text-white">{x.label} · <span className={x.recorded?'text-green-300':'text-amber-300'}>{x.recorded?'Registrert':'Mangler opplysninger'}</span></p><p className="text-xs text-slate-400 mt-1">{x.guidance}</p></div>)}</div>
<p className="mt-3 text-xs text-slate-400">Full kjemisk renhetskontroll og gyldig panelvurdering må kontrolleres særskilt. Helsepåstander krever dokumentasjon av relevante forbindelser, ikke bare totalfenoler.</p>
</section>
    <p className="text-xs text-slate-500">Referanse og egne smaksnotater er ikke en verifisert laboratorierapport eller formell paneltest. Interne notater publiseres ikke automatisk.</p>
   </div>}
   <label className="block text-xs text-slate-400 mt-3">Notat<textarea value={notes} onChange={e=>setNotes(e.target.value)} className={input+' mt-1 min-h-[90px]'} placeholder="Pressing, temperatur, levering, sensorikk, avvik eller annen faktisk produksjonsinfo."/></label>
   <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-4 flex items-center gap-3"><Scale className="text-green-400"/><div><p className="text-xs text-slate-500">Råvare inn</p><p className="font-black text-white">{selected.weight} kg</p></div></div>
   <div className="mt-4">
    <CostSuggestionReview targetType="batch" targetId={selected.id} eventDate={processDate} stage={stage} compact />
   </div>
   <button onClick={save} disabled={saving} className="mt-5 w-full rounded-2xl bg-blue-500 py-4 font-black text-black disabled:opacity-40 flex items-center justify-center gap-2">{saving?<Loader2 size={18} className="animate-spin"/>:<Save size={18}/>} Lagre produksjonssteg</button>
  </div></div>}
 </div>;
};
export default BatchProductionWorkflow;
