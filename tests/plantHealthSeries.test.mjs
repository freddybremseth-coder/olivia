import test from 'node:test';
import assert from 'node:assert/strict';
import {plantMeasurement,plantSeries} from '../services/plantHealthSeries.ts';
const now=new Date('2026-12-13T10:00:00Z');
const base={id:'a',parcel_id:'p1',observed_at:'2026-12-12T10:00:00Z',title:'Plantehelse · Olivenflue – fellefangst',category:'pest',plant_kind:'fly',plant_count:5,plant_trap_id:'F1',plant_monitoring_days:2,plant_certainty:'unverified'};
const leaf={...base,id:'leaf',title:'Plantehelse · Repilo – bladprøve',category:'disease',plant_kind:'repilo',plant_count:2,plant_sample:20,plant_trap_id:null,plant_monitoring_days:null};
test('normalize rates per trap day and per sample without pooling',()=>{
 assert.equal(plantMeasurement(base,now).value,2.5);
 assert.equal(plantMeasurement(leaf,now).value,10);
 assert.equal(plantMeasurement({...leaf,plant_count:0},now).value,0);
 const s=plantSeries([base,{...base,id:'b',plant_trap_id:'F2'},leaf],now);
 assert.equal(s.groups.length,3);assert.equal(s.excluded,0);
});
test('reject incomplete, impossible, future and legacy measurements',()=>{
 for(const r of [{...leaf,plant_sample:null},{...leaf,plant_count:21},{...base,plant_monitoring_days:0},{...base,plant_count:null},{...base,plant_certainty:null},{...base,observed_at:'2026-12-14T00:00:00Z'},{...base,plant_kind:null},{...base,plant_sample:20},{...leaf,category:'pest'}])assert.equal(plantMeasurement(r,now),null);
 assert.equal(plantSeries([{...base,plant_count:null}],now).excluded,1);
});
test('retain actual zero and chronological order without synthesizing dates',()=>{
 const s=plantSeries([base,{...base,id:'older',observed_at:'2026-12-01T10:00:00Z',plant_count:0}],now);
 assert.deepEqual(s.groups[0].points.map(x=>x.value),[0,2.5]);
 assert.deepEqual(s.groups[0].points.map(x=>x.id),['older','a']);
});
