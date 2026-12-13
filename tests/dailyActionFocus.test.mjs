import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyActionFocus} from '../services/dailyActionFocus.ts';
const p={id:'a',scenario_id:'s',parcel_id:'q',event_date:'2026-12-12',title:'Planting'};
const c={id:'a',learning_id:'review-1',scenario_id:'s',parcel_id:'q',due_date:'2026-12-13',metric:'tree_survival',control_note:'Count again'};
const report={projects:new Map([['s','Project']]),past:[p],today:[],upcoming:[]};
const controls={past:[],today:[c],upcoming:[]};
test('combines both sources chronologically without conflating their identities',()=>{const result=dailyActionFocus(report,controls,['q']);assert.equal(result.complete,true);assert.equal(result.past,1);assert.equal(result.today,1);assert.equal(result.upcoming,0);assert.deepEqual(result.actions.map(a=>[a.id,a.section,a.scenarioId,a.parcelId]),[['journal:a','journal','s','q'],['control:a','experience','s','q']]);});
test('unavailable controls do not imply zero controls; invalid scope blocks list',()=>{const result=dailyActionFocus(report,null,['q']);assert.equal(result.complete,false);assert.equal(result.actions.length,1);assert.equal(dailyActionFocus(report,controls,[]),null);assert.equal(dailyActionFocus(report,{...controls,today:[{...c,scenario_id:'other'}]},['q']),null);});
test('duplicate items blocked; completed items are not added from historical counts',()=>{assert.equal(dailyActionFocus({...report,past:[p,p]},controls,['q']),null);const result=dailyActionFocus({...report,past:[],linked:[p]}, {...controls,today:[]},['q']);assert.equal(result.actions.length,0);});

test('direct control route retains exact saved experience identity',()=>{
 const result=dailyActionFocus(report,controls,['q']);
 assert.equal(result.actions[1].experienceId,'review-1');
 assert.equal(result.actions[0].experienceId,undefined);
 assert.equal(dailyActionFocus(report,{...controls,today:[{...c,learning_id:''}]},['q']),null);
});
