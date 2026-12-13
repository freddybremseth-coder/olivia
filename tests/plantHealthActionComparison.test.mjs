import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePlantActions,comparePlantAction} from '../services/plantHealthActionComparison.ts';
const now=new Date('2026-12-13T10:00:00Z');
const event={id:'a',parcel_id:'p1',title:'Beskjæring',event_type:'pruning',event_status:'completed',verified:true,date_precision:'exact',scope:'parcel',occurred_on:'2026-11-15'};
const operation={id:'b',parcel_id:'p1',date:'2026-11-16',operation_type:'phytosanitary',product_name:'Registrert produkt'};
const action={id:'journal:a',parcelId:'p1',day:'2026-11-15',title:'Beskjæring',source:'journal'};
const trap=(id,at,overrides={})=>({id,parcel_id:'p1',observed_at:at,title:'Plantehelse · Olivenflue – fellefangst',category:'pest',plant_kind:'fly',plant_count:4,plant_trap_id:'F1',plant_monitoring_days:2,plant_certainty:'visual',...overrides});
test('include only exact completed verified parcel events and dated formal operations',()=>{
 const rows=normalizePlantActions([event,{...event,id:'planned',event_status:'planned'},{...event,id:'unverified',verified:false},{...event,id:'month',date_precision:'month'},{...event,id:'farm',scope:'farm'},{...event,id:'other',parcel_id:'p2'},{...event,id:'future',occurred_on:'2026-12-14'},{...event,id:'invalid',occurred_on:'2026-11-31'},{...event,id:'purchase',event_type:'purchase'}],[operation,{...operation,id:'unknown',operation_type:'unknown'}],'p1',now);
 assert.deepEqual(rows.map(x=>x.id),['operation:b','journal:a']);
});
test('exclude same Madrid day, overlapping post-action trapping periods and other parcels',()=>{
 const rows=[trap('old','2026-10-10T10:00:00Z'),trap('before','2026-11-14T10:00:00Z'),trap('same-local-day','2026-11-14T23:30:00Z'),trap('overlap','2026-11-16T10:00:00Z'),trap('starts-action-day','2026-11-17T10:00:00Z'),trap('after','2026-11-18T10:00:00Z',{plant_count:0}),trap('later','2026-11-20T10:00:00Z'),trap('other-parcel','2026-11-13T10:00:00Z',{parcel_id:'p2'})];
 const pairs=comparePlantAction(action,rows,now);
 assert.equal(pairs.length,1);assert.equal(pairs[0].before.id,'before');assert.equal(pairs[0].after.id,'after');assert.equal(pairs[0].after.value,0);
});
test('do not pair different traps or identification confidence, and retain missing sides',()=>{
 const rows=[trap('before','2026-11-14T10:00:00Z'),trap('different-trap','2026-11-18T10:00:00Z',{plant_trap_id:'F2'}),trap('different-certainty','2026-11-18T10:00:00Z',{plant_certainty:'confirmed'}),trap('legacy','2026-11-18T10:00:00Z',{plant_kind:null})];
 const pairs=comparePlantAction(action,rows,now);
 assert.equal(pairs.length,3);assert.ok(pairs.every(x=>!x.before||!x.after));
});
