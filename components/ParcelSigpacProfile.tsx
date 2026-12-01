import React from 'react';
import type { Parcel } from '../types';
import { summarizeProfiles } from '../services/sigpacProfile';
const fmt=(n:number|null,unit='')=>n===null?'Ikke dokumentert':n.toLocaleString('nb-NO',{maximumFractionDigits:2})+unit;
export function ParcelSigpacProfile({parcel}:{parcel:Parcel}){
 const r=parcel.sigpacProfile;
 if(!r)return <p className="text-xs text-slate-400 my-2">Detaljert SIGPAC-kilde ikke registrert eller ikke gyldig.</p>;
 const cadastralArea=Number(parcel.area);
 const facts:[string,string][]=[
  ['SIGPAC-parsell',fmt(r.parcelAreaM2,' m²')],['Dokumentert recinto',fmt(r.recintoAreaM2,' m²')],
  ['Uavklart areal',fmt(r.unknownAreaM2,' m²')],['Arealbruk',r.use==='OV'?'OV · Oliven':r.use==='MT'?'MT · Buskmark':r.use],
  ['Catastro / registrert areal',Number.isFinite(cadastralArea)&&cadastralArea>0?fmt(cadastralArea,' m²'):'Ikke dokumentert'],
  ['Helning',fmt(r.slopePct,' %')],['Høyde',fmt(r.altitudeM,' m')],['Vanningskoeffisient',fmt(r.irrigationPct,' %')],
  ['Nitratkart · recinto',fmt(r.nitratePct,' %')],['Plantesanitært kart · recinto',fmt(r.phytosanitaryPct,' %')],['Landskapsgrenser',fmt(r.landscapeBoundaryM,' m')]
 ];
 return <section className="my-3 rounded-xl border border-white/10 bg-black/20 p-3 space-y-2" onClick={e=>e.stopPropagation()}>
  <h3 className="font-bold text-sm text-green-300">SIGPAC · arealbruk</h3>
  <p className="text-xs text-slate-400">Kilde oppdatert {r.sourceDate}. Transkribert fra eiers utskrift. Ikke sanntidsdata.</p>
  <dl className="grid grid-cols-2 gap-2 text-xs">
   {facts.map(([label,value])=><div key={label} className="min-w-0 rounded-lg bg-white/5 p-2"><dt className="text-slate-400 break-words">{label}</dt><dd className="text-white font-semibold break-words">{value}</dd></div>)}
  </dl>
  <p className="text-xs text-amber-300">{r.use==='MT'?'Avklar juridisk skogskarakter før rydding eller nyplanting. ':''}{r.nitratePct!==null&&r.nitratePct>0?'Kontroller gjeldende nitratvilkår før gjødsling. ':''}Registrert arealbruk og vanningskoeffisient fastslår ikke regulering, vannrett eller byggeadgang.</p>
  <div className="flex flex-wrap gap-3 text-xs"><a className="underline text-green-300" href="https://sigpac.mapa.gob.es/fega/visor/" target="_blank" rel="noopener noreferrer">SIGPAC</a><a className="underline text-green-300" href="https://visor.gva.es/visor/?capas=spaicv0702_plan_zonificacion" target="_blank" rel="noopener noreferrer">GVA regulering</a><a className="underline text-green-300" href="https://dadesobertes.gva.es/dataset/patfor-terreno-forestal" target="_blank" rel="noopener noreferrer">PATFOR</a></div>
 </section>;
}
export function FarmSigpacSummary({parcels}:{parcels:readonly Parcel[]}){
 const s=summarizeProfiles(parcels);
 if(!s.documented)return null;
 return <section className="rounded-xl border border-white/10 bg-white/5 p-3 mb-3 space-y-2">
  <h3 className="text-sm font-bold text-white">Dokumentert arealbruk · SIGPAC</h3>
  <p className="text-xs text-slate-400">{s.documented} unike parseller med gyldig kildesammendrag / {s.total} registrerte parseller. Ikke oppdatert kartkontroll.</p>
  <dl className="grid grid-cols-2 gap-2 text-xs">
   {([['Parsellareal',s.parcelM2],['Oliven',s.oliveM2],['Buskmark',s.scrublandM2],['Uavklart',s.unknownM2]] as const).map(([label,v])=><div key={label}><dt className="text-slate-400">{label}</dt><dd className="font-semibold text-white">{fmt(v,' m²')}</dd></div>)}
  </dl>
  <p className="text-xs text-slate-400">Nitratkart: {fmt(s.nitrateMappedM2,' m²')} av {fmt(s.nitrateKnownM2,' m²')} med dokumentert dekning. Kontroller vilkår før gjødsling. Bruk ikke summene som juridisk sammenhengende tomteareal.</p>
 </section>;
}
