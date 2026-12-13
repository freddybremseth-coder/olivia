import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeBudgetEvidence} from '../services/budgetEvidence.ts';
const i=(patch={})=>({id:'i',season:'2025/26',amount:100,currency:'EUR',status:'received',payment_date:null,...patch});
const e=(patch={})=>({id:'e',season:'2025/26',amount:20,currency:'EUR',accounting_status:'posted',date:'2026-01-01',...patch});
test('separates status and flags missing payment date',()=>{const [r]=summarizeBudgetEvidence([i(),i({status:'expected',amount:999})],[e(),e({accounting_status:'planned',amount:500}),e({accounting_status:'rejected',amount:200})]);assert.equal(r.received,100);assert.equal(r.undatedReceived,1);assert.equal(r.posted,20);assert.equal(r.planned,500);assert.equal(r.otherIncome,1);assert.equal(r.otherExpenses,1);});
test('never merges different registered seasons or currencies',()=>{const r=summarizeBudgetEvidence([i({currency:'USD'}),i({amount:null})],[e({season:'2026'}),e({date:'2026-02-30'})]);assert.equal(r.length,2);const a=r.find(x=>x.season==='2025/26');assert.equal(a.invalid,2);assert.equal(a.receivedCount,0);assert.equal(a.undatedPosted,1);assert.equal(r.find(x=>x.season==='2026').posted,20);});
test('empty journal is not invented history',()=>assert.deepEqual(summarizeBudgetEvidence([],[]),[]));
