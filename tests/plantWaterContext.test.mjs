import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWaterContext} from '../services/plantWaterContext.ts';
const now=new Date('2026-12-13T10:00:00Z');
const rain={id:'r',parcel_id:'p1',measured_on:'2026-12-12',mm:0,source:'manual_gauge'};
const soil={id:'s',parcel_id:'p1',sensor_id:'S1',measured_at:'2026-12-12T10:00:00Z',depth_cm:20,type:'soil_moisture',unit:'%',value:25,quality_score:0.8,source:'manual'};
const irrigation={id:'i',parcel_id:'p1',started_at:'2026-12-12T10:00:00Z',ended_at:'2026-12-12T11:00:00Z',measured_liters:0,estimated_liters:200};
const build=(input)=>buildWaterContext({rain:[],soil:[],irrigation:[],...input},'p1',2026,now);
test('preserve measured zero, separate same-day rain records and exclude invalid sources',()=>{
 const r=build({rain:[rain,{...rain,id:'r2',mm:6,source:'weather_station'},{...rain,id:'bad',source:'document'},{...rain,id:'future',measured_on:'2026-12-14'},{...rain,id:'missing',mm:null},{...rain,id:'other',parcel_id:'p2'}]});
 assert.equal(r.rainDays.length,1);assert.deepEqual(r.rainDays[0].records.map(x=>x.mm),[0,6]);assert.equal(r.excludedRain,4);
});
test('separate sensors and depths; exclude unverified, simulated, out-of-range and future readings',()=>{
 const r=build({soil:[soil,{...soil,id:'s2',depth_cm:40},{...soil,id:'s3',sensor_id:'S2'},{...soil,id:'s4',zone_id:'z1'},{...soil,id:'sim',source:'simulation'},{...soil,id:'no-quality',quality_score:null},{...soil,id:'bad',value:105},{...soil,id:'no-depth',depth_cm:null},{...soil,id:'future',measured_at:'2026-12-13T11:00:00Z'},{...soil,id:'wrong-unit',unit:'fraction'}]});
 assert.equal(r.soilSeries.length,4);assert.equal(r.excludedSoil,6);
});
test('actual irrigation volume takes precedence over estimate and unfinished events are not completed',()=>{
 const r=build({irrigation:[irrigation,{...irrigation,id:'estimated',measured_liters:null},{...irrigation,id:'open',ended_at:null},{...irrigation,id:'future-end',ended_at:'2026-12-14T10:00:00Z'},{...irrigation,id:'unknown',measured_liters:null,estimated_liters:null}]});
 assert.deepEqual(r.metered.map(x=>x.id),['i']);assert.deepEqual(r.estimated.map(x=>x.id),['estimated']);assert.equal(r.completed.length,3);assert.equal(r.irrigation.length,5);
});
test('empty data is empty, not synthetic zero; annual boundary follows Madrid',()=>{
 const empty=build({});assert.equal(empty.rainDays.length,0);assert.equal(empty.soilSeries.length,0);assert.equal(empty.metered.length,0);
 const r=build({soil:[{...soil,measured_at:'2025-12-31T23:30:00Z'},{...soil,id:'outside',measured_at:'2025-12-31T22:30:00Z'}]});
 assert.equal(r.soilSeries[0].rows.length,1);assert.equal(r.excludedSoil,1);
});
