import React from 'react';
type Totals={attempts:number;completed:number;successful:number;quota_errors:number;token_reports:number;input_tokens:number|null;output_tokens:number|null};
type Provider=Totals&{provider:'openai'|'claude'|'gemini';enabled:boolean;blocked_until:string|null;last_http_status:number|null};
export type AiUsageSnapshot={as_of:string;day_start:string;reset_at:string;enabled:boolean;daily_limit:number;remaining:number;totals:Totals;providers:Provider[]};
const fmt=(n:number|null)=>n===null?'Ikke rapportert':n.toLocaleString('no-NO');
const time=(s:string)=>new Date(s).toLocaleString('no-NO',{timeZone:'Europe/Madrid'});
export default function AiUsagePanel({usage,loading}:{usage:AiUsageSnapshot|null|undefined;loading:boolean}){
 if(loading)return <p role="status" className="text-sm text-slate-400">Henter faktisk AI-forbruk…</p>;
 if(!usage)return <p role="alert" className="text-sm text-amber-300">Forbruksdata utilgjengelige. Ingen kvote kan bekreftes nå.</p>;
 const t=usage.totals;
 return <section className="space-y-4 rounded-2xl border border-white/10 p-4" aria-label="Sentral AI-kvotekontroll">
 <div><h4 className="font-bold text-white">Sentral AI-kvotekontroll</h4><p className="text-sm text-slate-400">{usage.enabled?'Serverport aktiv':'Serverport deaktivert'} · Hentet {time(usage.as_of)}</p></div>
 <div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-black/20 p-3"><p className="text-xs text-slate-400">Forsøk i dag (UTC)</p><p className="text-xl font-bold">{fmt(t.attempts)} / {fmt(usage.daily_limit)}</p></div><div className="rounded-xl bg-black/20 p-3"><p className="text-xs text-slate-400">Gjenstående forespørsler</p><p className="text-xl font-bold">{fmt(usage.remaining)}</p></div></div>
 <progress className="w-full accent-green-500" aria-label="Brukt dagskvote" max={Math.max(1,usage.daily_limit)} value={Math.min(t.attempts,Math.max(1,usage.daily_limit))}/>
 <p className="text-xs text-slate-400">Neste nullstilling: {time(usage.reset_at)} (spansk tid).</p>
 <div className="grid grid-cols-2 gap-3 text-sm"><p>Vellykkede: <strong>{fmt(t.successful)}</strong></p><p>Ikke avsluttet: <strong>{fmt(t.attempts-t.completed)}</strong></p><p>Avsluttet uten suksess: <strong>{fmt(t.completed-t.successful)}</strong></p><p>Kvotefeil: <strong>{fmt(t.quota_errors)}</strong></p><p>Input-tokens: <strong>{fmt(t.input_tokens)}</strong></p><p>Output-tokens: <strong>{fmt(t.output_tokens)}</strong></p></div>
 <p className="text-xs text-slate-400">Full tokenrapport for {fmt(t.token_reports)} av {fmt(t.attempts)} forsøk. Tallene er rapporterte summer, ikke fakturert beløp.</p>
 {usage.providers.map(p=>{const blocked=!!p.blocked_until&&Date.parse(p.blocked_until)>Date.parse(usage.as_of);return <article key={p.provider} className="rounded-xl border border-white/10 p-3 space-y-1"><div className="flex flex-wrap justify-between gap-2"><strong>{p.provider==='openai'?'OpenAI':p.provider==='claude'?'Claude':'Gemini'}</strong><span className="text-sm text-slate-300">{!usage.enabled||!p.enabled?'Deaktivert':blocked?'Midlertidig sperret':p.last_http_status===null?'Ikke testet':'Tillatt'}</span></div>{blocked&&<p className="text-xs text-amber-300">Sperret til {time(p.blocked_until!)}</p>}<p className="text-xs text-slate-400">{fmt(p.attempts)} forsøk · {fmt(p.successful)} vellykkede · {fmt(p.quota_errors)} kvotefeil · Siste HTTP-status: {p.last_http_status??'Ingen'}</p><p className="text-xs text-slate-400">Rapportert input: {fmt(p.input_tokens)} · output: {fmt(p.output_tokens)}</p></article>})}
 <p className="text-xs text-slate-400">Dagsgrensen er en forespørselsgrense for denne serverporten, ikke et eurobudsjett. Inkluderer registrerte Vercel- og Olivia Supabase-kall, ikke andre selvstendige jobber. Status er ikke en aktiv test av leverandørenes kreditt.</p>
 </section>
}
