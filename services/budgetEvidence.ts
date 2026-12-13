export type IncomeEvidence={id:string;season:string;amount:number|null;currency:string|null;status:string|null;payment_date:string|null};
export type ExpenseEvidence={id:string;season:string;amount:number|null;currency:string|null;accounting_status:string|null;date:string|null};
const dateValid=(v:string|null)=>{if(!v||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;};
function cents(amount:number|null,currency:string|null){
 if(currency!=='EUR'||typeof amount!=='number'||!Number.isFinite(amount))return null;
 const n=Math.round(amount*100);
 return Number.isSafeInteger(n)&&Math.abs(n-amount*100)<0.00001?n:null;
}
export function summarizeBudgetEvidence(income:IncomeEvidence[],expenses:ExpenseEvidence[]){
 const groups=new Map<string,{season:string;received: number;receivedCount:number;undatedReceived:number;posted:number;postedCount:number;undatedPosted:number;planned:number;plannedCount:number;otherIncome:number;otherExpenses:number;invalid:number}>();
 function group(season:string){const key=season?.trim()||'Ukjent sesong';let g=groups.get(key);if(!g){g={season:key,received:0,receivedCount:0,undatedReceived:0,posted:0,postedCount:0,undatedPosted:0,planned:0,plannedCount:0,otherIncome:0,otherExpenses:0,invalid:0};groups.set(key,g);}return g;}
 for(const r of income){const g=group(r.season);if(r.status!=='received'){g.otherIncome++;continue;}const n=cents(r.amount,r.currency);if(n===null){g.invalid++;continue;}g.received+=n;g.receivedCount++;if(!dateValid(r.payment_date))g.undatedReceived++;}
 for(const r of expenses){const g=group(r.season);if(r.accounting_status!=='posted'&&r.accounting_status!=='planned'){g.otherExpenses++;continue;}const n=cents(r.amount,r.currency);if(n===null){g.invalid++;continue;}if(r.accounting_status==='posted'){g.posted+=n;g.postedCount++;if(!dateValid(r.date))g.undatedPosted++;}else{g.planned+=n;g.plannedCount++;}}
 return [...groups.values()].sort((a,b)=>b.season.localeCompare(a.season)).map(g=>({...g,received:g.received/100,posted:g.posted/100,planned:g.planned/100}));
}
