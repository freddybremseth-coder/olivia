import {calculateInvestment,type InvestmentInput} from './investmentCashflow';
import {snapshotInvestment} from './investmentSensitivity';
export type InvestmentSnapshot={id:string;name:string;basis:string;input:InvestmentInput;model_version:1};
export type SavedInvestment=InvestmentSnapshot&{created_at:string};
export function buildInvestmentSnapshot(id:string,name:string,basis:string,input:InvestmentInput):InvestmentSnapshot{
 const n=name.trim(),description=basis.trim();
 if(!id||!n||n.length>100||!description||description.length>2000||!calculateInvestment(input))throw Error('Fullfør scenarioet, navn og sammenligningsgrunnlag.');
 const copy=snapshotInvestment(input);
 const values=[copy.discountRate,copy.terminalValue,...copy.years.flatMap(y=>[y.revenue,y.savings,y.operatingCost,y.reinvestment])];
 if(values.some(v=>v.trim().length>40))throw Error('Beløpene må være på maksimalt 40 tegn.');
 copy.discountRate=copy.discountRate.trim();copy.terminalValue=copy.terminalValue.trim();
 copy.years=copy.years.map(y=>({revenue:y.revenue.trim(),savings:y.savings.trim(),operatingCost:y.operatingCost.trim(),reinvestment:y.reinvestment.trim()}));
 return {id,name:n,basis:description,input:copy,model_version:1};
}
export function sameInvestmentSnapshot(a:InvestmentSnapshot,b:InvestmentSnapshot){
 const canonical=(v:unknown):string=>v&&typeof v==='object'?(Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical((v as Record<string,unknown>)[k])).join(',')+'}'):JSON.stringify(v)??'null';
 return (['id','name','basis','input','model_version'] as const).every(k=>canonical(a[k])===canonical(b[k]));
}
export function portfolioComparison(rows:SavedInvestment[],confirmed:boolean){
 if(!confirmed||rows.length<2||rows.length>4||new Set(rows.map(r=>r.id)).size!==rows.length)return null;
 const results=rows.map(r=>r.model_version===1?calculateInvestment(r.input):null);
 const first=results[0];if(!first||results.some(x=>!x||x.rate!==first.rate||x.rows.length!==first.rows.length))return null;
 return rows.map((r,i)=>({id:r.id,name:r.name,result:results[i]!,npvDelta:Math.round((results[i]!.npv-first.npv)*100)/100,fundingDelta:Math.round((results[i]!.peakFunding-first.peakFunding)*100)/100}));
}
