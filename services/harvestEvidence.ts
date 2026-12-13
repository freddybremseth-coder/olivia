import {harvestSeasonForDate} from './harvestSeason';
export type HarvestEvidence={id:string;parcel_id:string|null;season:string|null;date:string;variety:string|null;kg:number|null;net_kg:number|null;gross_kg:number|null;tare_kg:number|null;workflow_status:string|null;received_at:string|null;destination:string|null;batch_id:string|null;source:string|null;weigh_ticket_number:string|null;weigh_ticket_path:string|null};
export type BatchEvidence={id:string;parcel_id:string|null;olive_type:string|null;harvest_date:string;weight:number|null;status:string;yield_type:string|null;oil_yield_liters:number|null;table_olive_yield_kg:number|null;metadata:Record<string,unknown>|null;quality_metrics:Record<string,unknown>|null};
const positive=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>0;
const nonnegative=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const day=(s:unknown):s is string=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const sameKg=(a:number,b:number)=>Math.abs(a-b)<0.010000001;
const dateSeason=(s:unknown)=>day(s)?harvestSeasonForDate(s):'';
export function harvestEvidence(rows:HarvestEvidence[],batches:BatchEvidence[],season:string,now=new Date(),complete=true){
 const dateParts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const today=['year','month','day'].map(k=>dateParts.find(p=>p.type===k)?.value).join('-');
 const selected=rows.filter(h=>h.season===season||dateSeason(h.date)===season);
 const groups=new Map<string,{parcelId:string|null;variety:string|null;weighed:number;legacy:number;pending:number;unknown:number;weighedCount:number;legacyCount:number;pendingCount:number}>();
 const linked:{harvest:HarvestEvidence;batch:BatchEvidence;litersPer100Kg:number|null}[]=[];
 let invalid=0,unlinked=0,linkedWithoutYield=0;
 for(const h of selected){
  const key=JSON.stringify([h.parcel_id,h.variety]);
  const g=groups.get(key)||{parcelId:h.parcel_id,variety:h.variety,weighed:0,legacy:0,pending:0,unknown:0,weighedCount:0,legacyCount:0,pendingCount:0};groups.set(key,g);
  if(!day(h.date)||h.date>today||dateSeason(h.date)!==season||(h.season&&h.season!==season)){invalid++;g.unknown++;continue}
  const measured=positive(h.net_kg)&&positive(h.gross_kg)&&nonnegative(h.tare_kg)&&h.gross_kg>h.tare_kg&&sameKg(h.gross_kg-h.tare_kg,h.net_kg)&&positive(h.kg)&&sameKg(h.kg,h.net_kg);
  const received=typeof h.received_at==='string'&&Number.isFinite(Date.parse(h.received_at))&&Date.parse(h.received_at)<=now.getTime();
  if(h.workflow_status===null&&nonnegative(h.kg)){g.legacy+=h.kg;g.legacyCount++;continue}
  if(h.workflow_status==='harvested'&&measured){g.pending+=h.net_kg!;g.pendingCount++;continue}
  if(!['received','processing','completed'].includes(h.workflow_status||'')||!received||!measured){g.unknown++;continue}
  g.weighed+=h.net_kg!;g.weighedCount++;
  if(!['oil','table_olives'].includes(h.destination||''))continue;
  const matches=batches.filter(b=>b.id===h.batch_id);
  const forward=rows.filter(x=>x.batch_id&&x.batch_id===h.batch_id);
  const reverse=batches.filter(b=>b.metadata?.source_harvest_record_id===h.id);
  const b=matches[0];
  if(!complete||!h.batch_id||matches.length!==1||forward.length!==1||reverse.length!==1||reverse[0].id!==b.id||b.metadata?.source!=='harvest_intake'||b.parcel_id!==h.parcel_id||!h.parcel_id||b.olive_type!==h.variety||b.harvest_date!==h.date||b.yield_type!==(h.destination==='oil'?'Oil':'Table')||!positive(b.weight)||!sameKg(b.weight,h.net_kg!)){unlinked++;continue}
  const litersPer100Kg=b.yield_type==='Oil'&&nonnegative(b.oil_yield_liters)?100*b.oil_yield_liters/b.weight:null;
  if(b.yield_type==='Oil'&&litersPer100Kg===null)linkedWithoutYield++;
  linked.push({harvest:h,batch:b,litersPer100Kg});
 }
 return {groups:[...groups.values()],linked,invalid,unlinked,linkedWithoutYield,selectedCount:selected.length};
}
