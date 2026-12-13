import {calculateInvestment,investmentNumber,type InvestmentInput} from './investmentCashflow';
export type SensitivityInput={revenue:string;savings:string;operatingCost:string;reinvestment:string;initialCost:string;terminalValue:string};
export const neutralSensitivity=():SensitivityInput=>({revenue:'0',savings:'0',operatingCost:'0',reinvestment:'0',initialCost:'0',terminalValue:'0'});
export function sensitivityPercent(value:string):number|undefined{
 const v=value.trim();if(!/^[+-]?\d+(?:[.,]\d+)?$/.test(v))return undefined;
 const n=Number(v.replace(',','.'));return Number.isFinite(n)&&n>=-100&&n<=1000?n:undefined;
}
const fields=['revenue','savings','operatingCost','reinvestment'] as const;
export function calculateSensitivity(base:InvestmentInput,changes:SensitivityInput){
 const original=calculateInvestment(base);
 if(!original)return null;
 const percentages=Object.fromEntries((Object.keys(neutralSensitivity()) as (keyof SensitivityInput)[]).map(k=>[k,sensitivityPercent(changes[k])])) as Record<keyof SensitivityInput,number|undefined>;
 if(Object.values(percentages).some(v=>v===undefined))return null;
 const scale=(value:number,key:keyof SensitivityInput)=>Math.round(value*(1+percentages[key]!/100)*100)/100;
 // Zero adjustments preserve the original numbers, including sub-cent
 // assumptions, rather than introduce rounding in the baseline.
 const adjusted=(value:string,key:keyof SensitivityInput)=>percentages[key]===0?value:scale(investmentNumber(value)!,key).toFixed(2);
 const scenario:InvestmentInput={
  initialCost:percentages.initialCost===0?base.initialCost:scale(base.initialCost!, 'initialCost'),
  discountRate:base.discountRate,
  terminalValue:adjusted(base.terminalValue,'terminalValue'),
  years:base.years.map(y=>Object.fromEntries(fields.map(k=>[k,adjusted(y[k],k)])) as InvestmentInput['years'][number])
 };
 const result=calculateInvestment(scenario);
 if(!result)return null;
 return {original,result,scenario,npvDelta:Math.round((result.npv-original.npv)*100)/100,fundingDelta:Math.round((result.peakFunding-original.peakFunding)*100)/100};
}
export function comparableInvestment(a:InvestmentInput,b:InvestmentInput){
 const x=calculateInvestment(a),y=calculateInvestment(b);
 return !!x&&!!y&&a.years.length===b.years.length&&x.rate===y.rate;
}
export function snapshotInvestment(input:InvestmentInput):InvestmentInput{
 return {...input,years:input.years.map(y=>({...y}))};
}
