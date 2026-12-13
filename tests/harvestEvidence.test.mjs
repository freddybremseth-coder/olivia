import test from 'node:test';
import assert from 'node:assert/strict';
import {harvestEvidence} from '../services/harvestEvidence.ts';
const now=new Date('2026-12-13T10:00:00Z'),season='2026/27';
const h={id:'h',parcel_id:'p1',season,date:'2026-11-12',variety:'Picual',kg:100,net_kg:100,gross_kg:110,tare_kg:10,workflow_status:'processing',received_at:'2026-11-12T10:00:00Z',destination:'oil',batch_id:'b',source:'manual',weigh_ticket_number:null,weigh_ticket_path:null};
const b={id:'b',parcel_id:'p1',olive_type:'Picual',harvest_date:'2026-11-12',weight:100,status:'ACTIVE',yield_type:'Oil',oil_yield_liters:18,table_olive_yield_kg:null,metadata:{source:'harvest_intake',source_harvest_record_id:'h'},quality_metrics:null};
const report=(rows=[h],batches=[b],complete=true)=>harvestEvidence(rows,batches,season,now,complete);
test('separate historical recorded weight, unreceived harvest, and consistent received net weight',()=>{
 const r=report([h,{...h,id:'legacy',workflow_status:null,kg:150,net_kg:null,batch_id:null},{...h,id:'pending',workflow_status:'harvested',received_at:null,batch_id:null},{...h,id:'invalid',gross_kg:500,batch_id:null}]);
 assert.equal(r.groups[0].weighed,100);assert.equal(r.groups[0].legacy,150);assert.equal(r.groups[0].pending,100);assert.equal(r.groups[0].unknown,1);
 assert.equal(r.linked.length,1);assert.equal(r.linked[0].litersPer100Kg,18);
});
test('do not infer links from date or variety, duplicates, incomplete coverage or mismatched weight',()=>{
 for(const r of [
 report([{...h,batch_id:null}]),report([h],[{...b,metadata:null}]),report([h],[{...b,weight:101}]),report([h],[{...b,parcel_id:'p2'}]),report([h],[b,{...b,id:'other'}]),report([h,{...h,id:'other'}]),report([h],[b],false),report([h],[{...b,yield_type:'Table'}])
 ]){assert.equal(r.linked.length,0);assert.ok(r.unlinked>0);}
});
test('retain actual zero yield separately from missing, do not calculate oil yield for table olives',()=>{
 assert.equal(report([h],[{...b,oil_yield_liters:0}]).linked[0].litersPer100Kg,0);
 const missing=report([h],[{...b,oil_yield_liters:null}]);assert.equal(missing.linked[0].litersPer100Kg,null);assert.equal(missing.linkedWithoutYield,1);
 const table=report([{...h,destination:'table_olives'}],[{...b,yield_type:'Table'}]);assert.equal(table.linked[0].litersPer100Kg,null);
});
test('reject future or conflicting season records, preserve absence',()=>{
 const r=report([{...h,date:'2026-12-14'},{...h,id:'conflict',date:'2026-07-12'}]);assert.equal(r.invalid,2);assert.equal(r.groups[0].weighedCount,0);
 assert.equal(report([],[]).groups.length,0);
});
