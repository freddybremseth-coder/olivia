export type EstablishmentInputs={
  trees:string;
  treePrice:string;
  soilAndPlanting:string;
  waterInfrastructure:string;
  transportAndProtection:string;
  otherCost:string;
  contingencyPct:string;
  litersPerTree:string;
  eventsPerWeek:string;
  usableStorageLiters:string;
  measuredFlowLh:string;
};

export const initialEstablishmentInputs:EstablishmentInputs={
  trees:'350',treePrice:'',soilAndPlanting:'',waterInfrastructure:'',transportAndProtection:'',otherCost:'',contingencyPct:'',
  litersPerTree:'',eventsPerWeek:'',usableStorageLiters:'',measuredFlowLh:'',
};

function nonnegative(value:string):number|undefined{
  const v=value.trim();
  if(!v||!/^\d+(?:[.,]\d+)?$/.test(v))return undefined;
  const n=Number(v.replace(',','.'));
  return Number.isFinite(n)&&n>=0?n:undefined;
}

export function calculateEstablishment(input:EstablishmentInputs){
  const n=nonnegative(input.trees);
  const trees=n!=null&&Number.isSafeInteger(n)&&n>0?n:undefined;
  const price=nonnegative(input.treePrice);
  const purchase=trees!=null&&price!=null?trees*price:undefined;
  const costs=[purchase,nonnegative(input.soilAndPlanting),nonnegative(input.waterInfrastructure),nonnegative(input.transportAndProtection),nonnegative(input.otherCost)];
  const knownCosts=costs.filter((v):v is number=>v!=null&&Number.isFinite(v));
  const subtotal=knownCosts.reduce((s,v)=>s+v,0);
  const reserve=nonnegative(input.contingencyPct);
  const budgetComplete=knownCosts.length===costs.length&&reserve!=null&&Number.isFinite(subtotal*(1+reserve/100));
  const total=budgetComplete?subtotal*(1+reserve!/100):undefined;
  const perTree=nonnegative(input.litersPerTree);
  const frequency=nonnegative(input.eventsPerWeek);
  const event=trees!=null&&perTree!=null&&Number.isFinite(trees*perTree)?trees*perTree:undefined;
  const week=event!=null&&frequency!=null&&Number.isFinite(event*frequency)?event*frequency:undefined;
  const storage=nonnegative(input.usableStorageLiters);
  const flow=nonnegative(input.measuredFlowLh);
  const storageEvents=storage!=null&&event!=null&&event>0?Math.floor(storage/event):undefined;
  const hours=flow!=null&&flow>0&&event!=null?event/flow:undefined;
  return {trees,purchase,knownCostCount:knownCosts.length,subtotal:knownCosts.length?subtotal:undefined,total,
    costPerTree:total!=null&&trees!=null?total/trees:undefined,event,week,storageEvents,hours};
}
