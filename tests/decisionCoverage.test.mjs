import test from 'node:test';
import assert from 'node:assert/strict';
import {evidenceCard,evidenceCounts,decisions} from '../services/decisionCoverage.ts';
const card=(source)=>evidenceCard('x','Test','production',source,'Registrer faktisk måling.');
test('missing, source failure, partial and recorded remain different',()=>{
 assert.equal(card(null).state,'unavailable');
 assert.equal(card({count:0,total:0,truncated:false}).state,'missing');
 assert.equal(card({count:0,total:10,truncated:true}).state,'partial');
 assert.equal(card({count:2,total:2,truncated:false}).state,'recorded');
 assert.equal(card({count:3,total:2,truncated:false}).state,'unavailable');
});
test('coverage counts qualified records, including measured zero, not the measurement value',()=>{
 const source=evidenceCounts([{value:0},{value:null}],2,false,o=>typeof o.value==='number');
 assert.equal(source.count,1);assert.equal(source.total,2);assert.equal(card(source).state,'recorded');
 assert.equal(card(evidenceCounts([],3,false,()=>true)).state,'partial');
});
test('prioritize source failures and incomplete history before gaps, without modifying original order',()=>{
 const cards=[card({count:1,total:1,truncated:false}),card({count:0,total:0,truncated:false}),card(null),card({count:1,total:5,truncated:true})];
 const result=decisions(cards);
 assert.deepEqual(result.ordered.map(x=>x.state),['unavailable','partial','missing','recorded']);
 assert.equal(result.recorded,1);assert.equal(result.missing,1);assert.equal(result.partial,1);assert.equal(result.unavailable,1);
 assert.equal(cards[0].state,'recorded');
});
