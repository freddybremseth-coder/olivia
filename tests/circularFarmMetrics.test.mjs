import test from 'node:test';
import assert from 'node:assert/strict';
import {validCircular,sameCircular,madridDate} from '../services/circularFarmMetrics.ts';
const today='2026-12-13';
const base={id:'a',parcel_id:'p1',title:'Kompost klargjort',event_type:'other',event_status:'completed',verified:true,date_precision:'exact',scope:'parcel',occurred_on:'2026-12-12',source_kind:'regenerative_manual',description:null,circular_kind:'compost_prepared',circular_material:'Olivenkvist',circular_kg:0,circular_mass_basis:'measured',circular_start:null,circular_birds:null};
const poultry={...base,id:'p',title:'Avsluttet hønserotasjon',circular_kind:'poultry_rotation',circular_material:null,circular_kg:null,circular_mass_basis:null,circular_start:'2026-12-10',circular_birds:12};
test('measured zero and unknown mass stay distinct',()=>{
 assert.ok(validCircular(base,today));assert.ok(validCircular({...base,circular_kg:null,circular_mass_basis:null},today));
 for(const patch of [{circular_kg:null},{circular_mass_basis:null},{circular_kg:-1},{circular_material:''},{occurred_on:'2026-12-14'},{occurred_on:'2026-11-31'},{event_status:'planned'},{verified:false},{event_type:'fertilization'}])assert.equal(validCircular({...base,...patch},today),false);
});
test('completed poultry rotation requires actual period and count, no fertilizer estimates',()=>{
 assert.ok(validCircular(poultry,today));
 for(const patch of [{circular_start:'2026-12-13'},{circular_start:null},{circular_birds:0},{circular_birds:2.5},{circular_kg:10},{circular_material:'Gjødsel'}])assert.equal(validCircular({...poultry,...patch},today),false);
});
test('retry checks all fields and Madrid date boundary',()=>{
 assert.ok(sameCircular(base,{...base}));assert.equal(sameCircular(base,{...base,circular_mass_basis:'estimated'}),false);assert.equal(sameCircular(poultry,{...poultry,circular_birds:15}),false);
 assert.equal(madridDate(new Date('2026-12-12T23:30:00Z')),today);
});
