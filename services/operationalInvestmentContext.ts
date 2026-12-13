import type {EvidenceCard} from './decisionCoverage';
export const operationalFocus={
 water:{label:'Vann og vanning',ids:['rain','moisture','irrigation','plant','harvest']},
 planting:{label:'Nyplanting og etablering',ids:['plant','rain','moisture','irrigation','lab','harvest']},
 production:{label:'Avling og produksjon',ids:['harvest','yield','quality','cost']},
 soil:{label:'Jordhelse og regenerativ drift',ids:['regen','bio','lab','rain','plant']},
 all:{label:'Alle eksisterende måleområder',ids:['plant','rain','moisture','irrigation','regen','bio','lab','harvest','yield','quality','cost']}
} as const;
export type OperationalFocus=keyof typeof operationalFocus;
export function operationalEvidence(cards:EvidenceCard[],focus:OperationalFocus){
 return operationalFocus[focus].ids.map(id=>{
  const matches=cards.filter(c=>c.id===id);
  return matches.length===1?matches[0]:{id,label:id,target:'',source:null,state:'unavailable' as const,next:'Datakilden kunne ikke bekreftes.'};
 });
}
export function operationalPeriod(start:number,year:number,season:string,currentYear:number,currentSeason:string){
 const seasonYear=Number(season.slice(0,4));
 if(!Number.isInteger(start)||!Number.isInteger(year)||year<2000||year>currentYear||!/^\d{4}\/\d{2}$/.test(season)||season.slice(5)!==String(seasonYear+1).slice(-2)||season>currentSeason)return null;
 return {field:year<start?'Før planlagt start':year===start?'Planlagt startår':'Etter planlagt startår',harvest:seasonYear+1<start?'Før planlagt start':seasonYear<=start&&seasonYear+1>=start?'Sesong berører planlagt startår':'Etter planlagt startår',ongoing:year===currentYear||season===currentSeason};
}
