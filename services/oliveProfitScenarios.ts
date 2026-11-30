import type {CostBatch,BatchCostAllocation,LotCostSummary,LotDirectCost} from './productionCosts';
import {batchUnitEconomics} from './batchUnitEconomics';

const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const nonnegative=(x:unknown):x is number=>finite(x)&&x>=0;
const positive=(x:unknown):x is number=>finite(x)&&x>0;
export function scenarioNumber(v:string):number|undefined{
 if(!v.trim())return undefined;
 const n=Number(v.replace(',','.'));
 return nonnegative(n)?n:undefined;
}
export function confirmedLotUnitCost(lot:LotCostSummary|undefined):number|undefined{
 if(!lot?.cost_complete||!lot.cost_confirmed||!lot.source_cost_ready||!positive(lot.initial_units)||!positive(lot.documented_unit_cost))return undefined;
 return lot.documented_unit_cost;
}
export function channelPriceScenario(cost:number|undefined,netPrice:number|undefined,extraCost:number|undefined,targetMarginPct:number|undefined){
 if(!positive(cost)||!nonnegative(extraCost)||!nonnegative(netPrice)||!nonnegative(targetMarginPct)||targetMarginPct>=100)return undefined;
 const totalCost=cost+extraCost;
 const contribution=netPrice-totalCost;
 const targetPrice=totalCost/(1-targetMarginPct/100);
 if(![totalCost,contribution,targetPrice].every(Number.isFinite))return undefined;
 return {totalCost,contribution,marginPct:netPrice>0?100*contribution/netPrice:undefined,breakEvenPrice:totalCost,targetPrice};
}
export function harvestRouteScenario(i:{rawKg?:number;coopNetPerKg?:number;coopExtra?:number;units?:number;sellThroughPct?:number;netPrice?:number;processCost?:number;salesCost?:number}){
 const {rawKg,coopNetPerKg,coopExtra,units,sellThroughPct,netPrice,processCost,salesCost}=i;
 if(!positive(rawKg)||!nonnegative(coopNetPerKg)||!nonnegative(coopExtra)||!positive(units)||!Number.isSafeInteger(units)||!nonnegative(sellThroughPct)||sellThroughPct>100||!nonnegative(netPrice)||!nonnegative(processCost)||!nonnegative(salesCost))return undefined;
 const sold=Math.floor(units*sellThroughPct/100);
 const coop=rawKg*coopNetPerKg-coopExtra;
 const own=sold*netPrice-processCost-salesCost;
 const delta=own-coop;
 const breakEvenPrice=sold>0?(coop+processCost+salesCost)/sold:undefined;
 if(![coop,own,delta,breakEvenPrice??0].every(Number.isFinite))return undefined;
 return {sold,unsold:units-sold,coop,own,delta,breakEvenPrice,coopPerKg:coop/rawKg,ownPerKg:own/rawKg};
}
export function varietyCostRows(batches:CostBatch[],allocations:BatchCostAllocation[]){
 const groups=new Map<string,CostBatch[]>();
 for(const b of batches){
  const key=JSON.stringify([b.olive_type?.trim()||'Sort ikke angitt',b.yield_type]);
  groups.set(key,[...(groups.get(key)||[]),b]);
 }
 return [...groups.entries()].map(([key,rows])=>{
  const [variety,type]=JSON.parse(key) as [string,'Oil'|'Table'];
  const covered=rows.map(b=>({b,e:batchUnitEconomics(b,allocations)})).filter(({b,e})=>positive(b.weight)&&positive(e.output)&&nonnegative(e.total));
  const raw=covered.reduce((sum,{b})=>sum+b.weight,0);
  const output=covered.reduce((sum,{e})=>sum+e.output!,0);
  const cost=covered.reduce((sum,{e})=>sum+e.total!,0);
  return {key,variety,type,unit:type==='Oil'?'L':'kg',batchCount:rows.length,covered:covered.length,raw,output,cost,rawUnitCost:raw>0?cost/raw:undefined,outputUnitCost:output>0?cost/output:undefined};
 });
}
export function lotCostBreakdown(lot:LotCostSummary,rows:LotDirectCost[]){
 const selected=rows.filter(r=>r.lot_id===lot.lot_id);
 const valid=selected.every(r=>r.currency==='EUR'&&positive(r.amount));
 if(!valid)return undefined;
 const types=[...new Set(selected.map(r=>r.cost_type))];
 return types.map(type=>({type,amount:selected.filter(r=>r.cost_type===type).reduce((s,r)=>s+r.amount,0)}));
}
