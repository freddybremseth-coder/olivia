import test from 'node:test';
import assert from 'node:assert/strict';
import {eligibleFollowupMeasurements,buildFollowupResult,resolveFollowupResults,sameFollowupResult} from '../services/investmentFollowupResults.ts';
const f={id:'f',learning_id:'e',plan_id:'p',scenario_id:'s',parcel_id:'q',metric:'tree_survival',due_date:'2026-12-20',control_note:'count',created_at:'2026-12-13T10:00:00Z'};
const e={id:'e',model_version:1,plan_id:'p',scenario_id:'s',parcel_id:'q',after_id:'b',before_id:'a'};
const b={id:'b',plan_id:'p',scenario_id:'s',parcel_id:'q',metric:'tree_survival',method:'measured',period_start:'2026-12-01',period_end:'2026-12-01'};
const m={...b,id:'m',period_start:'2026-12-14',period_end:'2026-12-14'};
const today='2026-12-15';
test('only newer actual scoped measurements qualify, early completion allowed',()=>{
 const rows=[b,m,{...m,id:'estimate',method:'estimated'},{...m,id:'wrong',parcel_id:'other'},{...m,id:'future',period_end:'2026-12-16'}];
 assert.deepEqual(eligibleFollowupMeasurements(f,e,rows,rows.length,today).map(x=>x.id),['m']);
 assert.deepEqual(eligibleFollowupMeasurements(f,e,rows,99,today),[]);
 const r=buildFollowupResult(f,e,rows,rows.length,'m',' reviewed ',true,today);assert.equal(r.review_note,'reviewed');assert.equal(sameFollowupResult(r,{...r}),true);
 assert.throws(()=>buildFollowupResult(f,e,rows,rows.length,'m','reviewed',false,today));
 assert.throws(()=>buildFollowupResult(f,e,rows,rows.length,'estimate','reviewed',true,today));
});
test('completion status requires distinct exact scoped links',()=>{
 const r=buildFollowupResult(f,e,[b,m],2,'m','reviewed',true,today);
 assert.equal(resolveFollowupResults([f],[]).size,0);
 assert.equal(resolveFollowupResults([f],[r]).get('f'),r);
 assert.equal(resolveFollowupResults([f],[{...r,parcel_id:'other'}]),null);
 assert.equal(resolveFollowupResults([f,{...f,id:'g'}],[r,{...r,followup_id:'g'}]),null);
});