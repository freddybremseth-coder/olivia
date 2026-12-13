import React,{useState} from 'react';
import {projectMetrics,metricMethods,survivalPct} from '../services/investmentProjectMetrics';
import {metricHistoryGroups,compareMetricPoints,type MetricHistory,type MetricGroup} from '../services/investmentMetricDashboard';
import ProjectLearningPanel from './ProjectLearningPanel';
import {guardInvestmentNavigation} from '../services/investmentDraftGuard';
import {madridDay} from '../services/soilLabMetrics';
const field='w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm text-white';
const fmt=(n:number)=>n.toLocaleString('nb-NO',{maximumFractionDigits:3});
function Compare({group}:{group:MetricGroup}){
 const [a,setA]=useState(''),[b,setB]=useState(''),[confirmed,setConfirmed]=useState(false);
 const result=compareMetricPoints(group,a,b,confirmed);
 const def=projectMetrics[group.metric],unit=group.metric==='tree_survival'?'%':def.unit;
 const label=(r:MetricGroup['rows'][number])=>r.period_start+(r.period_end!==r.period_start?' – '+r.period_end:'')+' · '+fmt(survivalPct(r)??r.value)+' '+unit;
 return <div className="space-y-3">
 <p className="text-xs text-slate-400 whitespace-pre-wrap break-words">Måleomfang: {group.scope} · {metricMethods[group.method]}{group.denominator!==null?' · Opprinnelig gruppe: '+group.denominator:''}</p>
 <div className="max-h-60 overflow-auto space-y-1">{group.rows.map(r=><p key={r.id} className="text-xs text-slate-300">{label(r)}</p>)}</div>
 {group.ambiguous?<p className="text-xs text-amber-300">Samme dato eller overlappende perioder i denne serien. Kan være korrigeringer eller dobbeltregistreringer. Ingen automatisk differanse.</p>:group.rows.length<2?<p className="text-xs text-slate-400">Minst to målinger kreves for sammenligning.</p>:<>
 <div className="grid gap-2 sm:grid-cols-2">{[{name:'Tidligere måling',value:a,change:setA},{name:'Senere måling',value:b,change:setB}].map(s=><label key={s.name} className="block text-xs text-slate-400">{s.name}<select className={field} value={s.value} onChange={e=>{if(!guardInvestmentNavigation())return;s.change(e.target.value);setConfirmed(false)}}><option value="">Velg måling</option>{group.rows.map(r=><option key={r.id} value={r.id}>{label(r)}</option>)}</select></label>)}</div>
 <label className="flex items-start gap-2 text-xs text-slate-300"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Jeg har kontrollert samme tregruppe, metode og måleomfang, at periodene er sammenlignbare og at ingen av målingene er erstattet av en senere korrigering.</label>
 {result?<div className="space-y-2"><p className="text-sm font-bold text-white">Endring: {result.delta>0?'+':''}{fmt(result.delta)} {result.unit}</p>{[{name:'Tidligere',v:result.before},{name:'Senere',v:result.after}].map(x=><div key={x.name} className="space-y-1"><p className="text-xs text-slate-300">{x.name}: {fmt(x.v)} {result.valueUnit}</p><div className="h-2 rounded bg-white/10" role="presentation"><div className="h-2 rounded bg-emerald-500/70" style={{width:100*x.v/Math.max(result.before,result.after,1)+'%'}}/></div></div>)}<p className="text-xs text-slate-400">{result.estimated?'Estimert sammenligning. ':''}{def.point?'To kontrolltidspunkt.':result.days+' dager i hver periode.'} Differanse, ikke bevis på årsak eller langsiktig trend.</p></div>:a&&b&&<p className="text-xs text-amber-300">Velg to kronologiske, ikke-overlappende perioder av lik lengde og bekreft grunnlaget.</p>}</>}
 <ProjectLearningPanel key={JSON.stringify([a,b])} group={group} a={a} b={b} confirmed={!!result}/>
 </div>
}
export default function InvestmentMetricDashboard({history,planId,scenarioId,parcelId}:{history:MetricHistory;planId:string;scenarioId:string;parcelId:string}){
 const [open,setOpen]=useState(false),[selected,setSelected]=useState('');
 const groups=metricHistoryGroups(history,planId,scenarioId,parcelId,madridDay());
 const group=groups?.find(g=>g.key===selected);
 return <section className="rounded-lg border border-white/10 p-3 space-y-3"><button type="button" className="w-full font-bold text-left text-white" aria-expanded={open} onClick={()=>{if(!open||guardInvestmentNavigation())setOpen(x=>!x)}}>Resultatoversikt – sammenlign målinger {open?'−':'+'}</button>
 {open&&<><p className="text-xs text-slate-400">Målinger holdes adskilt etter prosjekt, parsell, type, måleomfang, metode og opprinnelig antall trær. Ikke en helsescore eller økonomisk prognose.</p>
 {!groups?<p role="alert" className="text-xs text-amber-300">Historikken er ufullstendig eller inneholder ugyldige data. Ingen sammenligning beregnet.</p>:<>
 <div className="grid gap-2 sm:grid-cols-2">{Object.entries(projectMetrics).map(([k,v])=>{const matching=groups.filter(g=>g.metric===k);return <div key={k} className="rounded border border-white/10 p-2"><p className="text-xs text-slate-300">{v.label}</p><p className="text-xs text-slate-400">{matching.length?matching.reduce((n,g)=>n+g.rows.length,0)+' registreringer · '+matching.length+' serier':'Ingen målinger – ukjent'}</p></div>})}</div>
 {!!groups.length&&<label className="block text-xs text-slate-400">Måleserie<select className={field} value={selected} onChange={e=>{if(guardInvestmentNavigation())setSelected(e.target.value)}}><option value="">Velg sammenlignbar serie</option>{groups.map(g=><option key={g.key} value={g.key}>{projectMetrics[g.metric].label} · {metricMethods[g.method]} · {g.scope}{g.denominator!==null?' · '+g.denominator+' trær':''}</option>)}</select></label>}
 {group&&<Compare key={JSON.stringify([group.key,group.rows.map(r=>r.id)])} group={group}/>}
 </>}
 <p className="text-xs text-slate-500">Ingen summering, automatisk valg av korrigert måling eller overføring til AI. Lik tekst for måleomfang er ikke bevis på lik målemetode; brukerbekreftelse kreves.</p></>}
 </section>
}
