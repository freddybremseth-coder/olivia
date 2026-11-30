import {readTableJournal,unresolvedJournalDeviations} from './tableOliveJournal';

export function tablePackingEvidenceBlock(metadata:Record<string,any>|undefined|null):string {
 const evidence=metadata?.table_olive_evidence;
 if(unresolvedJournalDeviations(readTableJournal(metadata||undefined)).length)return 'Kildebatch har uavklarte journalavvik.';
 if(!evidence||evidence.deviation_state!=='resolved')return 'Kildebatch mangler avklart avviksstatus.';
 for(const key of ['process_ref','measurement_ref','marinade_ref','packaging_ref','release_ref']){
   if(typeof evidence[key]!=='string'||!evidence[key].trim())return 'Kildebatch mangler dokumentert prosess, målejournal, marinade-/emballasjevurdering eller signert frigivelsesreferanse.';
 }
 return '';
}
export type PackingProduct = {category?:string;size?:string;active:boolean};
export type PackingSource = {batchId:string;inputKg?:number;inputLiters?:number};

export function packingKind(product?:PackingProduct):'oil'|'table'|undefined {
  const category=product?.category?.trim().toLowerCase();
  if(category==='evoo')return 'oil';
  if(category==='table olives')return 'table';
  return undefined;
}

export function oilContainerLiters(size?:string):number|undefined {
  const match=/^\s*(\d+(?:[.,]\d+)?)\s*(ml|cl|l)\s*$/i.exec(size||'');
  if(!match)return undefined;
  const amount=Number(match[1].replace(',','.'));
  if(!Number.isFinite(amount)||amount<=0)return undefined;
  return amount/({ml:1000,cl:100,l:1}[match[2].toLowerCase()]||1);
}

export function validatePacking(product:PackingProduct,units:number,sources:PackingSource[]):void {
  if(!product.active)throw new Error('Velg et aktivt produkt.');
  if(!Number.isSafeInteger(units)||units<=0)throw new Error('Antall ferdige enheter må være et positivt heltall.');
  const kind=packingKind(product);
  if(!kind)throw new Error('Produktkategori må være EVOO eller Table olives før pakking.');
  if(!sources.length||new Set(sources.map(s=>s.batchId)).size!==sources.length)throw new Error('Velg minst én kildebatch uten duplikater.');
  for(const s of sources){
    const value=kind==='oil'?s.inputLiters:s.inputKg;
    const other=kind==='oil'?s.inputKg:s.inputLiters;
    if(!s.batchId||value==null||!Number.isFinite(value)||value<=0||other!=null)throw new Error('Kildebatch må ha riktig enhet og positiv mengde: liter for olje, kg for bordoliven.');
  }
  if(kind==='oil'){
    const size=oilContainerLiters(product.size);
    if(size==null)throw new Error('Oljens flaskestørrelse må være oppgitt i ml, cl eller L.');
    const total=sources.reduce((sum,s)=>sum+(s.inputLiters||0),0);
    if(total+1e-8<units*size)throw new Error('Registrert olje brukt er mindre enn volumet i de ferdige flaskene.');
  }
}
