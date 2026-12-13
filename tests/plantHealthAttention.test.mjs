import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPlantAttention,buildPlantPriorities} from '../services/plantHealthAttention.ts';
const now=new Date('2026-12-13T10:00:00Z');
const parcels=[{id:'p1',name:'Parsell 1'},{id:'p2',name:'Parsell 2'}];
const row=(id,parcel_id,observed_at,notes,title='Plantehelse · Olivenflue – fellefangst',category='pest')=>({id,parcel_id,observed_at,notes,title,category});
const trap=n=>'Felle: F1\nFellefangst: '+n+'\nOvervåkingsdøgn: 2\nFangst per felledøgn: '+(n/2).toFixed(2)+'\nVurdering: Ikke verifisert';
test('recent recorded finding creates inspection priority and missing data is not called low risk',()=>{
 const rows=buildPlantAttention(parcels,[row('a','p1','2026-12-12T10:00:00Z',trap(3))],now);
 assert.equal(rows[0].state,'follow_up');assert.equal(rows[0].positives[0].count,3);assert.equal(rows[1].state,'not_found');
 const p=buildPlantPriorities(rows);assert.deepEqual(p.map(x=>x.priority),['Høy','Middels']);assert.ok(p.every(x=>x.targetTab==='farm_journal:plant_health'));
});
test('later zero does not clear a recent finding and zero alone is not proof of health',()=>{
 const rows=buildPlantAttention(parcels,[row('a','p1','2026-12-12T10:00:00Z',trap(3)),row('b','p1','2026-12-13T09:00:00Z',trap(0)),row('c','p2','2026-12-13T08:00:00Z',trap(0))],now);
 assert.equal(rows[0].state,'follow_up');assert.equal(rows[0].positives.length,1);assert.equal(rows[1].state,'recent');
});
test('old, future, unrelated and malformed records do not trigger a positive-finding priority',()=>{
 const rows=buildPlantAttention(parcels,[row('old','p1','2026-12-01T10:00:00Z',trap(2)),row('future','p1','2026-12-14T10:00:00Z',trap(7)),row('unrelated','p1','2026-12-12T10:00:00Z',trap(9),'Other'),row('bad','p2','2026-12-12T10:00:00Z','Undersøkt: 2\nMed observerte symptomer: 9','Plantehelse · Repilo – bladprøve','disease')],now);
 assert.equal(rows[0].state,'older');assert.equal(rows[1].state,'recent');assert.ok(rows.every(x=>x.positives.length===0));assert.equal(buildPlantPriorities(rows).length,1);
});
test('valid leaf or fruit sample reports only the observed affected count',()=>{
 const rows=buildPlantAttention(parcels,[row('leaf','p1','2026-12-12T10:00:00Z','Undersøkt: 20\nMed observerte symptomer: 2\nAndel: 10.0 %','Plantehelse · Repilo – bladprøve','disease')],now);
 assert.equal(rows[0].positives[0].count,2);
});
