import {area,pointOnFeature,polygon as makePolygon} from '@turf/turf';
import {sedecService} from './sedecService';
import type {CadastralDetails} from './geminiService';

export async function lookupCadastralReference(query:string):Promise<CadastralDetails>{
 const raw=query.trim(),normalized=raw.replace(/\s/g,'').toUpperCase();
 const coords=raw.match(/^(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)$/);
 let ref:string;
 if(coords){
   const lat=Number(coords[1]),lon=Number(coords[2]);
   if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('Ugyldige koordinater.');
   ref=(await sedecService.getParcelRC(lat,lon)).rc.slice(0,14).toUpperCase();
 }else if(/^[A-Z0-9]{14}([A-Z0-9]{6})?$/.test(normalized))ref=normalized.slice(0,14);
 else throw Error('Bruk matrikkelreferanse eller koordinater. For kommune, polygon og parsell, bruk direkte søk i Gårdskart.');
 const boundary=await sedecService.getParcelPolygon(ref);
 if(!boundary)throw Error('Offisielle eiendomsgrenser er utilgjengelige.');
 const poly=makePolygon([boundary.map(([lat,lon])=>[lon,lat])]);
 const [lon,lat]=pointOnFeature(poly).geometry.coordinates;
 const record=await sedecService.getParcelRC(lat,lon);
 if(record.rc.slice(0,14).toUpperCase()!==ref)throw Error('Referansen kunne ikke verifiseres mot Catastro.');
 let areaSqm=Math.round(area(poly)),landUse='Ukjent',address=record.address||'',provinceCode='',municipalityCode='';
 if(/^[0-9]{5}[A-Z]/.test(ref)){
   provinceCode=ref.slice(0,2);municipalityCode=ref.slice(2,5);
   try{
     const data=await sedecService.getAlphanumericDataByCode(provinceCode,String(parseInt(municipalityCode,10)),String(parseInt(ref.slice(6,9),10)),String(parseInt(ref.slice(9,14),10)));
     if(data.cadastralId?.slice(0,14).toUpperCase()===ref){
       if(data.areaSqm>0)areaSqm=data.areaSqm;
       landUse=data.landUse||landUse;address=data.address||address;
     }
   }catch{/* verified WFS geometry is sufficient; land use remains unknown */}
 }
 return {cadastralId:ref,provinceCode,municipalityCode,areaSqm,treeCount:0,neighbors:[],landUse,soilQuality:'Ukjent',municipality:'Ukjent',latitude:lat,longitude:lon,description:address};
}
