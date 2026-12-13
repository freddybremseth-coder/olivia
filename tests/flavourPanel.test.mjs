import {test} from 'node:test';
import assert from 'node:assert/strict';
import {panelTotals,options} from '../services/flavourPanel.ts';
const counts=values=>options.map(({key},i)=>({flavour:key,votes:values[i]}));
test('empty poll remains distinct from unavailable data',()=>{
 const empty=panelTotals(counts([0,0,0,0]));
 assert.equal(empty.total,0);
 assert.ok(empty.results.every(r=>r.percent===0));
 for(const invalid of [null,[],counts([1,1,1,-1]),counts([1,2,3]),counts([1,2,3,4]).fill({flavour:'chili',votes:1})]) assert.throws(()=>panelTotals(invalid));
});
test('input order and ties do not change the flavour mapping',()=>{
 const {total,results}=panelTotals(counts([1,2,2,3]).reverse());
 assert.equal(total,8);
 assert.deepEqual(results.map(r=>r.percent),[12.5,25,25,37.5]);
 assert.equal(results[3].option.name,'Chili');
});
