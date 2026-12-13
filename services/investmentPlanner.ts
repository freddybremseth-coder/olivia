import {calculateInvestment,investmentNumber} from './investmentCashflow';
import type {SavedInvestment} from './investmentPortfolio';
export const planStart=2027, planEnd=2035;
export type PlanEntry={project:string;scenario:SavedInvestment;start:number;priority:'high'|'normal'|'low';requires:string};
export const projectKey=(name:string)=>name.trim().replace(/\s+/g,' ').toLocaleLowerCase('nb-NO');
const money=(n:number)=>Math.round(n*100)/100;
export function buildInvestmentPlan(entries:PlanEntry[],confirmed:boolean){
 const errors:string[]=[];
 if(!entries.length)return {errors:['Velg minst ett prosjekt.'],rows:null,truncated:false};
 if(entries.length>30)errors.push('Maksimalt 30 prosjekter per arbeidsplan.');
 const keys=entries.map(e=>projectKey(e.project));
 if(keys.some(k=>!k)||new Set(keys).size!==keys.length)errors.push('Bruk ett unikt prosjektnavn per valgt alternativ.');
 if(new Set(entries.map(e=>e.scenario.id)).size!==entries.length)errors.push('Samme scenario kan bare inngå én gang.');
 for(const e of entries){
  if(!Number.isInteger(e.start)||e.start<planStart||e.start>planEnd)errors.push(e.project+': ugyldig startår.');
  if(e.scenario.model_version!==1||!calculateInvestment(e.scenario.input))errors.push(e.project+': ugyldig scenario.');
  if(e.requires.trim()){
   const p=entries.find(x=>projectKey(x.project)===projectKey(e.requires));
   if(!p||p===e||p.start>=e.start)errors.push(e.project+': avhengigheten må være et annet valgt prosjekt med tidligere startår.');
  }
 }
 if(!confirmed)errors.push('Bekreft felles pris-/avgiftsgrunnlag og uavhengige, ikke-overlappende kontantstrømmer.');
 if(errors.length)return {errors,rows:null,truncated:false};
 let balance=0;
 const rows=Array.from({length:planEnd-planStart+1},(_,i)=>{
  const year=planStart+i;
  let initial=0,reinvestment=0,netOperating=0;
  for(const e of entries){
   if(e.start===year)initial+=e.scenario.input.initialCost!;
   const y=e.scenario.input.years[year-e.start];
   if(y){reinvestment+=investmentNumber(y.reinvestment)!;netOperating+=investmentNumber(y.revenue)!+investmentNumber(y.savings)!-investmentNumber(y.operatingCost)!;}
  }
  const startBalance=balance-initial;
  const net=netOperating-initial-reinvestment;
  balance+=net;
  return {year,initial:money(initial),reinvestment:money(reinvestment),capitalOutlay:money(initial+reinvestment),netOperating:money(netOperating),net:money(net),startBalance:money(startBalance),balance:money(balance)};
 });
 return {errors,rows,truncated:entries.some(e=>e.start+e.scenario.input.years.length-1>planEnd)};
}
