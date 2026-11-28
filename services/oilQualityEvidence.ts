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
