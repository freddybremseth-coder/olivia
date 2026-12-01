// Read-only evidence projection. Never write these source values to operational parcel fields.
type JsonObject=Record<string,unknown>;
const obj=(v:unknown):JsonObject|null=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as JsonObject:null;
const number=(v:unknown):number|null=>typeof v==="number"&&Number.isFinite(v)?v:null;
const pct=(v:unknown):number|null=>{const n=number(v);return n!==null&&n>=0&&n<=100?n:null;};
export type SigpacProfile={
 sourceDate:string; reference:string; parcelAreaM2:number; recintoAreaM2:number; unknownAreaM2:number; use:string;
 slopePct:number|null; altitudeM:number|null; irrigationPct:number|null; nitratePct:number|null; phytosanitaryPct:number|null;
 landscapeBoundaryM:number|null; sourceKind:"transcribed_screenshot";
};
export function readSigpacProfile(metadata:unknown,cadastralId:unknown):SigpacProfile|null{
 const m=obj(metadata);if(!m||typeof cadastralId!=="string"||!/^[A-Z0-9]{14}(?:[A-Z0-9]{6})?$/.test(cadastralId))return null;
 const candidates=Object.entries(m).filter(([k])=>/^sigpac_report_\d{4}_\d{2}_\d{2}$/.test(k)).sort(([a],[b])=>b.localeCompare(a));
 // Do not silently fall back to older evidence when the newest record fails validation.
 const r=obj(candidates[0]?.[1]);if(!r||r.source_kind!=="transcribed_screenshot"||typeof r.full_reference!=="string"||!/^[A-Z0-9]{20}$/.test(r.full_reference)||r.full_reference.slice(0,14)!==cadastralId.slice(0,14))return null;
 if(typeof r.source_updated_on!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(r.source_updated_on))return null;
 const d=Date.parse(r.source_updated_on+"T00:00:00Z");
 if(!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==r.source_updated_on)return null;
 const a=number(r.parcel_area_m2),b=number(r.recinto_area_m2);
 if(a===null||b===null||!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<=0||b<=0||b>a||typeof r.use!=="string"||!/^[A-Z]{2}$/.test(r.use))return null;
 const slope=number(r.slope_pct),boundary=number(r.landscape_boundary_length_m);
 return {sourceDate:r.source_updated_on,reference:r.full_reference,parcelAreaM2:a,recintoAreaM2:b,unknownAreaM2:a-b,use:r.use,slopePct:slope!==null&&slope>=0?slope:null,altitudeM:number(r.altitude_m),irrigationPct:pct(r.irrigation_coefficient_pct),nitratePct:pct(r.nitrate_overlap_pct),phytosanitaryPct:pct(r.phytosanitary_overlap_pct),landscapeBoundaryM:boundary!==null&&boundary>=0?boundary:null,sourceKind:"transcribed_screenshot"};
}
export function summarizeProfiles(parcels:readonly {id:string;sigpacProfile?:SigpacProfile}[]){
 const seen=new Set<string>(),profiles:SigpacProfile[]=[];
 for(const p of parcels){const r=p.sigpacProfile;if(!r||seen.has(r.reference.slice(0,14)))continue;seen.add(r.reference.slice(0,14));profiles.push(r);}
 return {documented:profiles.length,total:parcels.length,parcelM2:profiles.reduce((s,p)=>s+p.parcelAreaM2,0),oliveM2:profiles.filter(p=>p.use==="OV").reduce((s,p)=>s+p.recintoAreaM2,0),unknownM2:profiles.reduce((s,p)=>s+p.unknownAreaM2,0),nitrateMappedM2:profiles.reduce((s,p)=>s+(p.nitratePct===null?0:p.recintoAreaM2*p.nitratePct/100),0),nitrateKnownM2:profiles.reduce((s,p)=>s+(p.nitratePct===null?0:p.recintoAreaM2),0),scrublandM2:profiles.filter(p=>p.use==="MT").reduce((s,p)=>s+p.recintoAreaM2,0)};
}
