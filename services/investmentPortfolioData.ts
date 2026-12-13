import {supabase} from './supabaseClient';
import {sameInvestmentSnapshot,type InvestmentSnapshot,type SavedInvestment} from './investmentPortfolio';
const columns='id,name,basis,input,model_version,created_at';
export async function saveInvestmentScenario(row:InvestmentSnapshot){
 const {error}=await supabase.from('investment_scenarios').upsert(row,{onConflict:'id',ignoreDuplicates:true});
 if(error)throw Error('Lagring kunne ikke bekreftes. Prøv samme lagring igjen.');
 const read=await supabase.from('investment_scenarios').select(columns).eq('id',row.id).single();
 if(read.error||!read.data||!sameInvestmentSnapshot(row,read.data as SavedInvestment))throw Error('Lagring ikke bekreftet. Ingen eksisterende scenarioer overskrives.');
}
export async function fetchInvestmentScenarios(){
 const {data,error,count}=await supabase.from('investment_scenarios').select(columns,{count:'exact'}).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100);
 if(error||!data||count===null)throw Error('Kunne ikke hente investeringsporteføljen.');
 return {rows:data as SavedInvestment[],total:count};
}
