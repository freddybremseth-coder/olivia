import test from 'node:test';
import assert from 'node:assert/strict';
import {buildProjectLog,sameProjectLog} from '../services/investmentProjectLog.ts';
const p={id:'p',model_version:1,entries:[{scenario:{id:'s'}}]};
const draft={kind:'planned',event_date:'2027-03-01',title:' Planting ',evidence:' Supplier quote '};
const build=(v=draft,ok=true,s='s',parcel='parcel')=>buildProjectLog('id',p,s,parcel,['parcel'],v,ok,'2026-12-13');
test('planned future milestones allowed, scope and exact readback preserved',()=>{const r=build();assert.equal(r.title,'Planting');assert.equal(r.evidence,'Supplier quote');assert.equal(r.parcel_id,'parcel');assert.equal(sameProjectLog(r,{...r}),true);assert.equal(sameProjectLog(r,{...r,parcel_id:'other'}),false);});
test('future actual events, invalid dates and empty evidence blocked',()=>{for(const x of [{...draft,kind:'completed'},{...draft,kind:'observation'},{...draft,event_date:'2027-02-30'},{...draft,evidence:' '},{...draft,kind:'unknown'}])assert.throws(()=>build(x));});
test('actual observation today accepted, unknown scope and unconfirmed blocked',()=>{assert.equal(build({...draft,kind:'observation',event_date:'2026-12-13'}).kind,'observation');assert.throws(()=>build(draft,false));assert.throws(()=>build(draft,true,'unknown'));assert.throws(()=>build(draft,true,'s','unknown'));});
