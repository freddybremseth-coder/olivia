import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateInvestment,investmentNumber,blankInvestmentYear} from '../services/investmentCashflow.ts';
const row=(revenue='0',savings='0',operatingCost='0',reinvestment='0')=>({revenue,savings,operatingCost,reinvestment});
const run=(years,patch={})=>calculateInvestment({initialCost:1000,discountRate:'0',terminalValue:'0',years,...patch});
test('incremental flows preserve delayed revenue and capital requirement',()=>{
 const x=run([row('0','0','100'),row('500','0','100'),row('1000','0','100')]);
 assert.equal(x.peakFunding,1100);assert.equal(x.firstPayback,3);assert.equal(x.netWithoutResidual,200);assert.equal(x.npv,200);
});
test('discounting and terminal value do not create operating payback',()=>{
 const x=run([row('500'),row('500')],{discountRate:'10',terminalValue:'100'});
 assert.equal(x.firstPayback,2);assert.equal(x.npv,-49.59);assert.equal(x.netWithResidual,100);
 const onlyResidual=run([row()],{terminalValue:'2000'});
 assert.equal(onlyResidual.firstPayback,null);assert.equal(onlyResidual.npv,1000);assert.equal(onlyResidual.peakFunding,1000);
});
test('warn about later negative cumulative cash flow',()=>{
 const x=run([row('1200'),row('0','0','300')]);assert.equal(x.firstPayback,1);assert.equal(x.afterPaybackNegative,true);assert.equal(x.netWithoutResidual,-100);
});
test('explicit zeros allowed, missing and invalid assumptions block results',()=>{
 assert.equal(run([row()],{initialCost:0}).firstPayback,0);
 for(const patch of [{initialCost:undefined},{discountRate:''},{discountRate:'101'},{terminalValue:''},{initialCost:-1}])assert.equal(run([row()],patch),null);
 assert.equal(run([blankInvestmentYear()]),null);assert.equal(run([]),null);assert.equal(run(Array.from({length:31},()=>row())),null);
 for(const v of ['','-1','1e3','1.2.3','Infinity','1000000001'])assert.equal(investmentNumber(v),undefined);
 assert.equal(investmentNumber('2,5'),2.5);
});
