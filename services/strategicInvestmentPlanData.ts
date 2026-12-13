import {supabase} from './supabaseClient';
import {sameStrategicPlan,type StrategicPlan,type SavedStrategicPlan} from './strategicInvestmentPlan';
const columns='id,name,notes,entries,funding,model_version,created_at';
export async function saveStrategicPlan(row:StrategicPlan){
 const {error}=await supabase.from('investment_plans').upsert(row,{onConflict:'id',ignoreDuplicates:true});
 if(error)throw Error('Lagring kunne ikke bekreftes. Prøv samme versjon igjen.');
 const read=await supabase.from('investment_plans').select(columns).eq('id',row.id).single();
 if(read.error||!read.data||!sameStrategicPlan(row,read.data as SavedStrategicPlan))throw Error('Lagring ikke bekreftet. Ingen tidligere planer overskrives.');
}
export async function fetchStrategicPlans(){
 const {data,error,count}=await supabase.from('investment_plans').select('id,name,notes,model_version,created_at',{count:'exact'}).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(30);
 if(error||!data||count===null)throw Error('Kunne ikke hente utviklingsplaner.');
 return {rows:data as Pick<SavedStrategicPlan,'id'|'name'|'notes'|'model_version'|'created_at'>[],total:count};
}

export async function fetchStrategicPlan(id:string){
 const {data,error}=await supabase.from('investment_plans').select(columns).eq('id',id).single();
 if(error||!data)throw Error('Kunne ikke åpne planen.');
 return data as SavedStrategicPlan;
}
