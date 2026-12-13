import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMilestoneCorrection,sameMilestoneCorrection} from '../services/investmentMilestoneCorrections.ts';
const link={planned_id:'a',completed_id:'b',plan_id:'p',scenario_id:'s',parcel_id:'q',rationale:'old',created_at:'2026-12-13T10:00:00+00:00'};
test('requires explicit reason and confirmation, exact original link version',()=>{const r=buildMilestoneCorrection('x',link,' wrong link ',true);assert.equal(r.reason,'wrong link');assert.equal(r.expected_created_at,link.created_at);assert.throws(()=>buildMilestoneCorrection('x',link,'wrong',false));assert.throws(()=>buildMilestoneCorrection('x',link,' ',true));assert.throws(()=>buildMilestoneCorrection('x',{...link,created_at:'invalid'},'wrong',true));});
test('readback binds audit request to original scope and version',()=>{const r=buildMilestoneCorrection('x',link,'wrong',true),saved={...r,original_link:link};assert.equal(sameMilestoneCorrection(r,saved),true);assert.equal(sameMilestoneCorrection(r,{...saved,reason:'other'}),false);assert.equal(sameMilestoneCorrection(r,{...saved,original_link:{...link,completed_id:'other'}}),false);});
