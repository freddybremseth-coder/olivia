import {calculateInvestment,investmentNumber} from './investmentCashflow';
import type {PlanEntry} from './investmentPlanner';
export type PerformanceActual={initial:string;revenue:string;savings:string;operatingCost:string;reinvestment:string;source:string};
export const performanceFields=['initial','revenue','savings','operatingCost','reinvestment'] as const;
export type PerformanceField=typeof performanceFields[number];
export const blankActual=():PerformanceActual=>({initial:'',revenue:'',savings:'',operatingCost:'',reinvestment:'',source:''});
export function madridCalendarYear(now=new Date()){return Number(new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Europe/Madrid'}).format(now));}
const cents=(n:number)=>Math.round(n*100);
function parse(value:string,signed:boolean){
 const v=value.trim();if(signed&&v.startsWith('-')){const n=investmentNumber(v.slice(1));return n===undefined?undefined:-cents(n);}
 const n=investmentNumber(v);return n===undefined?undefined:cents(n);
}
export function compareInvestmentPerformance(entry:PlanEntry,year:number,actual:PerformanceActual,confirmed:boolean,currentYear:number){
 if(!confirmed||!Number.isInteger(year)||!Number.isInteger(currentYear)||year>=currentYear||!actual.source.trim()||actual.source.trim().length>2000||entry.scenario.model_version!==1||!calculateInvestment(entry.scenario.input))return null;
 const offset=year-entry.start,expected=entry.scenario.input.years[offset];
 if(!Number.isInteger(offset)||offset<0||!expected)return null;
 const values=performanceFields.map(k=>parse(actual[k],k==='revenue'||k==='savings'));
 if(values.some(v=>v===undefined))return null;
 const [initial,revenue,savings,operatingCost,reinvestment]=values as number[];
 // Actual initial outlay may occur later than planned; do not silently classify it as reinvestment.
 const baseline=[offset===0?cents(entry.scenario.input.initialCost!):0,cents(investmentNumber(expected.revenue)!),cents(investmentNumber(expected.savings)!),cents(investmentNumber(expected.operatingCost)!),cents(investmentNumber(expected.reinvestment)!)];
 const net=(x:number[])=>x[1]+x[2]-x[0]-x[3]-x[4];
 const rows=performanceFields.map((field,i)=>({field,expected:baseline[i]/100,actual:values[i]!/100,delta:(values[i]!-baseline[i])/100}));
 return {rows,expectedNet:net(baseline)/100,actualNet:net([initial,revenue,savings,operatingCost,reinvestment])/100,netDelta:(net(values as number[])-net(baseline))/100};
}
