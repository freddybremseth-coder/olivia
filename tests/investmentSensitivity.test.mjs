import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateInvestment} from '../services/investmentCashflow.ts';
import {calculateSensitivity,sensitivityPercent,neutralSensitivity,comparableInvestment,snapshotInvestment} from '../services/investmentSensitivity.ts';
const base={initialCost:1000,discountRate:'0',terminalValue:'100',years:[{revenue:'1000',savings:'100',operatingCost:'200',reinvestment:'0'},{revenue:'1000',savings:'100',operatingCost:'200',reinvestment:'0'}]};
test('neutral adjustments exactly preserve baseline',()=>{
 const x=calculateSensitivity(base,neutralSensitivity());
 assert.deepEqual(x.result,calculateInvestment(base));
 assert.equal(x.npvDelta,0);assert.equal(x.fundingDelta,0);
});
test('combined income reduction and increased costs reuses cashflow model',()=>{
 const x=calculateSensitivity(base,{...neutralSensitivity(),revenue:'-20',operatingCost:'+50',initialCost:'10'});
 assert.equal(x.result.npv,200);assert.equal(x.original.npv,900);
 assert.equal(x.npvDelta,-700);assert.equal(x.fundingDelta,100);
 assert.equal(x.result.firstPayback,2);assert.equal(x.scenario.years[0].revenue,'800.00');
 assert.equal(base.years[0].revenue,'1000');
});
test('missing invalid and extreme inputs fail closed',()=>{
 assert.equal(calculateSensitivity({...base,discountRate:''},neutralSensitivity()),null);
 for(const v of ['','-101','1001','Infinity','1e2','--2'])assert.equal(sensitivityPercent(v),undefined);
 assert.equal(sensitivityPercent('-100'),-100);assert.equal(sensitivityPercent('+10,5'),10.5);
 assert.equal(calculateSensitivity({...base,initialCost:1e9},{...neutralSensitivity(),initialCost:'1'}),null);
 assert.equal(calculateSensitivity(base,{...neutralSensitivity(),revenue:''}),null);
 const x=calculateSensitivity(base,{...neutralSensitivity(),revenue:'-100'});assert.equal(x.scenario.years[0].revenue,'0.00');assert.equal(x.result.firstPayback,null);
});
test('snapshots retain independent values and require same horizon and discount rate',()=>{
 const x=snapshotInvestment(base);x.years[0].revenue='0';
 assert.equal(base.years[0].revenue,'1000');
 assert.equal(comparableInvestment(base,x),true);
 assert.equal(comparableInvestment(base,{...base,discountRate:'5'}),false);
 assert.equal(comparableInvestment(base,{...base,years:[base.years[0]]}),false);
});
