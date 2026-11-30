import {supabase} from './supabaseClient';
import {tablePackingEvidenceBlock} from './packingValidation';

export type TraceSelection={kind:'batch'|'lot';id:string};
type Row=Record<string,any>;
const PAGE=100;
async function paged(make:(from:number,to:number)=>PromiseLike<{data:any;error:any}>):Promise<Row[]>{
 const rows:Row[]=[];
 for(let from=0;;from+=PAGE){
  const {data,error}=await make(from,from+PAGE-1);
  if(error)throw error;
  if(!Array.isArray(data))throw new Error('Uventet svar fra sporbarhetsregisteret.');
  rows.push(...data);
  if(data.length<PAGE)return rows;
  if(from>=99900)throw new Error('Oppslaget er for stort. Avgrens til ett pakkelot; ingen fullstendighet kan bekreftes.');
 }
}
const unique=(values:string[])=>[...new Set(values.filter(Boolean))];
async function byIds(table:string,columns:string,key:string,ids:string[],orderKeys:string[]){
 const result:Row[]=[];
 for(let i=0;i<ids.length;i+=40){
  const chunk=ids.slice(i,i+40);
  result.push(...await paged((from,to)=>{
   let q=supabase.from(table).select(columns).in(key,chunk);
   for(const k of orderKeys)q=q.order(k,{ascending:true});
   return q.range(from,to);
  }));
 }
 return result;
}
const sourceFields='lot_id,batch_id,input_kg,input_liters';
const batchFields='id,parcel_id,traceability_code,olive_type,harvest_date,weight,yield_type,oil_yield_liters,table_olive_yield_kg,current_stage,status,metadata';
const lotFields='id,product_id,lot_code,status,packed_at,best_before,initial_units,traceability_slug';
export async function fetchTraceChain(selection:TraceSelection){
 if(!selection.id.trim())throw new Error('Velg batch eller pakkelot.');
 const seedBatch=selection.kind==='batch'?await byIds('batches',batchFields,'id',[selection.id],['id']):[];
 const seedLot=selection.kind==='lot'?await byIds('product_lots',lotFields,'id',[selection.id],['id']):[];
 if(!seedBatch.length&&!seedLot.length)throw new Error('Valgt kilde finnes ikke eller er utilgjengelig.');
 const seedLinks=selection.kind==='batch'?await byIds('product_lot_sources',sourceFields,'batch_id',[selection.id],['lot_id','batch_id']):[];
 const lotIds=selection.kind==='lot'?[selection.id]:unique(seedLinks.map(r=>r.lot_id));
 const [lots,links,items,costs]=await Promise.all([
  byIds('product_lots',lotFields,'id',lotIds,['id']),
  byIds('product_lot_sources',sourceFields,'lot_id',lotIds,['lot_id','batch_id']),
  byIds('commerce_order_items','id,order_id,lot_id,product_id,quantity','lot_id',lotIds,['id']),
  byIds('product_lot_cost_summary','lot_id,cost_complete,documented_unit_cost','lot_id',lotIds,['lot_id']),
 ]);
 const batchIds=unique([...seedBatch.map(r=>r.id),...links.map(r=>r.batch_id)]);
 const [batches,orders,products,batchCosts,lotCosts]=await Promise.all([
  byIds('batches',batchFields,'id',batchIds,['id']),
  byIds('commerce_orders','id,order_number,status,ordered_at','id',unique(items.map(r=>r.order_id)),['id']),
  byIds('commerce_products','id,name,sku,category,size','id',unique(lots.map(r=>r.product_id)),['id']),
  byIds('batch_cost_allocations','id,batch_id,currency','batch_id',batchIds,['id']),
  byIds('product_lot_costs','id,lot_id,currency','lot_id',lotIds,['id']),
 ]);
 const [parcels,shipments]=await Promise.all([
  byIds('parcels','id,name,municipality','id',unique(batches.map(r=>r.parcel_id)),['id']),
  byIds('commerce_shipments','id,order_id,status,shipped_at,delivered_at','order_id',unique(items.map(r=>r.order_id)),['id']),
 ]);
 const gaps:string[]=[];
 if(lots.length!==lotIds.length)gaps.push('En eller flere registrerte lotkoblinger mangler lotdata.');
 if(batches.length!==batchIds.length)gaps.push('En eller flere kildebatcher mangler.');
 if(items.some(r=>!orders.some(o=>o.id===r.order_id)))gaps.push('En eller flere ordrelinjer mangler ordredetaljer.');
 if(lots.some(l=>!links.some(r=>r.lot_id===l.id)))gaps.push('Minst ett pakkelot mangler kildebatch.');
 if(batches.some(b=>!b.parcel_id||!parcels.some(p=>p.id===b.parcel_id)))gaps.push('Minst én batch mangler registrert parsell.');
 if(lots.some(l=>!products.some(p=>p.id===l.product_id)))gaps.push('Minst ett pakkelot mangler produktmaster.');
 const checkedCosts=costs.map(c=>{const sourceIds=links.filter(l=>l.lot_id===c.lot_id).map(l=>l.batch_id);const sourceCosts=batchCosts.filter(r=>sourceIds.includes(r.batch_id));const directCosts=lotCosts.filter(r=>r.lot_id===c.lot_id);const eurOnly=sourceIds.length>0&&sourceIds.every(id=>sourceCosts.some(r=>r.batch_id===id))&&[...sourceCosts,...directCosts].every(r=>r.currency==='EUR');return {...c,cost_complete:c.cost_complete===true&&eurOnly&&Number.isFinite(Number(c.documented_unit_cost))&&Number(c.documented_unit_cost)>0};});
 return {checkedAt:new Date().toISOString(),selection,lots,links,items,costs:checkedCosts,orders,products,parcels,shipments,gaps,batches:batches.map((b):Row=>{
 const {metadata,...fields}=b;
 return {...fields,evidenceWarning:b.yield_type==='Table'?tablePackingEvidenceBlock(metadata):'',measurementCount:Array.isArray(metadata?.table_olive_journal)?metadata.table_olive_journal.filter((x:any)=>x?.kind==='measurement').length:0};
 })};
}
export type TraceChain=Awaited<ReturnType<typeof fetchTraceChain>>;
