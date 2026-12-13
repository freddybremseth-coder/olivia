import test from 'node:test';
import assert from 'node:assert/strict';
import {buildExperience,sameExperience} from '../services/reviewedExperience.ts';
const before={id:'a',date:'2025-11-12',value:0,qualifier:'exact'};
const after={id:'b',date:'2026-11-12',value:50,qualifier:'exact'};
const comparison={key:'site',label:'Plantedekke',unit:'%',before:[before],after:[after],delta:50};
const draft={parcel:'p1',kind:'regen',comparison,interpretation:'Mer dekke observert',limitations:'Ulik nedbør',reviewed:true};
test('explicit review produces provisional record, preserving zero and both source ids',()=>{
 const r=buildExperience(draft,'id');assert.equal(r.status,'provisional');assert.equal(r.subject_id,'p1');assert.equal(r.value_json.comparison.before[0].value,0);assert.equal(r.source_ref,'Sesongsammenligning: a / b');assert.match(r.statement,/ikke dokumentert årsak/);
});
test('reject absent review, missing limitations, inconsistent delta and duplicate or censored source',()=>{
 for(const patch of [{reviewed:false},{limitations:''},{interpretation:''},{comparison:{...comparison,delta:0}},{comparison:{...comparison,before:[{...before,qualifier:'below'}]}},{comparison:{...comparison,after:[{...after,id:'a'}]}},{comparison:{...comparison,after:[after,{...after,id:'c'}]}}])assert.throws(()=>buildExperience({...draft,...patch},'id'));
});
test('readback accepts reordered JSON keys but rejects changes',()=>{
 const r=buildExperience(draft,'id');assert.ok(sameExperience(r,{...r,value_json:{...r.value_json,comparison:{...comparison,after:[{...after}]}}}));assert.equal(sameExperience(r,{...r,status:'verified'}),false);assert.equal(sameExperience(r,{...r,value_json:{...r.value_json,limitations:'Other'}}),false);
});
