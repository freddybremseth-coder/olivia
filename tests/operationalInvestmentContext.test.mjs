import test from 'node:test';
import assert from 'node:assert/strict';
import {operationalEvidence,operationalPeriod} from '../services/operationalInvestmentContext.ts';
import {evidenceCard} from '../services/decisionCoverage.ts';
const card=(id,stateSource)=>evidenceCard(id,id,'journal',stateSource,'Register evidence');
test('focus preserves missing, partial and unavailable sources without inventing evidence',()=>{
 const rain=card('rain',{count:1,total:1,truncated:false}),irrigation=card('irrigation',{count:0,total:0,truncated:false}),plant=card('plant',{count:1,total:4,truncated:true});
 const rows=operationalEvidence([rain,irrigation,plant,card('cost',{count:1,total:1,truncated:false})],'water');
 assert.deepEqual(rows.map(x=>[x.id,x.state]),[['rain','recorded'],['moisture','unavailable'],['irrigation','missing'],['plant','partial'],['harvest','unavailable']]);
 assert.equal(rows[0],rain);
});
test('ambiguous duplicate evidence is unavailable',()=>{const r=card('rain',{count:1,total:1,truncated:false});assert.equal(operationalEvidence([r,r],'water')[0].state,'unavailable');});
test('calendar and harvest periods are independent, relative only to planned start',()=>{
 const p=operationalPeriod(2027,2026,'2026/27',2026,'2026/27');assert.equal(p.field,'Før planlagt start');assert.equal(p.harvest,'Sesong berører planlagt startår');assert.equal(p.ongoing,true);
 assert.equal(operationalPeriod(2027,2028,'2028/29',2029,'2029/30').field,'Etter planlagt startår');
 assert.equal(operationalPeriod(2027,2027,'2027/28',2026,'2026/27'),null);
 assert.equal(operationalPeriod(2027,2026,'2025/99',2026,'2026/27'),null);
});
