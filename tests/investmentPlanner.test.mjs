import test from 'node:test';
import assert from 'node:assert/strict';
import {buildInvestmentPlan} from '../services/investmentPlanner.ts';
const scenario=(id)=>({id,name:id,basis:'same',created_at:'2026-12-13',model_version:1,input:{initialCost:1000,discountRate:'5',terminalValue:'5000',years:[{revenue:'400',savings:'100',operatingCost:'100',reinvestment:'200'},{revenue:'600',savings:'0',operatingCost:'100',reinvestment:'0'}]}});
const entry=(project='Water',id='a',start=2027,requires='')=>({project,scenario:scenario(id),start,priority:'normal',requires});
test('calendar correctly staggers projects and excludes terminal value',()=>{
 const p=buildInvestmentPlan([entry(),entry('Trees','b',2028,'Water')],true);
 assert.deepEqual(p.errors,[]);assert.equal(p.rows[0].startBalance,-1000);assert.equal(p.rows[0].net,-800);assert.equal(p.rows[1].initial,1000);assert.equal(p.rows[1].reinvestment,200);assert.equal(p.rows[1].net,-300);assert.equal(p.rows[1].startBalance,-1800);assert.equal(p.rows[2].net,500);assert.equal(p.rows[8].balance,-600);
});
test('no total without explicit confirmation; duplicates and missing or later dependencies blocked',()=>{
 for(const es of [[entry(),entry(' water ','b')],[entry(),entry('Trees','a')],[entry('Trees','b',2027,'Water'),entry()],[entry('Trees','b',2029,'Missing')],[entry('Trees','b',2026)]])assert.equal(buildInvestmentPlan(es,true).rows,null);
 assert.equal(buildInvestmentPlan([entry()],false).rows,null);
});
test('horizon truncation is disclosed',()=>{const p=buildInvestmentPlan([entry('Water','a',2035)],true);assert.equal(p.truncated,true);assert.equal(p.rows[8].net,-800);});
