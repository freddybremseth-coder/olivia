import React,{useState} from 'react';
import {supabase} from '../services/supabaseClient';

export type AiBudgetSnapshot={
 enabled:boolean;limit_eur:number|null;reserve_eur:number|null;usd_to_eur:number|null;fx_date:string|null;version:number;
 attempts:number;unreserved:number;charged_eur:number;reserved_eur:number;pending:number;estimated_eur:number|null;converted:number;remaining_eur:number|null;as_of:string;
};
const euro=(n:number|null)=>n===null?'Ikke beregnet':new Intl.NumberFormat('no-NO',{style:'currency',currency:'EUR',minimumFractionDigits:2,maximumFractionDigits:4}).format(n);
const str=(n:number|null|undefined)=>n==null?'':String(n);
function decimal(s:string,places:number,min:number,max:number){return new RegExp('^\\d+(?:[.,]\\d{1,'+places+'})?$').test(s)&&Number(s.replace(',','.'))>=min&&Number(s.replace(',','.'))<=max}
const num=(s:string)=>Number(s.replace(',','.'));
function BudgetEditor({budget,refresh}:{budget:AiBudgetSnapshot;refresh:()=>Promise<void>}){
 const [enabled,setEnabled]=useState(budget.enabled),[limit,setLimit]=useState(str(budget.limit_eur)),[reserve,setReserve]=useState(str(budget.reserve_eur)),[fx,setFx]=useState(str(budget.usd_to_eur)),[date,setDate]=useState(budget.fx_date||''),[saving,setSaving]=useState(false),[error,setError]=useState('');
 const today=new Date().toISOString().slice(0,10);
 const valid=decimal(limit,2,0,100000)&&decimal(reserve,4,0.0001,100000)&&decimal(fx,8,0.00000001,10)&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&date<=today;
 const blocked=enabled&&budget.unreserved>0;
 const changed=enabled!==budget.enabled||num(limit)!==budget.limit_eur||num(reserve)!==budget.reserve_eur||num(fx)!==budget.usd_to_eur||date!==budget.fx_date;
 async function save(e:React.FormEvent){
  e.preventDefault();if(!valid||blocked||saving||!changed)return;
  if(!window.confirm(enabled?'Aktivere eller endre intern månedlig reservasjonsgrense? Nye AI-kall kan bli avvist. Dette er ikke et garantert fakturatak.':'Lagre budsjettgrunnlag uten aktiv økonomisk sperre?'))return;
  setSaving(true);setError('');
  try{
   const {data,error:authError}=await supabase.auth.getSession();const token=data.session?.access_token;
   if(authError||!token)throw Error('Logg inn på nytt.');
   const response=await fetch('/api/ai/health',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({action:'budget',enabled,limit_eur:num(limit),reserve_eur:num(reserve),usd_to_eur:num(fx),fx_date:date,expected_version:budget.version})});
   const result=await response.json().catch(()=>({}));
   if(!response.ok||result.ok!==true)throw Error(result.error==='unreserved_history'?'Måneden har uavklarte kall uten reservasjon. Sperren kan ikke aktiveres for denne perioden.':response.status===409?'Budsjettinnstillingene er endret. Oppdater status først.':'Lagring kunne ikke bekreftes. Oppdater fra server.');
   await refresh();
  }catch(e){setError(e instanceof Error?e.message:'Kunne ikke lagre budsjett.')}finally{setSaving(false)}
 }
 return <form onSubmit={save} className="space-y-3 border-t border-white/10 pt-4">
 <h5 className="font-bold text-sm">Administrer budsjett</h5>
 <fieldset disabled={saving} className="space-y-3">
 <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Aktiver intern månedlig reservasjonsgrense</label>
 <label className="block text-sm">Månedsgrense (EUR)<input className="mt-1 w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2" inputMode="decimal" value={limit} onChange={e=>setLimit(e.target.value)} required placeholder="Beløp i euro"/></label>
 <label className="block text-sm">Minste reservasjon per leverandørkall (EUR)<input className="mt-1 w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2" inputMode="decimal" value={reserve} onChange={e=>setReserve(e.target.value)} required placeholder="Beløp i euro"/></label>
 <label className="block text-sm">EUR per 1 USD (manuelt registrert kurs)<input className="mt-1 w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2" inputMode="decimal" value={fx} onChange={e=>setFx(e.target.value)} required placeholder="EUR per USD"/></label>
 <label className="block text-sm">Dato for kursen<input className="mt-1 w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2" type="date" max={today} value={date} onChange={e=>setDate(e.target.value)} required/></label>
 <p className="text-xs text-slate-400">Kontroller kursen mot en kilde, f.eks. <a className="underline" href="https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html" target="_blank" rel="noopener noreferrer">ECB</a>. ECB oppgir normalt USD per EUR; bruk den inverse kursen her. Ingen kurs eller budsjett fylles ut automatisk. Endringene loggføres.</p>
 {blocked&&<p role="alert" className="text-xs text-amber-300">Ureserverte kall denne måneden hindrer aktivering.</p>}
 <button type="submit" disabled={!valid||blocked||saving||!changed} className="w-full rounded-xl bg-green-500 text-black font-bold px-4 py-3 disabled:opacity-40">{saving?'Lagrer…':'Lagre budsjettpolicy'}</button>
 </fieldset>
 {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}
 <button type="button" disabled={saving} onClick={()=>void refresh()} className="text-xs underline text-slate-300">Oppdater fra server</button>
 </form>
}
export default function AiBudgetPanel({budget,canManage,refresh}:{budget?:AiBudgetSnapshot|null;canManage:boolean;refresh:()=>Promise<void>}){
 if(!budget)return <p role="status" className="text-sm text-slate-400">Budsjettdata utilgjengelige.</p>;
 const limit=budget.limit_eur;
 const percentage=limit!==null?(limit===0?100:100*budget.charged_eur/limit):null;
 const blocked=budget.enabled&&(budget.unreserved>0||budget.remaining_eur===null||budget.reserve_eur===null||budget.remaining_eur<budget.reserve_eur);
 return <section className="space-y-3 rounded-2xl border border-white/10 p-4" aria-label="Månedlig AI-budsjett">
 <h4 className="font-bold text-white">Månedlig AI-budsjett · EUR</h4>
 <p className="text-sm">{budget.enabled?'Intern sperre aktiv':'Intern sperre deaktivert'}</p>
 <div className="grid grid-cols-2 gap-3 text-sm"><div>Intern belastning<p className="text-lg font-bold">{euro(budget.charged_eur)}</p></div><div>Grense<p className="text-lg font-bold">{euro(limit)}</p></div><div>Gjenværende reservebudsjett<p className="font-bold">{euro(budget.remaining_eur)}</p></div><div>Estimert tokenkostnad i EUR<p className="font-bold">{euro(budget.estimated_eur)}</p></div></div>
 {percentage!==null&&budget.unreserved===0&&<><progress className="w-full accent-green-500" aria-label="Brukt reservasjonsbudsjett" max={100} value={Math.min(100,percentage)}/><p className="text-xs text-slate-400">{percentage.toFixed(1)} % av intern grense</p>{percentage>=90?<p role="status" className="text-sm text-amber-300">{percentage>=100?'Intern budsjettramme nådd.':'Over 90 % av intern budsjettramme brukt.'}{!budget.enabled?' Sperren er av.':''}</p>:percentage>=75?<p role="status" className="text-sm text-amber-300">Over 75 % av intern budsjettramme brukt.</p>:null}</>}
 {blocked&&<p role="alert" className="text-sm text-amber-300">Nye AI-kall er sperret av budsjettkontrollen.</p>}
 <p className="text-xs text-slate-400">{budget.unreserved} kall uten reservasjon · {budget.pending} uavsluttede · {budget.converted} av {budget.attempts} kall med EUR-estimat.</p>
 {budget.unreserved>0&&<p role="status" className="text-xs text-amber-300">Budsjettgrunnlaget er ufullstendig. Ureserverte kall er ikke regnet som null.</p>}
 <p className="text-xs text-slate-400">Kurs: {budget.usd_to_eur===null?'ikke registrert':budget.usd_to_eur+' EUR/USD'}{budget.fx_date?' · '+budget.fx_date:''}. Historiske reservasjoner beholder sin opprinnelige kurs.</p>
 <p className="text-xs text-slate-400">Intern belastning er det høyeste av reservasjonen og tilgjengelig tokenestimat per kall. Hele minimumsreservasjonen beholdes også etter avslutning. Dette er en konservativ intern kvote, ikke en garanti for leverandørens faktura. Måneden følger UTC og forespørselens starttid.</p>
 {canManage&&<BudgetEditor budget={budget} refresh={refresh}/>}
 </section>
}
