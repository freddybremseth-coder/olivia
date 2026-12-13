import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyInvestmentOverview} from '../services/dailyInvestmentOverview.ts';
const p={id:'p',model_version:1,entries:[{scenario:{id:'s'},project:'Water'}]};
const row=(id,date,kind='planned')=>({id,plan_id:'p',scenario_id:'s',parcel_id:'q',kind,event_date:date,title:id,evidence:'test',created_at:'2026-12-13'});
const run=(rows,total=rows.length)=>dailyInvestmentOverview(p,rows,total,'2026-12-13');
test('separates past, today, next 30 days and later, without inferring completion',()=>{const r=run([row('a','2026-12-12'),row('b','2026-12-13'),row('c','2027-01-12'),row('d','2027-01-13'),row('e','2026-12-12','completed'),row('f','2026-12-13','observation')]);assert.equal(r.through,'2027-01-12');assert.deepEqual(r.past.map(x=>x.id),['a']);assert.deepEqual(r.today.map(x=>x.id),['b']);assert.deepEqual(r.upcoming.map(x=>x.id),['c']);assert.equal(r.later,1);assert.equal(r.completed,1);assert.equal(r.observations,1);assert.equal(r.projectCount,1);});
test('refuses truncated history, wrong plan/project, duplicate IDs and future actuals',()=>{const a=row('a','2026-12-12');assert.equal(run([a],2),null);assert.equal(run([{...a,plan_id:'other'}]),null);assert.equal(run([{...a,scenario_id:'other'}]),null);assert.equal(run([a,a]),null);assert.equal(run([row('b','2026-12-14','completed')]),null);assert.equal(run([row('c','2026-02-30')]),null);});
test('empty journal is not invented as completed or outstanding work',()=>{const r=run([]);assert.equal(r.completed,0);assert.equal(r.past.length,0);assert.equal(r.upcoming.length,0);assert.equal(r.projectCount,1);});

test('only explicit valid links move planned milestones into completed status',()=>{
 const a=row('a','2026-12-12'),b=row('b','2026-12-11','completed'),c=row('c','2026-12-13');
 const link={planned_id:'a',completed_id:'b',plan_id:'p',scenario_id:'s',parcel_id:'q',rationale:'same work'};
 const result=dailyInvestmentOverview(p,[a,b,c],3,'2026-12-13',[link]);
 assert.equal(result.past.length,0);assert.equal(result.today.length,1);assert.equal(result.linked[0].completed.event_date,'2026-12-11');
 assert.equal(dailyInvestmentOverview(p,[a,b,c],3,'2026-12-13',[link,{...link,planned_id:'c'}]),null);
 assert.equal(dailyInvestmentOverview(p,[a,b,c],3,'2026-12-13',[{...link,parcel_id:'different'}]),null);
});
