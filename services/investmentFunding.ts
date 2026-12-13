import {investmentNumber} from './investmentCashflow';
import {planStart,planEnd,type buildInvestmentPlan} from './investmentPlanner';
export type PlanRows=NonNullable<ReturnType<typeof buildInvestmentPlan>['rows']>;
export type FundingYear={year:number;equity:string;loan:string;grant:string;possibleGrant:string;farmNet:string;principal:string;interest:string};
export type FundingInput={opening:string;reserve:string;years:FundingYear[]};
export const fundingFields=['equity','loan','grant','possibleGrant','farmNet','principal','interest'] as const;
export function blankFunding():FundingInput{return {opening:'',reserve:'',years:Array.from({length:planEnd-planStart+1},(_,i)=>({year:planStart+i,equity:'',loan:'',grant:'',possibleGrant:'',farmNet:'',principal:'',interest:''}))};}
const cents=(n:number)=>Math.round(n*100);
const euros=(n:number)=>n/100;
function parse(value:string,signed=false):number|undefined{
 const v=value.trim();if(signed&&v.startsWith('-')){const n=investmentNumber(v.slice(1));return n===undefined?undefined:-cents(n);}
 const n=investmentNumber(v);return n===undefined?undefined:cents(n);
}
export function calculateFunding(plan:PlanRows,input:FundingInput,confirmed:boolean){
 const opening=parse(input.opening),reserve=parse(input.reserve);
 if(!confirmed||opening===undefined||reserve===undefined||plan.length!==planEnd-planStart+1||input.years.length!==plan.length)return null;
 const parsed=input.years.map((y,i)=>{
  if(y.year!==planStart+i||plan[i].year!==y.year)return null;
  const values=fundingFields.map(k=>parse(y[k],k==='farmNet'));
  if(values.some(v=>v===undefined))return null;
  const [equity,loan,grant,possibleGrant,farmNet,principal,interest]=values as number[];
  return {year:y.year,equity,loan,grant,possibleGrant,farmNet,principal,interest};
 });
 if(parsed.some(y=>!y)||plan.some(p=>![p.initial,p.reinvestment,p.netOperating].every(Number.isFinite)||p.initial<0||p.reinvestment<0))return null;
 let cash=opening,peakGap=0,firstGap:number|null=null;
 const rows=parsed.map((y,i)=>{
  const f=y!,p=plan[i],start=cash+f.equity+f.loan-cents(p.initial);
  const end=start+cents(p.netOperating)-cents(p.reinvestment)+f.grant+f.farmNet-f.principal-f.interest;
  const gap=Math.max(0,reserve-start,reserve-end);
  if(gap>0&&firstGap===null)firstGap=f.year;
  peakGap=Math.max(peakGap,gap);cash=end;
  return {year:f.year,start:euros(start),end:euros(end),gap:euros(gap),equity:euros(f.equity),loan:euros(f.loan),grant:euros(f.grant),possibleGrant:euros(f.possibleGrant),farmNet:euros(f.farmNet),debtService:euros(f.principal+f.interest)};
 });
 return {rows,peakGap:euros(peakGap),firstGap,endingCash:euros(cash),possibleGrants:euros(parsed.reduce((s,y)=>s+y!.possibleGrant,0))};
}
