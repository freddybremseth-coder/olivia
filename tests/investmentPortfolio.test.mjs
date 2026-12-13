import test from 'node:test';
import assert from 'node:assert/strict';
import {buildInvestmentSnapshot,sameInvestmentSnapshot,portfolioComparison} from '../services/investmentPortfolio.ts';
const input={initialCost:1000,discountRate:' 5 ',terminalValue:'0',years:[{revenue:'600',savings:'0',operatingCost:'100',reinvestment:'0'},{revenue:'600',savings:'0',operatingCost:'100',reinvestment:'0'}]};
const saved=(id='a',patch={})=>({...buildInvestmentSnapshot(id,' Scenario ',' Same basis ',{...input,...patch}),created_at:'2026-12-13'});
test('preserve valid input, trim text and create independent snapshot',()=>{
 const r=saved();assert.equal(r.name,'Scenario');assert.equal(r.basis,'Same basis');assert.equal(r.input.discountRate,'5');assert.equal(r.model_version,1);assert.equal(r.input.years[0].savings,'0');
 r.input.years[0].revenue='0';assert.equal(input.years[0].revenue,'600');
});
test('incomplete assumptions or missing labels are not saved',()=>{
 for(const patch of [{discountRate:''},{terminalValue:''},{initialCost:undefined},{years:[]}])assert.throws(()=>saved('a',patch));
 assert.throws(()=>buildInvestmentSnapshot('a','','basis',input));
 assert.throws(()=>buildInvestmentSnapshot('a','name',' ',input));
 assert.throws(()=>saved('a',{terminalValue:'0.'+'0'.repeat(41)}));
});
test('readback ignores JSON property order but rejects different values',()=>{
 const r=saved();assert.ok(sameInvestmentSnapshot(r,{...r,input:{years:r.input.years,terminalValue:'0',discountRate:'5',initialCost:1000}}));
 assert.equal(sameInvestmentSnapshot(r,{...r,basis:'Other'}),false);
 assert.equal(sameInvestmentSnapshot(r,{...r,input:{...r.input,initialCost:999}}),false);
});
test('portfolio comparisons require distinct snapshots, common horizon, rate and confirmation',()=>{
 const a=saved(),b=saved('b',{initialCost:1100});
 assert.equal(portfolioComparison([a,b],false),null);
 assert.equal(portfolioComparison([a,a],true),null);
 assert.equal(portfolioComparison([a,saved('b',{discountRate:'6'})],true),null);
 assert.equal(portfolioComparison([a,saved('b',{years:[input.years[0]]})],true),null);
 const x=portfolioComparison([a,b],true);assert.equal(x[1].npvDelta,-100);assert.equal(x[1].fundingDelta,100);
});
