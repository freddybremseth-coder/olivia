import {supabase} from './supabaseClient';
import type {HarvestEvidence,BatchEvidence} from './harvestEvidence';
export async function fetchHarvestEvidence(){
 const [h,b]=await Promise.all([
 supabase.from('harvest_records').select('id,parcel_id,season,date,variety,kg,net_kg,gross_kg,tare_kg,workflow_status,received_at,destination,batch_id,source,weigh_ticket_number,weigh_ticket_path',{count:'exact'}).order('date',{ascending:false}).order('id',{ascending:false}).limit(1000),
 supabase.from('batches').select('id,parcel_id,olive_type,harvest_date,weight,status,yield_type,oil_yield_liters,table_olive_yield_kg,metadata,quality_metrics',{count:'exact'}).order('harvest_date',{ascending:false}).order('id',{ascending:false}).limit(1000)
 ]);
 if(h.error||b.error||!h.data||!b.data||h.count===null||b.count===null)throw Error('Kunne ikke bekrefte høstings- og batchgrunnlaget.');
 return {harvests:h.data as HarvestEvidence[],batches:b.data as BatchEvidence[],harvestTotal:h.count,batchTotal:b.count,complete:h.count===h.data.length&&b.count===b.data.length};
}
