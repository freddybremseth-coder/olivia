import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileProductionCosts} from '../services/costReconciliation.ts';
const e={id:'e',date:'2026-11-12',season:'2026/27',category:'transport',description:'Bilag',amount:100,currency:'EUR'};
const b={id:'b',parcel_id:'p',harvest_date:'2026-11-12',weight:100,yield_type:'Oil',oil_yield_liters:20,status:'ACTIVE'};
const a={id:'a',batch_id:'b',expense_id:'e',amount:60,currency:'EUR',allocation_type:'direct',description:'Fordeling',created_at:''};
const l={id:'l',product_id:'prod',lot_code:'lot',status:'ACTIVE',initial_units:20,cost_confirmed:false};
const c={id:'c',lot_id:'l',expense_id:'e',amount:30,currency:'EUR',cost_type:'packaging',description:'Emballasje',created_at:''};
const run=(expenses=[e],batches=[b],allocations=[a],lots=[l],lotCosts=[c])=>reconcileProductionCosts(expenses,batches,allocations,lots,lotCosts,'2026/27');
test('one voucher is reconciled across batch and lot without counting it twice',()=>{
 const r=run();assert.equal(r.vouchers[0].allocated,90);assert.equal(r.vouchers[0].remaining,10);assert.equal(r.issues.length,0);assert.equal(r.groups[0].costPerKg,.6);assert.equal(r.groups[0].costPerOutput,3);
});
test('overallocated voucher excludes affected batches and lots',()=>{
 const r=run([e],[b],[a],[l],[{...c,amount:50}]);assert.equal(r.vouchers[0].remaining,null);assert.equal(r.groups[0].covered,0);assert.equal(r.groups[0].costPerOutput,null);assert.equal(r.invalidLotCount,1);assert.equal(r.issues.length,1);
});
test('unknown vouchers, orphan targets and manual allocations are not reconciled costs',()=>{
 assert.equal(run([], [b],[a],[l],[]).groups[0].covered,0);
 const orphan=run([e],[b],[{...a,batch_id:'missing'}],[l],[]);assert.equal(orphan.issues.length,1);assert.equal(orphan.vouchers[0].remaining,null);
 const manual=run([e],[b],[a,{...a,id:'manual',expense_id:undefined,amount:20}],[l],[]);assert.equal(manual.manual.batch,20);assert.equal(manual.groups[0].covered,0);
});
test('missing yield, invalid currency and invalid precision prevent unit costs',()=>{
 assert.equal(run([e],[{...b,oil_yield_liters:undefined}]).groups[0].costPerOutput,null);
 assert.equal(run([e],[b],[{...a,currency:'USD'}]).groups[0].covered,0);
 assert.equal(run([e],[b],[{...a,amount:60.001}]).groups[0].covered,0);
});
test('weighted parcel costs separate production types and exclude other seasons',()=>{
 const b2={...b,id:'b2',weight:200,oil_yield_liters:30};
 const b3={...b,id:'b3',yield_type:'Table',table_olive_yield_kg:50};
 const b4={...b,id:'b4',harvest_date:'2025-11-12'};
 const r=run([{...e,amount:300}],[b,b2,b3,b4],[a,{...a,id:'a2',batch_id:'b2',amount:90},{...a,id:'a3',batch_id:'b3',amount:25},{...a,id:'a4',batch_id:'b4',amount:20}],[l],[]);
 assert.equal(r.groups.length,2);assert.equal(r.groups[0].covered,2);assert.equal(r.groups[0].costPerOutput,3);assert.equal(r.groups[1].costPerOutput,.5);
});
