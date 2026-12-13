import {buildInvestmentPlan,type PlanEntry} from './investmentPlanner';
import {calculateFunding,type FundingInput} from './investmentFunding';
export type StrategicPlan={id:string;name:string;notes:string;entries:PlanEntry[];funding:FundingInput;model_version:1};
export type SavedStrategicPlan=StrategicPlan&{created_at:string};
export function buildStrategicPlan(id:string,name:string,notes:string,entries:PlanEntry[],funding:FundingInput,projectsConfirmed:boolean,fundingConfirmed:boolean):StrategicPlan{
 const n=name.trim(),description=notes.trim(),plan=buildInvestmentPlan(entries,projectsConfirmed);
 if(!id||!n||n.length>100||!description||description.length>2000||!plan.rows||!calculateFunding(plan.rows,funding,fundingConfirmed))throw Error('Fullfør og bekreft prosjekt- og finansieringsplanen, navn og notater.');
 if(entries.some(e=>e.project.trim().length>100||e.requires.trim().length>100||!['high','normal','low'].includes(e.priority)))throw Error('Kontroller prosjektnavn, avhengigheter og prioritet.');
 return {id,name:n,notes:description,entries:entries.map(e=>({...e,project:e.project.trim(),requires:e.requires.trim(),scenario:{...e.scenario,input:{...e.scenario.input,years:e.scenario.input.years.map(y=>({...y}))}}})),funding:{opening:funding.opening.trim(),reserve:funding.reserve.trim(),years:funding.years.map(y=>({...y,equity:y.equity.trim(),loan:y.loan.trim(),grant:y.grant.trim(),possibleGrant:y.possibleGrant.trim(),farmNet:y.farmNet.trim(),principal:y.principal.trim(),interest:y.interest.trim()}))},model_version:1};
}
export function sameStrategicPlan(a:StrategicPlan,b:StrategicPlan){
 const canonical=(v:unknown):string=>v&&typeof v==='object'?(Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical((v as Record<string,unknown>)[k])).join(',')+'}'):JSON.stringify(v)??'null';
 return (['id','name','notes','entries','funding','model_version'] as const).every(k=>canonical(a[k])===canonical(b[k]));
}
export function strategicPlanResult(row:SavedStrategicPlan){
 if(row.model_version!==1)return null;
 const plan=buildInvestmentPlan(row.entries,true);
 return plan.rows?calculateFunding(plan.rows,row.funding,true):null;
}
