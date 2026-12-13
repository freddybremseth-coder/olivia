import {supabase} from './supabaseClient';
import {summarizeBudgetEvidence,type IncomeEvidence,type ExpenseEvidence} from './budgetEvidence';
export async function fetchBudgetEvidence(){
 const [income,expenses]=await Promise.all([
  supabase.from('farm_income').select('id,season,amount,currency,status,payment_date',{count:'exact'}).order('id').limit(1000),
  supabase.from('farm_expenses').select('id,season,amount,currency,accounting_status,date',{count:'exact'}).order('id').limit(1000)
 ]);
 if(income.error||expenses.error||!income.data||!expenses.data||income.count!==income.data.length||expenses.count!==expenses.data.length)throw Error('Kunne ikke hente fullstendig økonomigrunnlag. Ingen delsummer vises.');
 return summarizeBudgetEvidence(income.data as IncomeEvidence[],expenses.data as ExpenseEvidence[]);
}
