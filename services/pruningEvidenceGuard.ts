import type {PruningPlan,OliveInspectionResult} from './geminiService';

// Deterministic minimum safeguards after all model/critic responses.
// A model confidence score is not independent proof of a safe cut.
export function guardPruningPlan(plan:PruningPlan,inspection:OliveInspectionResult):PruningPlan{
 const insufficient=inspection.imageQuality==='INSUFFICIENT'||plan.observationQuality==='INSUFFICIENT';
 const wholeTree=inspection.visibleOrgans?.wholeTree===true;
 let changed=false;
 const steps=plan.pruningSteps.map(step=>{
   const cutting=step.actionType==='REMOVE'||step.actionType==='SHORTEN';
   if(!cutting)return step;
   const structural=/hovedgrein|hovedgren|hovedstamme|skjelettgrein|fornyelseskutt|foryngelseskutt|main branch|scaffold|main trunk|rama principal|tronco principal/i.test(step.area+' '+step.action);
   const historical=plan.treeStage==='OLD_RENEWAL';
   const replacement=/vannskudd|water shoot|chupon|chupón|erstatningsskudd/i.test(step.area+' '+step.action);
   const noEvidence=!step.evidence?.trim();
   const block=step.riskLevel==='RED'||structural||insufficient||!wholeTree||noEvidence||(historical&&replacement);
   if(block){
     changed=true;
     return {...step,actionType:'MONITOR' as const,riskLevel:'RED' as const,action:'Ikke utfør kuttet på dette grunnlaget. Forslaget krever feltkontroll: '+step.action,whyNow:'Kontroller hele treet, greininnfesting, livsfase og risiko; større inngrep krever faglig vurdering.'};
   }
   if(step.riskLevel==='GREEN'&&(inspection.imageQuality!=='GOOD'||plan.observationQuality!=='GOOD'||plan.treeStage==='UNKNOWN'||!plan.treeStage||Number(step.confidence||0)<75)){
     changed=true;return {...step,riskLevel:'YELLOW' as const,actionType:'MONITOR' as const,action:'Kontroller i felt før et eventuelt kutt: '+step.action};
   }
   return step;
 });
 if(!changed)return plan;
 return {...plan,pruningSteps:steps,limitations:Array.from(new Set([...(plan.limitations||[]),'Sikkerhetskontroll: ett eller flere kutt må vurderes i felt før utførelse.']))};
}
