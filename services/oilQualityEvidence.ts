import type { Batch } from '../types';

export type OilQualityEvidence = {
  pressed_on?: string;
  harvest_to_press_hours?: number;
  processing_temperature_c?: number;
  maturity_index?: number;
  lab_name?: string;
  lab_report_reference?: string;
  lab_analysis_date?: string;
  sensory_notes?: string;
  fruit_condition?: string;
  extraction_method?: string;
  malaxation_minutes?: number;
  lab_sample_id?: string;
  phenol_method?: string;
  phenol_analyte?: string;
  panel_report_reference?: string;
  storage_notes?: string;
  share_process_data?: boolean;
};

export function readOilQualityEvidence(metadata?: Record<string, unknown>): OilQualityEvidence {
  const raw = metadata?.oil_quality_evidence;
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as OilQualityEvidence : {};
}

export function recordedNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export function oilLitersPer100Kg(batch: Pick<Batch, 'weight'|'oilYieldLiters'>): number | undefined {
  const liters = recordedNumber(batch.oilYieldLiters);
  const kg = recordedNumber(batch.weight);
  return liters != null && kg != null && kg > 0 && liters >= 0 ? Math.round(liters / kg * 1000) / 10 : undefined;
}

export function publicOilProcess(metadata?: Record<string, unknown>) {
  const e = readOilQualityEvidence(metadata);
  if (e.share_process_data !== true) return {};
  return {
    pressed_on: typeof e.pressed_on === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.pressed_on) ? e.pressed_on : undefined,
    harvest_to_press_hours: recordedNumber(e.harvest_to_press_hours),
    processing_temperature_c: recordedNumber(e.processing_temperature_c),
    maturity_index: recordedNumber(e.maturity_index),
  };
}

export type OilEvidenceCheck={id:string;label:string;recorded:boolean;guidance:string};
// A documentation checklist, not a quality score, compliance classifier or release gate.
// A reference number is not independent verification of the report.
export function oilEvidenceChecks(batch:Pick<Batch,'yieldType'|'weight'|'oilYieldLiters'|'qualityMetrics'|'metadata'>):OilEvidenceCheck[]{
 if(batch.yieldType!=='Oil')return [];
 const e=readOilQualityEvidence(batch.metadata),m=batch.qualityMetrics;
 const text=(v:unknown)=>typeof v==='string'&&v.trim().length>0;
 const num=(v:unknown,min=0,max=Infinity)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 const date=(v:unknown)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 return [
  {id:'fruit',label:'Råvare og modning',recorded:text(e.fruit_condition)&&num(e.maturity_index,0,7),guidance:'Frukttilstand og dokumentert modningsindeks; hold skadde partier adskilt.'},
  {id:'extraction',label:'Ekstraksjon',recorded:date(e.pressed_on)&&num(e.harvest_to_press_hours)&&num(e.processing_temperature_c)&&num(e.malaxation_minutes)&&text(e.extraction_method),guidance:'Pressedato, faktisk tidsintervall, temperatur, malakseringstid og metode.'},
  {id:'yield',label:'Faktisk volumutbytte',recorded:num(batch.weight,0)&&batch.weight>0&&num(batch.oilYieldLiters,0)&&batch.oilYieldLiters!>0,guidance:'Registrer kg råvare og liter olje; L/100 kg er ikke masseprosent.'},
  {id:'sample',label:'Prøve og laboratoriereferanse',recorded:text(e.lab_name)&&text(e.lab_sample_id)&&text(e.lab_report_reference)&&date(e.lab_analysis_date),guidance:'Laboratorium, prøve-ID, rapport og analysedato. Kontroller at prøven gjelder dette partiet.'},
  {id:'chemistry',label:'Registrerte grunnverdier',recorded:num(m?.acidity)&&num(m?.peroxide)&&num(m?.k232)&&num(m?.k270)&&typeof m?.deltaK==='number'&&Number.isFinite(m.deltaK),guidance:'Syre, peroksid og UV-verdier; full kategori- og renhetskontroll krever mer.'},
  {id:'phenols',label:'Fenolanalyse med metode',recorded:num(m?.phenols)&&text(e.phenol_method)&&text(e.phenol_analyte),guidance:'mg/kg må knyttes til eksakt metode og analyttgruppe; ikke utled helsepåstand fra totalfenoler.'},
  {id:'panel',label:'Sensorisk panelrapport',recorded:text(e.panel_report_reference),guidance:'Referanse til faktisk panelrapport; private smaksnotater er ikke formell klassifisering.'},
  {id:'storage',label:'Lagringshistorikk',recorded:text(batch.metadata?.tank_id)&&text(e.storage_notes),guidance:'Tank, filtrering/håndtering, temperatur, lys og oksygenkontroll.'},
 ];
}
