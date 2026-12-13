import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveMilestones,buildMilestoneLink,sameMilestoneLink} from '../services/investmentMilestoneLinks.ts';
const p={id:'a',plan_id:'p',scenario_id:'s',parcel_id:'q',kind:'planned',event_date:'2027-01-01',title:'Plant',evidence:'Plan',created_at:'2026-12-13'};
const c={...p,id:'b',kind:'completed',event_date:'2026-12-12'};
const rows=[p,c];
test('explicit confirmation, same scope, one-to-one link and exact readback',()=>{
 const link=buildMilestoneLink(rows,[],'a','b',' same work ',true);
 assert.equal(link.rationale,'same work');assert.equal(resolveMilestones(rows,[link]).resolved.get('a'),c);assert.equal(sameMilestoneLink(link,{...link}),true);assert.equal(sameMilestoneLink(link,{...link,rationale:'different'}),false);
 assert.throws(()=>buildMilestoneLink(rows,[],'a','b','note',false));assert.throws(()=>buildMilestoneLink(rows,[],'a','b',' ',true));assert.throws(()=>buildMilestoneLink(rows,[],'b','a','note',true));assert.throws(()=>buildMilestoneLink([p,{...c,parcel_id:'other'}],[],'a','b','note',true));assert.throws(()=>buildMilestoneLink(rows,[link],'a','b','note',true));
});
test('unlinked or ambiguous data are never treated as completed',()=>{assert.equal(resolveMilestones(rows,[]).resolved.size,0);const link=buildMilestoneLink(rows,[],'a','b','note',true);assert.equal(resolveMilestones(rows,[link,link]),null);assert.equal(resolveMilestones([p],[link]),null);});
