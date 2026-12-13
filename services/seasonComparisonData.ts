import {fetchRegen} from './regenerativeObservations';
import {fetchSoil} from './soilLabObservations';
import {fetchHarvestEvidence} from './harvestEvidenceData';
import {compareRegen,compareSoil,compareHarvest} from './seasonComparison';
import {madridDay} from './soilLabMetrics';
import {harvestSeasonForDate} from './harvestSeason';
async function safe<T>(work:()=>Promise<T>):Promise<T|null>{try{return await work()}catch{return null}}
export async function fetchSeasonComparison(parcel:string,yearA:number,yearB:number,seasonA:string,seasonB:string){
 const now=new Date(),today=madridDay(now),current=Number(today.slice(0,4)),currentSeason=harvestSeasonForDate(today);
 const validSeason=(s:string)=>/^\d{4}\/\d{2}$/.test(s)&&Number(s.slice(0,4))>=2000&&s===s.slice(0,4)+'/'+String(Number(s.slice(0,4))+1).slice(-2)&&s<=currentSeason;
 if(!parcel||!Number.isInteger(yearA)||!Number.isInteger(yearB)||yearA<2000||yearB>current||yearA>=yearB||!validSeason(seasonA)||!validSeason(seasonB)||seasonA>=seasonB)throw Error('Velg to forskjellige perioder i kronologisk rekkefølge.');
 const [ra,rb,sa,sb,h]=await Promise.all([safe(()=>fetchRegen(parcel,yearA)),safe(()=>fetchRegen(parcel,yearB)),safe(()=>fetchSoil(parcel,yearA)),safe(()=>fetchSoil(parcel,yearB)),safe(fetchHarvestEvidence)]);
 return {parcel,yearA,yearB,seasonA,seasonB,checkedAt:now.toISOString(),current,currentSeason,
 regen:compareRegen(ra,rb,parcel,yearA,yearB,now),soil:compareSoil(sa,sb,parcel,yearA,yearB,now),
 harvest:h?compareHarvest(h.harvests,h.batches,parcel,seasonA,seasonB,now,h.complete):null};
}
