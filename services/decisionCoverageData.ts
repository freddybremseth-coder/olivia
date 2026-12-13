import {fetchPlantHealthSeries,fetchPlantWaterContext} from './plantHealthObservations';
import {plantMeasurement} from './plantHealthSeries';
import {buildWaterContext} from './plantWaterContext';
import {fetchRegen} from './regenerativeObservations';
import {validRegen} from './regenerativeMetrics';
import {fetchBio} from './biodiversityObservations';
import {validBio} from './biodiversityMetrics';
import {fetchSoil} from './soilLabObservations';
import {validSoil,madridDay} from './soilLabMetrics';
import {fetchHarvestEvidence} from './harvestEvidenceData';
import {harvestEvidence} from './harvestEvidence';
import {qualityIntelligence} from './qualityIntelligence';
import {fetchProductionCostData} from './productionCosts';
import {reconcileProductionCosts} from './costReconciliation';
import {evidenceCard,evidenceCounts,type EvidenceSource} from './decisionCoverage';
async function safe<T>(work:()=>Promise<T>):Promise<T|null>{try{return await work()}catch{return null}}
export async function fetchDecisionCoverage(parcelId:string,year:number,season:string){
 if(!parcelId||!Number.isInteger(year)||year<2000||year>2100||!/^\d{4}\/\d{2}$/.test(season))throw Error('Ugyldig valg.');
 const now=new Date();
 const [plant,water,regen,bio,soil,harvest,cost]=await Promise.all([
 safe(()=>fetchPlantHealthSeries(parcelId,year)),safe(()=>fetchPlantWaterContext(parcelId,year)),safe(()=>fetchRegen(parcelId,year)),safe(()=>fetchBio(parcelId,year)),safe(()=>fetchSoil(parcelId,year)),safe(fetchHarvestEvidence),safe(fetchProductionCostData)
 ]);
 const w=water?buildWaterContext({rain:water.rain?.rows??[],soil:water.soil?.rows??[],irrigation:water.irrigation?.rows??[]},parcelId,year,now):null;
 const h=harvest?harvestEvidence(harvest.harvests,harvest.batches,season,now,harvest.complete):null;
 const q=harvest?qualityIntelligence(harvest.harvests,harvest.batches,season,now,harvest.complete):null;
 const c=cost?reconcileProductionCosts(cost.expenses,cost.batches,cost.batchAllocations,cost.lots,cost.lotCosts,season):null;
 const hg=h?.groups.filter(g=>g.parcelId===parcelId)??[];
 const cg=c?.groups.filter(g=>g.parcelId===parcelId)??[];
 const linked=h?.linked.filter(x=>x.harvest.parcel_id===parcelId)??[];
 const qualified=q?.groups.flatMap(g=>g.points).filter(x=>x.harvest.parcel_id===parcelId)??[];
 const count=(n:number,total:number,truncated=false,detail?:string):EvidenceSource=>({count:n,total,truncated,detail});
 const cards=[
 evidenceCard('plant','Plantehelse','farm_journal:plant_health',plant?evidenceCounts(plant.rows,plant.total,plant.truncated,o=>o.parcel_id===parcelId&&!!plantMeasurement(o,now)):null,'Registrer feltprøver eller fellefangst når relevant.'),
 evidenceCard('rain','Nedbør','farm_journal:rain',w&&water?.rain?count(w.rainDays.reduce((s,d)=>s+d.records.length,0),water.rain.total,water.rain.truncated):null,'Registrer lokal regnmåling; ikke anta null nedbør.'),
 evidenceCard('moisture','Jordfuktighet','irrigation',w&&water?.soil?count(w.soilSeries.reduce((s,g)=>s+g.rows.length,0),water.soil.total,water.soil.truncated):null,'Registrer jordfuktighet med kjent dybde og målegrunnlag.'),
 evidenceCard('irrigation','Målt vanning','irrigation_log',w&&water?.irrigation?count(w.metered.length,water.irrigation.total,water.irrigation.truncated,w.estimated.length+' avsluttede hendelser med estimert mengde'):null,'Dokumenter faktisk vanning hvis den utføres. Fravær av logg er ikke bekreftet null.'),
 evidenceCard('regen','Vegetasjonsdekke og erosjon','farm_journal:regenerative',regen?evidenceCounts(regen.rows,regen.total,regen.truncated,o=>o.parcel_id===parcelId&&validRegen(o,now)):null,'Registrer fast kontrollsted og undersøk når relevant.'),
 evidenceCard('bio','Biologisk mangfold','farm_journal:regenerative',bio?evidenceCounts(bio.rows,bio.total,bio.truncated,o=>o.parcel_id===parcelId&&validBio(o,now)):null,'Dokumenter en gjentakbar observasjon med måleinnsats.'),
 evidenceCard('lab','Jordprøver','farm_journal:regenerative',soil?evidenceCounts(soil.rows,soil.total,soil.truncated,o=>o.parcel_id===parcelId&&validSoil(o,madridDay(now))):null,'Registrer tilgjengelig laboratorierapport med metode og dybde.'),
 evidenceCard('harvest','Mottatt nettovekt','production',h&&harvest?count(hg.reduce((s,g)=>s+g.weighedCount,0),hg.reduce((s,g)=>s+g.weighedCount+g.legacyCount+g.pendingCount+g.unknown,0),!harvest.complete,hg.reduce((s,g)=>s+g.legacyCount,0)+' eldre vektregistreringer'):null,'Dokumenter mottatt og veid råvare ved høsting.'),
 evidenceCard('yield','Sporbart oljeutbytte','production',h&&harvest?count(linked.filter(x=>x.litersPer100Kg!==null).length,linked.filter(x=>x.batch.yield_type==='Oil').length,!harvest.complete):null,'Koble faktisk oljebatch til høstingen og registrer literutbytte når kjent.'),
 evidenceCard('quality','Fenolanalyse med rapportgrunnlag','production',q&&harvest?count(qualified.length,q.rows.filter(x=>x.harvest.parcel_id===parcelId).length,!harvest.complete):null,'Registrer laboratoriets prøvereferanse og metode dersom analyse er utført.'),
 evidenceCard('cost','Bilagsfordelt produksjonskost','economy',c?count(cg.reduce((s,g)=>s+g.covered,0),cg.reduce((s,g)=>s+g.batchCount,0),false,c.issues.length+' fordelingsavvik på gårdsnivå (alle sesonger)'):null,'Fordel dokumenterte bilag til batch og registrer utbytte; ingen antatt full selvkost.')
 ];
 return {cards,checkedAt:now.toISOString(),parcelId,year,season};
}
