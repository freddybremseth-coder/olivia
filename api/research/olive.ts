import type {IncomingMessage,ServerResponse} from 'http';
import {RESEARCH_TOPICS,researchQuery,normalizeResearchRecords,type ResearchTopic} from '../../services/oliveResearchFeed';

export default async function handler(req:IncomingMessage,res:ServerResponse){
 const send=(status:number,body:unknown,cache='no-store')=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':cache,'X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));};
 if(req.method!=='GET')return send(405,{error:'Method not allowed'});
 try{
  const url=new URL(req.url||'','https://olivia.local');
  const topic=url.searchParams.get('topic')||'water';
  if(!Object.prototype.hasOwnProperty.call(RESEARCH_TOPICS,topic))return send(400,{error:'Ugyldig forskningsemne'});
  const selected=topic as ResearchTopic;
  const upstream=new URL('https://www.ebi.ac.uk/europepmc/webservices/rest/search');
  upstream.searchParams.set('query',researchQuery(selected));
  upstream.searchParams.set('format','json');
  upstream.searchParams.set('resultType','core');
  upstream.searchParams.set('pageSize','25');
  upstream.searchParams.set('sort','P_PDATE_D desc');
  const response=await fetch(upstream.toString(),{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000),redirect:'error'});
  if(!response.ok)return send(502,{error:'Forskningskilden svarte ikke med tilgjengelige data'});
  const data=await response.json();
  if(!Array.isArray(data?.resultList?.result)||!Number.isFinite(data?.hitCount))return send(502,{error:'Uventet respons fra forskningskilden'});
  return send(200,{source:'Europe PMC',topic:selected,fetchedAt:new Date().toISOString(),hitCount:data.hitCount,records:normalizeResearchRecords(data.resultList.result)},'public, s-maxage=21600, stale-while-revalidate=3600');
 }catch{return send(502,{error:'Kunne ikke hente forskning akkurat nå. Åpne kilden direkte eller prøv senere.'});}
}
