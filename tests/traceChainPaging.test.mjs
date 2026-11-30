import {test} from 'node:test';
import assert from 'node:assert/strict';
import {paged} from '../services/traceChainPaging.ts';
test('paginates all rows beyond recent-order limits',async()=>{const rows=Array.from({length:251},(_,i)=>({id:i}));const calls=[];const result=await paged(async(a,b)=>{calls.push([a,b]);return {data:rows.slice(a,b+1),error:null};});assert.equal(result.length,251);assert.deepEqual(result,rows);assert.deepEqual(calls,[[0,99],[100,199],[200,299]]);});
test('exact page and empty result terminate safely',async()=>{let calls=0;const r=await paged(async(a)=>{calls++;return {data:a===0?Array.from({length:100},(_,i)=>({id:i})):[],error:null};});assert.equal(r.length,100);assert.equal(calls,2);assert.deepEqual(await paged(async()=>({data:[],error:null})),[]);});
test('later page error does not return misleading partial result',async()=>{await assert.rejects(paged(async(a)=>a===0?{data:Array.from({length:100},()=>({})),error:null}:{data:null,error:new Error('access failed')}),/access failed/);await assert.rejects(paged(async()=>({data:null,error:null})),/Uventet/);});
