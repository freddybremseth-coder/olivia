export type EvidenceSource={count:number;total:number;truncated:boolean;detail?:string};
export type EvidenceCard={id:string;label:string;target:string;source:EvidenceSource|null;state:'unavailable'|'partial'|'missing'|'recorded';next:string};
export function evidenceCard(id:string,label:string,target:string,source:EvidenceSource|null,next:string):EvidenceCard{
 if(!source||!Number.isSafeInteger(source.count)||!Number.isSafeInteger(source.total)||source.count<0||source.total<source.count)return {id,label,target,source:null,state:'unavailable',next:'Kontroller datakilden før vurdering.'};
 return {id,label,target,source,state:source.truncated?'partial':source.count===0?'missing':'recorded',next:source.truncated?'Hent fullstendig historikk før konklusjoner.':source.count===0?next:'Se målingene og vurder om de dekker beslutningen.'};
}
export function evidenceCounts<T>(rows:T[],total:number,truncated:boolean,valid:(row:T)=>boolean,detail?:string):EvidenceSource{
 return {count:rows.filter(valid).length,total,truncated:truncated||total>rows.length,detail};
}
export function decisions(cards:EvidenceCard[]){
 const missing=cards.filter(x=>x.state==='missing').length,partial=cards.filter(x=>x.state==='partial').length,unavailable=cards.filter(x=>x.state==='unavailable').length;
 return {missing,partial,unavailable,recorded:cards.filter(x=>x.state==='recorded').length,ordered:[...cards].sort((a,b)=>({unavailable:0,partial:1,missing:2,recorded:3}[a.state]-{unavailable:0,partial:1,missing:2,recorded:3}[b.state]))};
}
