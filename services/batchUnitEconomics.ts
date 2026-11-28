import type { CostBatch, BatchCostAllocation } from './productionCosts';

export function batchUnitEconomics(batch:CostBatch, allocations:BatchCostAllocation[]) {
  const rows=allocations.filter(a=>a.batch_id===batch.id);
  const supported=rows.every(a=>a.currency==='EUR'&&Number.isFinite(a.amount)&&a.amount>0);
  const documented=rows.length>0&&supported;
  const total=documented?rows.reduce((sum,a)=>sum+a.amount,0):undefined;
  const output=batch.yield_type==='Oil'?batch.oil_yield_liters:batch.table_olive_yield_kg;
  const positive=(n:number|undefined):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>0;
  const byType=Array.from(new Set(rows.map(a=>a.allocation_type))).map(type=>({
    type, amount:documented?rows.filter(a=>a.allocation_type===type).reduce((sum,a)=>sum+a.amount,0):undefined,
  }));
  return {
    count:rows.length, total, supported, output,
    unit:batch.yield_type==='Oil'?'L':'kg',
    rawUnitCost:total!=null&&positive(batch.weight)?total/batch.weight:undefined,
    outputUnitCost:total!=null&&positive(output)?total/output:undefined,
    byType,
  };
}
