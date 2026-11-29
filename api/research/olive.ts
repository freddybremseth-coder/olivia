import type {IncomingMessage,ServerResponse} from 'http';
// Keep this Vercel Node ESM entrypoint self-contained (see public-evergreen.ts).
// Mirrored from services/oliveResearchFeed.ts; keep the two definitions in sync.
// Bounded public bibliography search; never accept arbitrary upstream URLs or queries.
export const RESEARCH_TOPICS={
 water:{label:'Vann, tørke og klima',query:'(TITLE_ABS:drought OR TITLE_ABS:irrigation OR TITLE_ABS:"water stress" OR TITLE_ABS:salinity)'},
 health:{label:'Plantehelse og sykdom',query:'(TITLE_ABS:Xylella OR TITLE_ABS:Verticillium OR TITLE_ABS:Bactrocera OR TITLE_ABS:anthracnose OR TITLE_ABS:disease)'},
 cultivation:{label:'Beskjæring, jord og økologisk drift',query:'(TITLE_ABS:pruning OR TITLE_ABS:"cover crop" OR TITLE_ABS:soil OR TITLE_ABS:organic OR TITLE_ABS:pollination)'},
 oil:{label:'Olje, polyfenoler og kvalitet',query:'(TITLE_ABS:phenolic OR TITLE_ABS:polyphenols OR TITLE_ABS:malaxation OR TITLE_ABS:"oil quality" OR TITLE_ABS:harvest)'},
 table:{label:'Bordoliven og mattrygghet',query:'(TITLE_ABS:"table olive" OR TITLE_ABS:"table olives") AND (TITLE_ABS:fermentation OR TITLE_ABS:safety OR TITLE_ABS:microbiology)'},
} as const;
export type ResearchTopic=keyof typeof RESEARCH_TOPICS;
export type ResearchRecord={id:string;title:string;authors:string;journal:string;date:string;datePrecision:'day'|'year'|'unknown';url:string;publicationType:string;preprint:boolean};
export function researchQuery(topic:ResearchTopic,now=new Date()){
 const end=now.toISOString().slice(0,10),startDate=new Date(now);
 startDate.setUTCFullYear(startDate.getUTCFullYear()-2);
 const start=startDate.toISOString().slice(0,10);
 return '(TITLE_ABS:"Olea europaea" OR TITLE_ABS:"olive tree" OR TITLE_ABS:"olive trees" OR TITLE_ABS:"olive oil" OR TITLE_ABS:"olive grove" OR TITLE_ABS:"table olives" OR TITLE_ABS:"table olive") AND '+RESEARCH_TOPICS[topic].query+' AND FIRST_PDATE:['+start+' TO '+end+']';
}
const str=(v:unknown,n:number)=>typeof v==='string'?v.trim().slice(0,n):'';
export function normalizeResearchRecords(input:unknown):ResearchRecord[]{
 if(!Array.isArray(input))throw new Error('Invalid research response');
 const seen=new Set<string>(),out:ResearchRecord[]=[];
 for(const raw of input.slice(0,50)){
  if(!raw||typeof raw!=='object')continue;
  const r=raw as Record<string,unknown>,id=str(r.id,100),source=str(r.source,20),title=str(r.title,500);
  if(!id||!source||!title||!/^[A-Za-z0-9._:-]+$/.test(id)||!/^[A-Z0-9]+$/.test(source))continue;
  const key=source+':'+id;if(seen.has(key))continue;seen.add(key);
  const type=str(r.pubType,180),date=str(r.firstPublicationDate,10),year=str(r.pubYear,4);
  const dayValid=/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date;
  out.push({id:key,title,authors:str(r.authorString,300),journal:str(r.journalTitle,180),date:dayValid?date:/^\d{4}$/.test(year)?year:'',datePrecision:dayValid?'day':/^\d{4}$/.test(year)?'year':'unknown',url:'https://europepmc.org/article/'+encodeURIComponent(source)+'/'+encodeURIComponent(id),publicationType:type,preprint:source==='PPR'||/preprint/i.test(type)});
 }
 return out.slice(0,15);
}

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
