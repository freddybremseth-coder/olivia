import React,{useEffect,useMemo,useState} from 'react';
import {AlertTriangle,Copy,Download,FileText,Loader2,PackageCheck,Printer,QrCode,RefreshCcw} from 'lucide-react';
import {fetchUnifiedInventory,type UnifiedInventoryProduct,type UnifiedProductLot} from '../services/commerceInventory';
type LabelLanguage='es'|'en'|'no';
type Row=UnifiedProductLot&{product?:UnifiedInventoryProduct};
const input='mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-3 text-white';
const fields=[
 ['denomination','Juridisk produktbetegnelse'],['net','Dokumentert nettoinnhold med enhet'],['drained','Avrent nettovekt med enhet (ved krav)'],
 ['ingredients','Ingredienser i dokumentert rekkefølge / begrunnet unntak'],['allergens','Allergenstatus og fremheving på etikett'],['quid','Ingrediensmengder (QUID) / vurdering av krav'],
 ['nutrition','Næringsdeklarasjon per 100 g/ml / dokumentert unntak'],['producer','Ansvarlig næringsmiddeloperatør'],['address','Operatørens adresse'],
 ['origin','Dokumentert opprinnelse / vurdering av krav'],['storage','Oppbevaringsvilkår'],['afterOpening','Vilkår etter åpning / vurdert ikke relevant'],
 ['instructions','Bruksanvisning / vurdert ikke relevant'],['categoryReview','Produktspesifikke merkekrav og kategori'],['packRef','Emballasje og matkontakt-dokumentasjon (referanse)'],
 ['shelfRef','Holdbarhetsvurdering (referanse)'],['reviewRef','Etikettkontroll / ansvarlig dokumentasjon (referanse)']
] as const;
type Field=typeof fields[number][0];
type Draft=Record<Field,string>&{dateType:''|'best'|'use';date:string;market:string;drainedStatus:''|'required'|'not_applicable';drainedReason:string};
const blank=():Draft=>({...Object.fromEntries(fields.map(([key])=>[key,''])) as Record<Field,string>,dateType:'',date:'',market:'',drainedStatus:'',drainedReason:''});
const labels={
 es:{best:'Consumir preferentemente antes de',use:'Fecha de caducidad',net:'Cantidad neta',drained:'Peso neto escurrido',ingredients:'Ingredientes',allergens:'Alérgenos',nutrition:'Información nutricional',operator:'Operador',origin:'Origen',storage:'Conservación',after:'Una vez abierto',instructions:'Modo de empleo',lot:'Lote'},
 en:{best:'Best before',use:'Use by',net:'Net quantity',drained:'Drained net weight',ingredients:'Ingredients',allergens:'Allergens',nutrition:'Nutrition declaration',operator:'Operator',origin:'Origin',storage:'Storage',after:'After opening',instructions:'Instructions',lot:'Lot'},
 no:{best:'Best før',use:'Siste forbruksdag',net:'Nettoinnhold',drained:'Avrent nettovekt',ingredients:'Ingredienser',allergens:'Allergener',nutrition:'Næringsdeklarasjon',operator:'Ansvarlig virksomhet',origin:'Opprinnelse',storage:'Oppbevaring',after:'Etter åpning',instructions:'Bruksanvisning',lot:'Lot'}
};
function slugFor(lot:UnifiedProductLot){return lot.traceability_slug||lot.lot_code.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');}
function traceUrl(lot:UnifiedProductLot){return 'https://www.donaanna.com/trace/'+slugFor(lot);}
function download(filename:string,content:string){const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);}
function LabelDraft({selected,language}:{selected:Row;language:LabelLanguage}){
 const [draft,setDraft]=useState<Draft>(blank),[copied,setCopied]=useState(false),[error,setError]=useState('');
 const product=selected.product;
 const table=product?.category?.toLowerCase().trim()==='table olives';
 const oil=product?.category?.toLowerCase().trim()==='evoo';
 const l=labels[language];
 const field=<K extends keyof Draft,>(key:K,value:Draft[K])=>{setDraft(p=>({...p,[key]:value}));setCopied(false);};
 const requiredFields=fields.filter(([k])=>k!=='drained'||(table&&draft.drainedStatus==='required'));
 const missing:string[]=requiredFields.filter(([k])=>!draft[k].trim()).map(([,label])=>label);
 if(!product||(!table&&!oil))missing.push('Bekreft produktkategori');
 if(!draft.market.trim())missing.push('Salgsmarked og språkkrav');
 if(!draft.dateType||!draft.date)missing.push('Dokumentert datotype og dato');
 if(table&&!draft.drainedStatus)missing.push('Vurder krav om avrent nettovekt');
 if(table&&draft.drainedStatus==='not_applicable'&&!draft.drainedReason.trim())missing.push('Begrunn unntak fra avrent vekt');
 if(selected.packed_at&&draft.date&&draft.date<selected.packed_at.slice(0,10))missing.push('Dato må ikke være før pakkedato');
 if(draft.dateType==='best'&&selected.best_before&&draft.date&&draft.date!==selected.best_before.slice(0,10))missing.push('Dato avviker fra registrert best før på pakkelot');
 if(draft.dateType==='use'&&selected.best_before)missing.push('Avklar datotype mot pakkelot: lot har registrert best før, ikke siste forbruksdag');
 if(/spania|spain|españa|espana|españa/i.test(draft.market)&&language!=='es')missing.push('Spansk etikettversjon kreves for det spanske markedet');
 const value=(k:Field)=>draft[k].trim()||'[IKKE BEKREFTET]';
 const text=['UTKAST – IKKE TRYKK / NOT FOR PRINT','Doña Anna',value('denomination'),l.net+': '+value('net'),...(table&&draft.drainedStatus!=='not_applicable'?[l.drained+': '+value('drained')]:[]),l.lot+': '+selected.lot_code,
 (draft.dateType==='best'?l.best:draft.dateType==='use'?l.use:'DATOTYPE UBEKREFTET')+': '+(draft.date||'[IKKE BEKREFTET]'),l.ingredients+': '+value('ingredients'),l.allergens+': '+value('allergens'),l.nutrition+': '+value('nutrition'),l.operator+': '+value('producer'),value('address'),l.origin+': '+value('origin'),l.storage+': '+value('storage'),l.after+': '+value('afterOpening'),l.instructions+': '+value('instructions'),'QR-kandidat (publisering må kontrolleres): '+traceUrl(selected),
 '--- INTERNE KONTROLLNOTATER – IKKE ETIKETTTEKST ---','Marked: '+(draft.market||'[IKKE BEKREFTET]'),'QUID: '+value('quid'),'Produktkrav: '+value('categoryReview'),'Avrent vekt: '+(draft.drainedStatus||'Uavklart')+' '+draft.drainedReason,'Emballasje: '+value('packRef'),'Holdbarhet: '+value('shelfRef'),'Etikettkontroll: '+value('reviewRef'), 'Åpne felt: '+(missing.join('; ')||'Ingen tomme kontrollfelt – innhold fortsatt ikke verifisert')].join('\n');
 const copy=async()=>{setError('');try{await navigator.clipboard.writeText(text);setCopied(true);}catch{setError('Kopiering feilet. Last ned utkastet i stedet.');}};
 return <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
 <section className="xl:col-span-6 rounded-[2rem] border border-white/10 p-4 sm:p-6 space-y-3">
 <p className="text-sm text-slate-400">Produktmaster: {product?.name||'Ukjent produkt'} · {product?.size||'Ukjent format'}. Dette er referanse, ikke bekreftet nettoinnhold. Registrert best før på lot: {selected.best_before||'Ikke registrert'}.</p>
 <label className="block text-xs text-slate-400">Salgsmarked og språkkrav<input className={input} value={draft.market} onChange={e=>field('market',e.target.value)} placeholder="Spania / eksportmarked"/></label>
 <div className="grid sm:grid-cols-2 gap-3"><label className="text-xs text-slate-400">Datotype<select className={input} value={draft.dateType} onChange={e=>field('dateType',e.target.value as Draft['dateType'])}><option value="">Ikke avklart</option><option value="best">Best før</option><option value="use">Siste forbruksdag</option></select></label><label className="text-xs text-slate-400">Dokumentert dato<input type="date" className={input} value={draft.date} onChange={e=>field('date',e.target.value)}/></label></div>
 {table&&<div className="space-y-2"><label className="block text-xs text-slate-400">Avrent nettovekt<select className={input} value={draft.drainedStatus} onChange={e=>field('drainedStatus',e.target.value as Draft['drainedStatus'])}><option value="">Ikke avklart</option><option value="required">Kreves (fast produkt i relevant væskemedium)</option><option value="not_applicable">Ikke relevant – dokumentert vurdering</option></select></label>{draft.drainedStatus==='not_applicable'&&<input className={input} value={draft.drainedReason} onChange={e=>field('drainedReason',e.target.value)} placeholder="Begrunnelse / referanse"/>}</div>}
 {requiredFields.map(([key,label])=><label key={key} className="block text-xs text-slate-400">{label}<textarea className={input+' min-h-[54px]'} maxLength={2000} value={draft[key]} onChange={e=>field(key,e.target.value)} placeholder="Fra dokumentasjon; ingen automatisk utfylling"/></label>)}
 </section>
 <section className="xl:col-span-6 space-y-4">
 <div className="rounded-2xl border border-white/10 p-5"><p className="font-bold text-white">{product?.name||selected.product_id}</p><p className="text-xs text-slate-400 mt-1"><PackageCheck className="inline mr-1" size={14}/>{selected.lot_code} · {language.toUpperCase()}</p><p className="text-xs text-slate-400 break-all mt-2"><QrCode className="inline mr-1" size={14}/>{traceUrl(selected)}</p></div>
 <div className="rounded-2xl border border-amber-500/30 p-4"><p className="font-bold text-amber-200">{missing.length} åpne kontrollpunkter</p>{missing.length?<ul className="text-xs text-slate-300 list-disc pl-5 mt-2 space-y-1">{missing.map(x=><li key={x}>{x}</li>)}</ul>:<p className="text-xs text-slate-300">Alle felt har tekst. Dette er ikke dokumentverifikasjon, etikettgodkjenning eller salgstillatelse.</p>}</div>
 <div className="rounded-2xl border border-white/10 p-4"><p className="font-bold text-amber-200">UTKAST – IKKE TRYKK</p><pre className="whitespace-pre-wrap break-words font-sans text-sm text-slate-300 mt-3">{text}</pre></div>
 {error&&<p role="alert" className="text-red-300 text-xs">{error}</p>}
 <div className="flex flex-wrap gap-2"><button onClick={copy} className="rounded-xl bg-white/10 px-4 py-3 text-white flex gap-2"><Copy size={17}/>{copied?'Kopiert utkast':'Kopier utkast'}</button><button onClick={()=>download(slugFor(selected)+'-'+language+'-UTKAST-label-data.txt',text)} className="rounded-xl bg-white/10 px-4 py-3 text-white flex gap-2"><Download size={17}/>Last ned utkast</button><button onClick={()=>window.print()} className="rounded-xl bg-white/10 px-4 py-3 text-white flex gap-2"><Printer size={17}/>Skriv ut prøve</button></div>
 <p className="text-xs text-slate-400">Arbeidsutkastet lagres ikke i databasen. Last ned før bytte av lot eller språk. Merkevarens godkjente grafiske etikett beholdes; dette er ikke ferdig etikettgrafikk.</p>
 </section></div>;
}
export default function ProfessionalLabelTemplateView(){
 const [rows,setRows]=useState<Row[]>([]),[selectedId,setSelectedId]=useState(''),[language,setLanguage]=useState<LabelLanguage>('es'),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const load=async()=>{setLoading(true);setError('');try{const inv=await fetchUnifiedInventory();const mapped=inv.lots.map(lot=>({...lot,product:inv.products.find(p=>p.id===lot.product_id)}));setRows(mapped);setSelectedId(id=>mapped.some(r=>r.id===id)?id:mapped[0]?.id||'');}catch(e:any){setError(e?.message||'Kunne ikke hente pakkelot.');}finally{setLoading(false);}};
 useEffect(()=>{load();},[]);
 const selected=useMemo(()=>rows.find(r=>r.id===selectedId),[rows,selectedId]);
 return <div className="space-y-5 pb-24">
 <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-black text-white flex gap-2"><FileText className="text-green-400"/> Profesjonell etikett · dokumentasjonsutkast</h2><p className="text-sm text-slate-400">ES / EN / NO · ekte pakkelot · ingen oppdiktede ingredienser eller holdbarhet</p></div><div className="flex flex-wrap gap-2"><select className={input} value={selectedId} onChange={e=>setSelectedId(e.target.value)}><option value="">Velg pakkelot</option>{rows.map(r=><option key={r.id} value={r.id}>{r.product?.name||r.product_id} · {r.lot_code}</option>)}</select><select className={input} value={language} onChange={e=>setLanguage(e.target.value as LabelLanguage)}><option value="es">ES</option><option value="en">EN</option><option value="no">NO</option></select><button onClick={load} disabled={loading} className="p-3 text-green-400">{loading?<Loader2 className="animate-spin"/>:<RefreshCcw/>}</button></div></header>
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <div className="rounded-2xl border border-amber-500/25 p-4 flex gap-2"><AlertTriangle className="text-amber-300 shrink-0"/><div><p className="font-bold text-white">Ingen automatisk godkjenning</p><p className="text-xs text-slate-400">Bruk faktiske produktdata og faglig kontroll av etikett, språk, emballasje og holdbarhet. QR erstatter ikke obligatorisk merking. Ingen automatiske oversettelser av ingredienser, økologisk påstand eller EVOO-klassifisering.</p><p className="text-xs text-blue-300 mt-2"><a href="https://eur-lex.europa.eu/eli/reg/2011/1169" target="_blank" rel="noreferrer">EU 1169/2011</a> · <a href="https://www.boe.es/buscar/act.php?id=BOE-A-2016-11953" target="_blank" rel="noreferrer">Spansk bordolivenstandard</a> · <a href="https://eur-lex.europa.eu/eli/reg/2004/1935" target="_blank" rel="noreferrer">Matkontakt</a></p></div></div>
 {selected?<LabelDraft key={selected.id+'-'+language} selected={selected} language={language}/>:<p className="text-slate-400">Ingen valgt pakkelot. Opprett ekte pakkelot først.</p>}
 </div>;
}
