import {supabase} from './supabaseClient';
import {validCircular,sameCircular,type CircularEvent} from './circularFarmMetrics';
const columns='id,parcel_id,title,event_type,event_status,verified,date_precision,scope,occurred_on,source_kind,description,circular_kind,circular_material,circular_kg,circular_mass_basis,circular_start,circular_birds';
export async function saveCircular(o:CircularEvent){
 if(!validCircular(o))throw Error('Kontroller registreringen.');
 const {error}=await supabase.from('farm_events').upsert(o,{onConflict:'id',ignoreDuplicates:true});
 if(error)throw Error('Lagring kunne ikke bekreftes. Prøv samme registrering igjen.');
 const read=await supabase.from('farm_events').select(columns).eq('id',o.id).single();
 if(read.error||!read.data||!sameCircular(o,read.data as CircularEvent))throw Error('Lagring ikke bekreftet. Ingen eksisterende hendelse overskrives.');
}
export async function fetchCircular(parcelId:string,year:number){
 if(!parcelId||!Number.isInteger(year)||year<2000||year>2100)throw Error('Ugyldig historikkvalg.');
 const from=year+'-01-01',to=(year+1)+'-01-01';
 const [events,applications]=await Promise.all([
  supabase.from('farm_events').select(columns,{count:'exact'}).eq('parcel_id',parcelId).not('circular_kind','is',null).gte('occurred_on',from).lt('occurred_on',to).order('occurred_on',{ascending:false}).order('id',{ascending:false}).limit(250),
  supabase.from('field_operations').select('id,date,product_name,total_quantity,quantity_unit',{count:'exact'}).eq('parcel_id',parcelId).eq('operation_type','fertilization').gte('date',from).lt('date',to).order('date',{ascending:false}).order('id',{ascending:false}).limit(250)
 ]);
 return {events:events.error||!events.data||events.count===null?null:{rows:events.data as CircularEvent[],total:events.count},applications:applications.error||!applications.data||applications.count===null?null:{rows:applications.data,total:applications.count}};
}
