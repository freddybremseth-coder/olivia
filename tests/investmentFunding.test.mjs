import test from 'node:test';
import assert from 'node:assert/strict';
import {blankFunding,calculateFunding,fundingFields} from '../services/investmentFunding.ts';
const rows=()=>Array.from({length:9},(_,i)=>({year:2027+i,initial:i===0?1500:0,reinvestment:i===0?100:0,netOperating:i===0?300:0,capitalOutlay:i===0?1600:0,net:i===0?-1300:0,startBalance:0,balance:0}));
function input(){const x=blankFunding();x.opening='1000';x.reserve='100';for(const y of x.years)for(const k of fundingFields)y[k]='0';Object.assign(x.years[0],{equity:'200',loan:'100',grant:'500',possibleGrant:'9000',farmNet:'-50',principal:'100',interest:'50'});return x;}
test('year-end grants cannot finance a start-of-year shortfall; possible grants excluded',()=>{
 const x=calculateFunding(rows(),input(),true);assert.equal(x.rows[0].start,-200);assert.equal(x.rows[0].end,300);assert.equal(x.rows[0].gap,300);assert.equal(x.peakGap,300);assert.equal(x.firstGap,2027);assert.equal(x.endingCash,300);assert.equal(x.possibleGrants,9000);assert.equal(x.rows[0].debtService,150);
});
test('incomplete, invalid, unconfirmed or misaligned assumptions blocked',()=>{
 assert.equal(calculateFunding(rows(),blankFunding(),true),null);assert.equal(calculateFunding(rows(),input(),false),null);
 for(const [key,value] of [['loan','-1'],['grant',''],['interest','NaN'],['farmNet','-1000000001']]){const x=input();x.years[0][key]=value;assert.equal(calculateFunding(rows(),x,true),null);}
 const x=input();x.years[1].year=2027;assert.equal(calculateFunding(rows(),x,true),null);
 assert.equal(calculateFunding(rows().slice(1),input(),true),null);
});
test('negative farm cash flow carries forward; no hypothetical grant offsets it',()=>{
 const x=input();x.years[1].farmNet='-400,50';x.years[1].possibleGrant='9999';
 const p=calculateFunding(rows(),x,true);assert.equal(p.rows[1].end,-100.5);assert.equal(p.rows[2].start,-100.5);assert.equal(p.endingCash,-100.5);
});
