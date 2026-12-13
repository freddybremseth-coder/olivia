import test from 'node:test';
import assert from 'node:assert/strict';
import {blankFunding,fundingFields} from '../services/investmentFunding.ts';
import {investmentDecisionEvidence,investmentReviewPrompt} from '../services/investmentDecisionEvidence.ts';
function fixture(){
 const funding=blankFunding();funding.opening='1000';funding.reserve='100';for(const y of funding.years)for(const k of fundingFields)y[k]='0';funding.years[0].possibleGrant='9000';
 const scenario=(id)=>({id,name:'PRIVATE NAME',basis:'PRIVATE BASIS',created_at:'2026-12-13',model_version:1,input:{initialCost:1500,discountRate:'5',terminalValue:'5000',years:[{revenue:'400',savings:'100',operatingCost:'100',reinvestment:'200'}]}});
 return {id:'private-plan-id',name:'PRIVATE PLAN',notes:'PRIVATE NOTES',created_at:'2026-12-13',model_version:1,funding,entries:[{project:'Private Water',scenario:scenario('private-scenario-a'),start:2027,priority:'high',requires:''},{project:'Private Trees',scenario:scenario('private-scenario-b'),start:2028,priority:'normal',requires:'Private   Water'}]};
}
test('uses deterministic funding numbers and excludes uncertain grants, names and identifiers',()=>{
 const e=investmentDecisionEvidence(fixture(),null,2028);
 assert.equal(e.capital.peakGap,1900);assert.equal(e.capital.firstGap,2027);assert.equal(e.capital.possibleGrantsExcluded,9000);assert.equal(e.projects[1].requires,1);assert.equal(e.experience,null);
 const prompt=investmentReviewPrompt(e);for(const privateValue of ['PRIVATE','Private Water','Private Trees','private-plan-id','private-scenario'])assert.ok(!prompt.includes(privateValue));
});
test('only explicit matching completed review contributes experience; no private source notes',()=>{
 const p=fixture(),review={id:'review-id',plan_id:p.id,scenario_id:p.entries[0].scenario.id,year:2027,model_version:1,actual:{initial:'1500',revenue:'450',savings:'100',operatingCost:'100',reinvestment:'200',source:'SECRET RECEIPT'}};
 const e=investmentDecisionEvidence(p,review,2028);assert.equal(e.experience.netDelta,50);assert.ok(!investmentReviewPrompt(e).includes('SECRET RECEIPT'));assert.equal(investmentDecisionEvidence(p,review,2027),null);assert.equal(investmentDecisionEvidence(p,{...review,plan_id:'different'},2028),null);
});
test('unknown or incomplete plan is blocked',()=>{const p=fixture();assert.equal(investmentDecisionEvidence({...p,model_version:2},null,2028),null);assert.equal(investmentDecisionEvidence({...p,funding:blankFunding()},null,2028),null);});

test('all financial evidence fields are explicit and survive serialization',()=>{
 const e=investmentDecisionEvidence(fixture(),null,2028);
 const p=e.projects[0];
 assert.equal(p.initial,1500);assert.equal(p.rate,5);assert.equal(p.terminal,5000);assert.equal(p.npv,3452.38);assert.equal(p.payback,null);assert.equal(p.peakFunding,1500);assert.equal(p.years,1);assert.equal(p.afterPaybackNegative,false);
 const round=JSON.parse(JSON.stringify(e));assert.deepEqual(round,e);
 assert.equal(round.capital.years[0].start,-500);assert.equal(round.capital.years[0].end,-300);assert.equal(round.capital.years[0].gap,600);
});
