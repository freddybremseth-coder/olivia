import {calculateInvestment,investmentNumber} from './investmentCashflow';
import {buildInvestmentPlan} from './investmentPlanner';
import {calculateFunding} from './investmentFunding';
import type {SavedStrategicPlan} from './strategicInvestmentPlan';
import {performanceReviewResult,type SavedPerformanceReview} from './investmentExperience';
export function investmentDecisionEvidence(plan:SavedStrategicPlan,review:SavedPerformanceReview|null,currentYear:number){
 if(plan.model_version!==1)return null;
 const schedule=buildInvestmentPlan(plan.entries,true);
 if(!schedule.rows)return null;
 const funding=calculateFunding(schedule.rows,plan.funding,true);
 if(!funding)return null;
 const projects=plan.entries.map((e,i)=>{
  const c=calculateInvestment(e.scenario.input);
  return c?{key:'P'+(i+1),start:e.start,priority:e.priority,requires:e.requires.trim()?plan.entries.findIndex(x=>x.project.trim().toLocaleLowerCase('nb-NO')===e.requires.trim().toLocaleLowerCase('nb-NO'))+1:null,initial:c.initialCost,rate:c.rate,npv:c.npv,payback:c.firstPayback,peakFunding:c.peakFunding,years:e.scenario.input.years.length,terminal:c.terminal,afterPaybackNegative:c.afterPaybackNegative}:null;
 });
 if(projects.some(p=>!p))return null;
 const missing=['Finansiering og tilskuddsvedtak er ikke uavhengig kontrollert.','Ingen kontroll av likviditet innenfor kalenderåret, faktisk lånesaldo, skatt eller bygge-/vannrettigheter.','Prosjektavhengigheter angir startrekkefølge, ikke dokumentert ferdigstillelse.','Nåverdi er per prosjekt, med individuell rente, horisont og eventuell restverdi; ikke ranger eller summer den ukritisk.'];
 if(schedule.truncated)missing.push('Kontantstrømmer etter planhorisonten er utelatt fra finansieringsmodellen.');
 let experience=null;
 if(review){
  const result=performanceReviewResult(review,plan,currentYear);
  const index=plan.entries.findIndex(e=>e.scenario.id===review.scenario_id);
  if(!result||index<0)return null;
  experience={project:'P'+(index+1),year:review.year,expectedNet:result.expectedNet,actualNet:result.actualNet,netDelta:result.netDelta,rows:result.rows};
  missing.push('Én eksplisitt valgt erfaringsversjon; brukerbekreftet, ikke revidert eller representativ for andre år/prosjekter.');
 }else missing.push('Ingen erfaringsversjon valgt; faktisk investeringsresultat er ukjent.');
 return {basis:'Lagret scenario, ikke verifisert prognose',projects,capital:{reserve:investmentNumber(plan.funding.reserve),peakGap:funding.peakGap,firstGap:funding.firstGap,endingCash:funding.endingCash,possibleGrantsExcluded:funding.possibleGrants,years:funding.rows.map(y=>({year:y.year,start:y.start,end:y.end,gap:y.gap}))},experience,missing};
}
export type DecisionEvidence=NonNullable<ReturnType<typeof investmentDecisionEvidence>>;
export function investmentReviewPrompt(e:DecisionEvidence){
 return 'Du analyserer et økonomisk scenario for en olivengård. Svar på norsk. Dataene er scenarioforutsetninger, ikke verifiserte regnskapstall. Oppgi 3–5 kontrollspørsmål om usikkerhet, kapitalreserve og prosjektavhengigheter. Referer kun til P-numrene og tallene i grunnlaget. Ikke finn på priser, avlinger, støtteordninger, rettigheter eller fakta. Ikke anbefal kjøp, lån, gjennomføring eller rangering. Ikke beregn nye tall. Skill brukerbekreftet erfaring fra scenario. Ved manglende data, oppgi dette. Kort tekst uten HTML. Grunnlag: '+JSON.stringify(e);
}
