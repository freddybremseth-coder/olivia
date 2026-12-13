import type {CostExpense,CostBatch,BatchCostAllocation,LotDirectCost,CostLot} from './productionCosts';
import {harvestSeasonForDate} from './harvestSeason';
const cents=(v:unknown):number|null=>{
 if(typeof v!=='number'||!Number.isFinite(v)||v<0)return null;
 const n=Math.round(v*100);
 return Number.isSafeInteger(n)&&Math.abs(v*100-n)<0.00001?n:null;
};
const money=(n:number)=>n/100;
export function reconcileProductionCosts(expenses:CostExpense[],batches:CostBatch[],allocations:BatchCostAllocation[],lots:CostLot[],lotCosts:LotDirectCost[],season:string){
 const expenseMap=new Map(expenses.map(x=>[x.id,x]));
 const batchMap=new Map(batches.map(x=>[x.id,x]));
 const lotMap=new Map(lots.map(x=>[x.id,x]));
 const entries=[...allocations.map(x=>({kind:'batch' as const,target:x.batch_id,row:x})),...lotCosts.map(x=>({kind:'lot' as const,target:x.lot_id,row:x}))];
 const issues:{kind:string;id:string;reason:string}[]=[];
 const invalidExpenses=new Set<string>(), invalidBatches=new Set<string>(),invalidLots=new Set<string>();
 const allocated=new Map<string,number>(),manual= {batch:0,lot:0,count:0};
 for(const e of expenses)if(e.currency!=='EUR'||cents(e.amount)===null){invalidExpenses.add(e.id);issues.push({kind:'Bilag',id:e.id,reason:'Ugyldig beløp, valuta eller presisjon'});}
 for(const x of entries){
  const a=x.row,n=cents(a.amount);
  const targetExists=x.kind==='batch'?batchMap.has(x.target):lotMap.has(x.target);
  const mark=()=>{(x.kind==='batch'?invalidBatches:invalidLots).add(x.target);};
  if(a.currency!=='EUR'||n===null||n<=0||!targetExists){mark();if(a.expense_id)invalidExpenses.add(a.expense_id);issues.push({kind:'Fordeling',id:a.id,reason:'Ugyldig beløp, valuta eller målpost'});continue;}
  if(!a.expense_id){manual[x.kind]+=n;manual.count++;continue;}
  if(!expenseMap.has(a.expense_id)){mark();issues.push({kind:'Fordeling',id:a.id,reason:'Mangler koblet bokført bilag'});continue;}
  allocated.set(a.expense_id,(allocated.get(a.expense_id)||0)+n);
 }
 const vouchers=expenses.map(e=>{
  const original=cents(e.amount),used=allocated.get(e.id)||0;
  if(original!==null&&used>original){invalidExpenses.add(e.id);issues.push({kind:'Bilag',id:e.id,reason:'Fordelt mer enn originalbeløpet'});}
  return {expense:e,original:original===null?null:money(original),allocated:money(used),remaining:original===null||invalidExpenses.has(e.id)?null:money(original-used)};
 });
 for(const x of entries)if(x.row.expense_id&&invalidExpenses.has(x.row.expense_id))(x.kind==='batch'?invalidBatches:invalidLots).add(x.target);
 const groups=new Map<string,{parcelId:string|null;type:string;batchCount:number;covered:number;rawKg:number;output:number;costCents:number}>();
 for(const b of batches.filter(x=>harvestSeasonForDate(x.harvest_date)===season)){
  const key=JSON.stringify([b.parcel_id||null,b.yield_type]);const g=groups.get(key)||{parcelId:b.parcel_id||null,type:b.yield_type,batchCount:0,covered:0,rawKg:0,output:0,costCents:0};groups.set(key,g);g.batchCount++;
  const rows=allocations.filter(a=>a.batch_id===b.id);
  const output=b.yield_type==='Oil'?b.oil_yield_liters:b.yield_type==='Table'?b.table_olive_yield_kg:undefined;
  const pos=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>0;
  // Manual/unlinked allocations are displayed separately, not silently counted as reconciled voucher cost.
  if(invalidBatches.has(b.id)||!rows.length||rows.some(a=>!a.expense_id)||!pos(b.weight)||!pos(output))continue;
  const total=rows.reduce((sum,a)=>sum+(cents(a.amount)||0),0);
  if(!Number.isSafeInteger(total)||total<=0)continue;
  g.covered++;g.rawKg+=b.weight;g.output+=output;g.costCents+=total;
 }
 return {vouchers,issues,manual:{batch:money(manual.batch),lot:money(manual.lot),count:manual.count},invalidLotCount:invalidLots.size,
  groups:[...groups.entries()].map(([key,g])=>({...g,key,cost:money(g.costCents),costPerKg:g.covered?money(g.costCents)/g.rawKg:null,costPerOutput:g.covered?money(g.costCents)/g.output:null}))};
}
