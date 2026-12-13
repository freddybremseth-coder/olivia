import {aromas} from '../services/sensoryIdea';
import FlavourPanel from './FlavourPanel';
import React,{useState} from 'react';
import {FlaskConical,Save} from 'lucide-react';
import type {FlavorProfile,Recipe} from '../types';
export const isRecipeLabDraft=(r:Recipe)=>r.id.startsWith('RLAB-');
const profiles:{name:string;flavor:FlavorProfile;idea:string}[]=[
 {name:'Middelhav',flavor:'middelhav',idea:'Rosmarin, timian og sitron som ønsket aroma'},
 {name:'Sitrus',flavor:'sitrus',idea:'Frisk sitrusaroma og ren olivensmak'},
 {name:'Urter fra gården',flavor:'urterik',idea:'Urtepreget, balansert og frisk'},
 {name:'Krydret',flavor:'krydret',idea:'Varm krydderaroma og moderat styrke'},
 {name:'Mild og klassisk',flavor:'mild',idea:'Tydelig olivensmak, mild bitterhet og fast tekstur'},
 {name:'Hvitløk',flavor:'hvitlok',idea:'Hvitløksaroma som smaksmål; krever særskilt risikovurdering'}
];
const varieties=['Gordal','Genoesa','Changlot Real','Picual','Arbequina','Annen / ikke bekreftet'];
const input='w-full rounded-xl border border-white/10 bg-black/40 px-3 py-3 text-white outline-none focus:border-green-500/50';
type Draft={name:string;variety:string;profile:number;goal:string;parent:string;reference:string;result:string;next:string;rating:string};
const blank:Draft={name:'',variety:'',profile:0,goal:'',parent:'',reference:'',result:'',next:'',rating:''};
export default function TableOliveRecipeLab({recipes,onSave}:{recipes:Recipe[];onSave:(r:Recipe)=>Promise<void>}){
 const [form,setForm]=useState<Draft>(blank),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [selected,setSelected]=useState<string[]>([]),[busy,setBusy]=useState(false);
 const [idea,setIdea]=useState<{context:string;text:string;ok:boolean}|null>(null);
 const context=JSON.stringify([selected,form.profile,form.variety,form.goal]);
 const suggest=async()=>{
  setBusy(true);setIdea(null);
  try{
   const {geminiService}=await import('../services/geminiService');
   const text=await geminiService.suggestSensoryIdea(selected,form.variety,profiles[form.profile].name,form.goal);
   setIdea({context,text,ok:true});
  }catch{setIdea({context,text:'Kunne ikke hente et gyldig forslag. Sjekk AI i Innstillinger og prøv igjen.',ok:false});}
  finally{setBusy(false);}
 };
 const drafts=recipes.filter(isRecipeLabDraft);
 const field=(key:keyof Draft,value:string|number)=>setForm(p=>({...p,[key]:value}));
 const save=async()=>{
  setError('');setNotice('');
  if(!form.name.trim()||!form.variety||!form.goal.trim()){setError('Fyll ut navn, sort og smaksmål.');return;}
  if((form.rating!==''||form.result.trim())&&(!form.reference.trim()||!form.result.trim())){setError('Sensorisk vurdering krever referanse til frigitt prøve og faktiske observasjoner.');return;}
  const rating=form.rating===''?0:Number(form.rating);
  if(!Number.isInteger(rating)||rating<0||rating>5){setError('Sensorisk karakter må være 1–5 eller tom.');return;}
  const parent=drafts.find(r=>r.id===form.parent);
  const p=profiles[form.profile];
  const notes=['Produktutvikling – IKKE godkjent prosess eller produksjonsordre.',
   'Smaksmål: '+form.goal.trim(),
   'Tidligere versjon: '+(parent?.id||'Ingen'),
   'Referanse til frigitt prøve: '+(form.reference.trim()||'Ikke registrert'),
   'Sensoriske observasjoner: '+(form.result.trim()||'Ikke registrert'),
   'Sensorisk vurdering: '+(rating?rating+'/5':'Ikke vurdert'),
   'Neste hypotese: '+(form.next.trim()||'Ikke registrert')].join('\n');
  const recipe:Recipe={id:'RLAB-'+crypto.randomUUID(),name:'[UTKAST] '+form.name.trim(),description:'Produktidé – '+p.name+'. Ingen konserveringsformel eller holdbarhet.',flavorProfile:p.flavor,recommendedOliveTypes:[form.variety],ingredients:[],brineChangeDays:[],rating,notes,isAiGenerated:form.next.split('\n').some(line=>line.startsWith('AI: ')),isQualityAssured:false};
  setSaving(true);try{await onSave(recipe);setForm({...blank});setSelected([]);setIdea(null);setNotice('Utkast lagret. Det er ikke en godkjent produksjonsoppskrift.');}catch(e){setError(e instanceof Error?e.message:'Kunne ikke lagre utkast.');}finally{setSaving(false);}
 };
 return <section className="rounded-2xl border border-purple-500/25 bg-purple-500/[0.05] p-4 space-y-4">
  <header className="flex items-start gap-3"><FlaskConical className="text-purple-300 shrink-0"/><div><h3 className="font-black text-white">Doña Anna · oppskriftslaboratorium</h3><p className="text-xs text-slate-400 mt-1">Smaksidéer, versjoner og sensoriske observasjoner. Ingen automatisk konserveringsoppskrift. Smaking bare av prøver som ansvarlig har frigitt for dette formålet. Ikke smak på mistenkte eller uavklarte partier.</p></div></header>
  <FlavourPanel canStart={!busy && !selected.length && !saving && Object.keys(blank).every(key=>form[key as keyof Draft]===blank[key as keyof Draft])}
    onStart={choice=>{
      const profile=profiles.findIndex(p=>p.flavor===choice.profile);
      if(profile<0)return;
      setSelected([choice.name]);setIdea(null);
      setForm({...blank,name:'Bordoliven med '+choice.name.toLowerCase(),profile,goal:choice.goal});
      setError('');setNotice('Smaksidé fra panelet. Velg sort og vurder smaksmålet før du lagrer.');
    }}/>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="text-xs text-slate-400">Produktnavn<input className={input+' mt-1'} maxLength={100} value={form.name} onChange={e=>field('name',e.target.value)}/></label>
   <label className="text-xs text-slate-400">Sort (oppgitt, ikke verifisert)<select className={input+' mt-1'} value={form.variety} onChange={e=>field('variety',e.target.value)}><option value="">Velg sort</option>{varieties.map(v=><option key={v}>{v}</option>)}</select></label>
   <label className="text-xs text-slate-400">Smakskonsept<select className={input+' mt-1'} value={form.profile} onChange={e=>field('profile',Number(e.target.value))}>{profiles.map((p,i)=><option key={p.name} value={i}>{p.name}</option>)}</select><span className="block mt-1">{profiles[form.profile].idea}. Kun idé, ikke fremgangsmåte.</span></label>
   <label className="text-xs text-slate-400">Bygger videre på<select className={input+' mt-1'} value={form.parent} onChange={e=>field('parent',e.target.value)}><option value="">Ny idé</option>{drafts.map(r=><option key={r.id} value={r.id}>{r.name} · {r.id.slice(-8)}</option>)}</select></label>
   <label className="text-xs text-slate-400 sm:col-span-2">Ønsket smak og tekstur<textarea className={input+' mt-1'} maxLength={1000} value={form.goal} onChange={e=>field('goal',e.target.value)} placeholder="Fruktighet, bitterhet, aroma, saltinntrykk, fasthet"/></label>
   <div className="sm:col-span-2 space-y-3 rounded-xl bg-black/20 p-4">
    <strong className="text-sm text-white">AI · Ingredienser og smaksbalanse</strong>
    <p className="text-xs text-slate-300">Velg aktuelle ingredienser. Sort, smaksstil, smaksmål og valgene under sendes til valgt AI-tjeneste når du ber om forslag. Kun aroma, uten dosering eller produksjonsendringer.</p>
    <div className="flex flex-wrap gap-2">{aromas.map(a=><button type="button" key={a} aria-pressed={selected.includes(a)} disabled={busy||saving}
       className={'rounded-xl px-3 py-2 text-sm '+(selected.includes(a)?'bg-green-300 text-black':'bg-white/10 text-white')}
       onClick={()=>{setSelected(prev=>prev.includes(a)?prev.filter(x=>x!==a):[...prev,a]);setIdea(null);}}>{a}</button>)}</div>
    <button type="button" disabled={busy||saving||!form.goal.trim()||!selected.length} className="rounded-xl bg-purple-200 px-4 py-2 font-bold text-black disabled:opacity-50" onClick={suggest}>{busy?'Henter forslag …':'Foreslå smaksbalanse'}</button>
    {(!form.goal.trim()||!selected.length)&&<p className="text-xs text-slate-300">Fyll inn ønsket smak og velg minst én ingrediens.</p>}
    {idea?.context===context && <div role="status" className="text-sm text-white">{idea.text}
      {idea.ok && <button type="button" disabled={saving||form.next.length+idea.text.length+5>1000} className="block text-green-300 py-2 disabled:opacity-50" onClick={()=>{field('next',(form.next?form.next+'\n':'')+'AI: '+idea.text);setIdea(null);}}>Legg til i «Neste hypotese» →</button>}
    </div>}
   </div>
   <label className="text-xs text-slate-400">Dokument-ID / lot for frigitt smaksprøve<input className={input+' mt-1'} maxLength={150} value={form.reference} onChange={e=>field('reference',e.target.value)}/></label>
   <label className="text-xs text-slate-400">Sensorisk karakter (ikke trygghet)<select className={input+' mt-1'} value={form.rating} onChange={e=>field('rating',e.target.value)}><option value="">Ikke vurdert</option>{[1,2,3,4,5].map(x=><option key={x} value={x}>{x}/5</option>)}</select></label>
   <label className="text-xs text-slate-400">Faktiske observasjoner<textarea className={input+' mt-1'} maxLength={1000} value={form.result} onChange={e=>field('result',e.target.value)}/></label>
   <label className="text-xs text-slate-400">Neste hypotese<textarea className={input+' mt-1'} maxLength={1000} value={form.next} onChange={e=>field('next',e.target.value)}/></label>
  </div>
  <p className="text-xs text-amber-200">Endringer i salt, syre, urter, hvitløk, olje eller emballasje krever separat vurdering av validert prosess. Utkastene kan ikke velges i bordoliven-batchplanleggeren.</p>
  {error&&<p role="alert" className="text-sm text-red-300">{error}</p>}{notice&&<p role="status" className="text-sm text-green-300">{notice}</p>}
  <button type="button" disabled={saving} onClick={save} className="rounded-xl bg-purple-400 px-4 py-3 font-bold text-black disabled:opacity-50 flex items-center gap-2"><Save size={16}/>{saving?'Lagrer…':'Lagre ny utkastversjon'}</button>
  <div className="space-y-2"><h4 className="text-sm font-bold text-white">Lagrede produktidéer · {drafts.length}</h4>{drafts.map(r=><details key={r.id} className="rounded-xl border border-white/10 p-3"><summary className="cursor-pointer text-sm text-purple-200">{r.name} · {r.recommendedOliveTypes?.join(', ')} · {r.rating? r.rating+'/5':'Ikke vurdert'} · {r.id.slice(-8)}</summary><p className="mt-2 text-xs text-slate-300 whitespace-pre-wrap">{r.notes}</p><p className="text-xs text-amber-200 mt-2">Kun produktutvikling – ingen frigivelse.</p></details>)}</div>
 </section>;
}
