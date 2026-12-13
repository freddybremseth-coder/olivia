import type {FarmObservation} from '../types/farmIoT';

export const PLANT_MONITORING_DAYS=7; // operational reminder, not a biological threshold
const DAY=86400000;
export type PlantParcel={id:string;name:string};
export type PlantEvidence={id:string;observedAt:string;label:string;count:number|null};
export type PlantAttentionRow={parcelId:string;parcelName:string;latestAt:string|null;recentCount:number;positives:PlantEvidence[];state:'follow_up'|'recent'|'older'|'not_found'};
const labels:Record<string,string>={
 'Plantehelse · Olivenflue – fellefangst':'Fellefangst (mistenkte olivenfluer)',
 'Plantehelse · Olivenflue – fruktprøve':'Frukt med mistenkte symptomer',
 'Plantehelse · Repilo – bladprøve':'Blader med mistenkte symptomer'
};
// Only read the exact journal-generated header, never interpret free-text notes as a diagnosis.
function evidence(o:FarmObservation):PlantEvidence|null{
 const label=labels[o.title];if(!label)return null;
 const lines=(o.notes||'').split('\n');
 const trap=o.title.endsWith('fellefangst');
 if(o.category!==(o.title.endsWith('bladprøve')?'disease':'pest'))return null;
 const match=lines[1]?.match(trap?/^Fellefangst: (\d+)$/ : /^Med observerte symptomer: (\d+)$/);
 const count=match?Number(match[1]):NaN;
 const sample=trap?null:lines[0]?.match(/^Undersøkt: (\d+)$/);
 const valid=Number.isSafeInteger(count)&&count>=0&&(trap?lines[0]?.startsWith('Felle: ')&&/^Overvåkingsdøgn: \d+(?:\.\d+)?$/.test(lines[2]||''):!!sample&&Number.isSafeInteger(Number(sample[1]))&&Number(sample[1])>0&&count<=Number(sample[1]));
 return {id:o.id,observedAt:o.observed_at,label,count:valid?count:null};
}
export function buildPlantAttention(parcels:PlantParcel[],observations:FarmObservation[],now:Date):PlantAttentionRow[]{
 const stamp=now.getTime();if(!Number.isFinite(stamp))return [];
 return parcels.map(p=>{
  const rows=observations.filter(o=>o.parcel_id===p.id&&Object.prototype.hasOwnProperty.call(labels,o.title)&&Number.isFinite(Date.parse(o.observed_at))&&Date.parse(o.observed_at)<=stamp).sort((a,b)=>Date.parse(b.observed_at)-Date.parse(a.observed_at)||a.id.localeCompare(b.id));
  const recent=rows.filter(o=>stamp-Date.parse(o.observed_at)<=PLANT_MONITORING_DAYS*DAY);
  const positives=recent.map(evidence).filter((o):o is PlantEvidence=>o!==null&&o.count!==null&&o.count>0);
  return {parcelId:p.id,parcelName:p.name,latestAt:rows[0]?.observed_at??null,recentCount:recent.length,positives,state:positives.length?'follow_up':recent.length?'recent':rows.length?'older':'not_found'};
 });
}
export type PlantPriority={id:string;title:string;description:string;source:'Felt';priority:'Høy'|'Middels';score:number;targetTab:string;actionLabel:string};
export function buildPlantPriorities(rows:PlantAttentionRow[]):PlantPriority[]{
 const result:PlantPriority[]=[];
 const follow=rows.filter(r=>r.state==='follow_up');
 const missing=rows.filter(r=>r.state==='older'||r.state==='not_found');
 if(follow.length)result.push({id:'plant-health-followup',title:'Kontroller plantehelsefunn',description:follow.length+' parsell(er) har registrert fangst eller mistenkte symptomer siste 7 døgn. Kontroller funnene på nytt i felt; dette er ikke en diagnose eller behandlingsordre.',source:'Felt',priority:'Høy',score:83,targetTab:'farm_journal:plant_health',actionLabel:'Åpne plantehelse'});
 if(missing.length)result.push({id:'plant-health-monitoring',title:'Oppdater plantehelsegrunnlaget',description:missing.length+' parsell(er) mangler fersk registrering i de siste 100 plantehelseobservasjonene. Vurder inspeksjon ut fra fruktstadium og sesong. Syv døgn er en arbeidsregel, ikke en skadegrense.',source:'Felt',priority:'Middels',score:57,targetTab:'farm_journal:plant_health',actionLabel:'Registrer feltkontroll'});
 return result;
}
