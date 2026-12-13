export type AnnualInvestmentInput={revenue:string;savings:string;operatingCost:string;reinvestment:string};
export type InvestmentInput={initialCost:number|undefined;discountRate:string;terminalValue:string;years:AnnualInvestmentInput[]};
export function blankInvestmentYear():AnnualInvestmentInput{return {revenue:'',savings:'',operatingCost:'',reinvestment:''}}
export function investmentNumber(value:string):number|undefined{
 const v=value.trim();if(!/^\d+(?:[.,]\d+)?$/.test(v))return undefined;
 const n=Number(v.replace(',','.'));return Number.isFinite(n)&&n>=0&&n<=1e9?n:undefined;
}
const signedMoney=(n:number)=>Math.round(n*100)/100;
export function calculateInvestment(input:InvestmentInput){
 const initial=input.initialCost,rate=investmentNumber(input.discountRate),terminal=investmentNumber(input.terminalValue);
 if(typeof initial!=='number'||!Number.isFinite(initial)||initial<0||initial>1e9||rate===undefined||rate>100||terminal===undefined||!input.years.length||input.years.length>30)return null;
 const parsed=input.years.map(y=>({revenue:investmentNumber(y.revenue),savings:investmentNumber(y.savings),operatingCost:investmentNumber(y.operatingCost),reinvestment:investmentNumber(y.reinvestment)}));
 if(parsed.some(y=>Object.values(y).some(v=>v===undefined)))return null;
 let cumulative=-initial,discounted=-initial,firstPayback:number|null=initial===0?0:null,lowest=cumulative;
 const rows=parsed.map((y,i)=>{
  const year=i+1,net=y.revenue!+y.savings!-y.operatingCost!-y.reinvestment!,residual=year===parsed.length?terminal:0;
  cumulative+=net;lowest=Math.min(lowest,cumulative);
  if(firstPayback===null&&cumulative>=-0.0000001)firstPayback=year;
  const pv=(net+residual)/Math.pow(1+rate/100,year);discounted+=pv;
  return {year,net:signedMoney(net),residual,netWithResidual:signedMoney(net+residual),cumulative:signedMoney(cumulative),discounted:signedMoney(pv)};
 });
 const afterPaybackNegative=firstPayback!==null&&rows.some(r=>r.year>firstPayback!&&r.cumulative<0);
 // Payback deliberately excludes resale value; cash flow assumes year-end timing.
 return {rows,initialCost:initial,rate,terminal,firstPayback,afterPaybackNegative,netWithoutResidual:signedMoney(cumulative),netWithResidual:signedMoney(cumulative+terminal),npv:signedMoney(discounted),peakFunding:signedMoney(Math.max(0,-lowest))};
}
