import React from 'react';
type MonthlyProvider={provider:'openai'|'claude'|'gemini';attempts:number;completed:number;successful:number;quota_errors:number;token_reports:number;input_tokens:number|null;output_tokens:number|null};
type ModelUsage={provider:string;requested_model:string|null;reported_model:string|null;request_source:string|null;attempts:number;completed:number;token_reports:number;input_tokens:number|null;output_tokens:number|null};
export type AiMonthlySnapshot={as_of:string;month_start:string;month_end:string;providers:MonthlyProvider[];daily:{day:string;attempts:number;successful:number}[];models?:ModelUsage[]|null};
const fmt=(n:number|null)=>n===null?'Ikke rapportert':n.toLocaleString('no-NO');
const label=(p:string)=>p==='openai'?'OpenAI':p==='claude'?'Claude':'Gemini';
export default function AiMonthlyUsagePanel({monthly,loading}:{monthly?:AiMonthlySnapshot|null;loading:boolean}){
 if(loading)return null;
 if(!monthly)return <p role="status" className="text-sm text-slate-400">Månedsdata er utilgjengelige.</p>;
 const total=monthly.providers.reduce((sum,p)=>sum+p.attempts,0);
 const peak=Math.max(1,...monthly.daily.map(d=>d.attempts));
 return <section className="space-y-3 rounded-2xl border border-white/10 p-4">
 <h4 className="font-bold text-white">Månedsforbruk · {new Date(monthly.month_start).toLocaleDateString('no-NO',{month:'long',year:'numeric',timeZone:'UTC'})}</h4>
 <p className="text-2xl font-bold">{fmt(total)} <span className="text-sm font-normal text-slate-400">registrerte forsøk</span></p>
 <p className="text-xs text-slate-400">Kun forespørsler registrert i serverporten. Måned og dager følger UTC. Historikken starter ved innføring av forbruksloggen, ikke nødvendigvis ved månedens start.</p>
 {monthly.providers.map(p=><article key={p.provider} className="border border-white/10 rounded-xl p-3 space-y-1"><strong>{label(p.provider)}</strong><p className="text-sm">{fmt(p.attempts)} forsøk · {fmt(p.successful)} vellykkede · {fmt(p.quota_errors)} kvotefeil</p><p className="text-xs text-slate-400">Input-tokens: {fmt(p.input_tokens)} · Output-tokens: {fmt(p.output_tokens)}</p><p className="text-xs text-slate-400">Full tokenrapport: {fmt(p.token_reports)} / {fmt(p.attempts)}</p></article>)}
 <h5 className="font-bold text-sm">Dager med registrert aktivitet</h5>
 {monthly.daily.length===0?<p className="text-sm text-slate-400">Ingen registrerte forsøk i perioden.</p>:monthly.daily.map(d=><div key={d.day} className="grid grid-cols-[90px_1fr_45px] gap-2 items-center text-xs"><span>{d.day}</span><div className="bg-white/10 rounded-full h-2"><div className="bg-green-400 rounded-full h-2" style={{width:100*d.attempts/peak+'%'}}/></div><span className="text-right">{fmt(d.attempts)}</span></div>)}
 <h5 className="font-bold text-sm">Forbruk per modell og funksjon</h5>
 {monthly.models==null?<p role="status" className="text-sm text-slate-400">Modellhistorikk utilgjengelig.</p>:monthly.models.length===0?<p className="text-sm text-slate-400">Ingen registrerte modellkall i perioden.</p>:monthly.models.map((m,i)=><article key={i} className="rounded-xl border border-white/10 p-3 space-y-1"><strong className="text-sm break-words">{m.reported_model||m.requested_model||'Modell ikke registrert'}</strong><p className="text-xs text-slate-400">{label(m.provider)} · {m.request_source||'Kilde ikke registrert'}{m.reported_model&&m.reported_model!==m.requested_model?' · Forespurt: '+m.requested_model:''}</p><p className="text-sm">{fmt(m.attempts)} forsøk · {fmt(m.token_reports)} med tokenrapport</p><p className="text-xs text-slate-400">Input: {fmt(m.input_tokens)} · Output: {fmt(m.output_tokens)}</p></article>)}
 <p className="text-xs text-slate-400">Kostnad i euro er ikke beregnet: verifiserte modellpriser og valutakurs mangler. Historiske kall uten modellmetadata vises som ukjente. Kun registrerte kall gjennom Olivia-kvotekontrollen er inkludert.</p>
 </section>
}
