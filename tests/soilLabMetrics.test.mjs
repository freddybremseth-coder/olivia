import test from 'node:test';
import assert from 'node:assert/strict';
import {validSoil,soilSeries,sameSoil} from '../services/soilLabMetrics.ts';
const today='2026-12-13';
const base={id:'a',parcel_id:'p1',site:'Rute A',sample_ref:'LAB-1',lab:'Lab A',sampled_on:'2026-12-10',reported_on:'2026-12-12',depth_from_cm:0,depth_to_cm:20,analyte:'organic_matter',method:'Reported method',unit:'%',qualifier:'exact',value:0,notes:null};
test('zero and censored results are distinct; reject invalid units and chronology',()=>{
 assert.ok(validSoil(base,today));assert.ok(validSoil({...base,qualifier:'below',value:0.1},today));
 for(const patch of [{value:null},{value:-1},{value:101},{unit:'mg/kg'},{depth_to_cm:0},{reported_on:'2026-12-09'},{reported_on:'2026-12-14'},{sampled_on:'2026-11-31'},{method:''},{qualifier:'unknown'},{analyte:'__proto__'}])assert.equal(validSoil({...base,...patch},today),false);
 assert.ok(validSoil({...base,analyte:'ph',unit:'pH',value:7.5},today));assert.equal(validSoil({...base,analyte:'ph',unit:'pH',value:15},today),false);
});
test('separate method, lab, site, depth and analyte; retain qualifiers',()=>{
 const s=soilSeries([base,{...base,id:'b',qualifier:'below',value:0.1},{...base,id:'c',lab:'Lab B'},{...base,id:'d',depth_to_cm:40},{...base,id:'e',method:'Different'},{...base,id:'f',site:'Rute B'},{...base,id:'g',analyte:'organic_carbon'},{...base,id:'h',parcel_id:'p2'}],'p1',today);
 assert.equal(s.groups.length,6);assert.equal(s.excluded,1);assert.deepEqual(s.groups[0].points.map(x=>x.qualifier),['exact','below']);
});
test('retry checks all reported fields',()=>{
 assert.ok(sameSoil(base,{...base}));assert.equal(sameSoil(base,{...base,qualifier:'below'}),false);assert.equal(sameSoil(base,{...base,method:'Other'}),false);
});
