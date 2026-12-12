import React,{useState} from 'react';
import {supabase} from '../services/supabaseClient';
import type {AiUsageSnapshot} from './AiUsagePanel';
export default function AiAdminPolicyPanel({usage,refresh}:{usage:AiUsageSnapshot;refresh:()=>Promise<void>}){
 const [enabled,setEnabled]=useState(usage.enabled),[limit,setLimit]=useState(String(usage.daily_limit)),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const n=Number(limit),valid=/^\d+$/.test(limit)&&Number.isSafeInteger(n)&&n>=0&&n<=10000,changed=enabled!==usage.enabled||n!==usage.daily_limit;
 async function save(e:React.FormEvent){e.preventDefault();if(!valid||!changed||saving)return;
 if(!window.confirm('Lagre sentral AI-policy for alle brukere av Olivia-serverporten?'))return;
 setSaving(true);setError('');setNotice('');
 try{
  const {data,error:authError}=await supabase.auth.getSession();const token=data.session?.access_token;if(authError||!token)throw Error('Logg inn på nytt.');
  const res=await fetch('/api/ai/health',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({enabled,daily_limit:n,expected_enabled:usage.enabled,expected_limit:usage.daily_limit})});
  if(res.status===409){setError('Innstillingene er endret av en annen administrator. Oppdater før du prøver igjen.');return;}
  if(!res.ok)throw Error(res.status===403?'Administratorrettigheter kreves.':'Kunne ikke bekrefte lagring. Oppdater status før nytt forsøk.');
  const result=await res.json();if(result.ok!==true)throw Error('Lagring kunne ikke bekreftes.');
  setNotice('Sentral policy lagret. Oppdaterer status.');await refresh();
 }catch(e){setError(e instanceof Error?e.message:'Kunne ikke lagre policy.')}finally{setSaving(false)}
 }
 return <form onSubmit={save} className="space-y-3 rounded-2xl border border-white/10 p-4">
 <h4 className="font-bold text-white">Administrer sentral AI-policy</h4>
 <p className="text-sm text-slate-400">Gjelder alle brukere av serverporten. Ordinære gårdsregistreringer påvirkes ikke av denne bryteren. Allerede reserverte forespørsler avbrytes ikke.</p>
 <fieldset disabled={saving} className="space-y-3">
 <label className="flex items-center gap-3"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Tillat AI gjennom serverporten</label>
 <label className="block text-sm">Maksimalt antall forespørsler per UTC-døgn<input type="number" min={0} max={10000} step={1} required value={limit} onChange={e=>setLimit(e.target.value)} className="mt-1 w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2"/></label>
 <p className="text-xs text-slate-400">0 stopper nye forespørsler. Endring av grensen nullstiller ikke dagens forbruk ({usage.totals.attempts} forsøk). Dette er ikke et kostnadstak. Endringen loggføres.</p>
 <button type="submit" disabled={!valid||!changed||saving} className="w-full rounded-xl bg-green-500 text-black font-bold px-4 py-3 disabled:opacity-40">{saving?'Lagrer…':'Lagre sentral AI-policy'}</button>
 </fieldset>
 {error&&<p role="alert" className="text-sm text-amber-300">{error}</p>}{notice&&<p role="status" className="text-sm text-slate-300">{notice}</p>}
 <button type="button" disabled={saving} onClick={()=>void refresh()} className="text-sm underline text-slate-300">Oppdater fra server</button>
 </form>
}
