import type { SensorReading, IrrigationEvent, TreeGroup } from '../types/farmIoT';
import { isSensorReadingOperationallyUsable } from './farmIoT';

export type IrrigationAdvisorSeverity = 'optimal' | 'watch' | 'warning' | 'critical';

export type IrrigationAdvisorAction =
  | 'no_action'
  | 'monitor'
  | 'irrigate_evening'
  | 'inspect_dripline'
  | 'check_salinity'
  | 'reduce_irrigation'
  | 'calibrate_sensor';

export interface ClimateWaterInput {
  rain7d?: number;
  rain30d?: number;
  et0_7d?: number;
  et0_30d?: number;
  deficit7d?: number;
  deficit30d?: number;
  vpdAvg7d?: number;
  hotDays7d?: number;
  forecastRain7d?: number;
}

export interface IrrigationZoneAdvice {
  zone_id: string;
  zone_name: string;
  tree_group?: string;
  severity: IrrigationAdvisorSeverity;
  action: IrrigationAdvisorAction;
  title: string;
  message: string;
  recommended_minutes?: number;
  recommended_timing?: string;
  confidence: number;
  reasons: string[];
  values: {
    soil_moisture_30cm?: number;
    soil_moisture_60cm?: number;
    soil_ec?: number;
    water_ec?: number;
    flow?: number;
    pressure?: number;
    rain7d?: number;
    deficit7d?: number;
    forecastRain7d?: number;
  };
}

// Keep measurements from distinct parcels, zones and tree groups separate.
function scopeKey(r:SensorReading):string{
  return r.tree_group_id?'group:'+r.tree_group_id:r.zone_id?'zone:'+r.zone_id:r.parcel_id?'parcel:'+r.parcel_id:'unmapped:'+r.sensor_id;
}
function usable(r:SensorReading):boolean{
  const units:Partial<Record<string,string[]>>={soil_moisture:['%'],soil_ec:['ds/m'],water_ec:['ds/m'],flow:['l/min'],pressure:['bar']};
  return isSensorReadingOperationallyUsable(r)&&Number.isFinite(r.value)&&r.value>=0&&!!units[r.type]?.includes((r.unit||'').trim().toLowerCase())&&(r.type!=='soil_moisture'||r.value<=100);
}
function latestByType(readings:SensorReading[],type:string):SensorReading|undefined{
  return readings.filter(r=>r.type===type&&usable(r)).sort((a,b)=>Date.parse(b.measured_at)-Date.parse(a.measured_at))[0];
}
function latestByTypeAndDepth(readings:SensorReading[],type:string,depth:number):SensorReading|undefined{
  return latestByType(readings.filter(r=>typeof r.depth_cm==='number'&&Math.abs(r.depth_cm-depth)<=5),type);
}
export function treeWaterContext(group?:TreeGroup):string{
  const age=group?.age_years;
  if(age==null||!Number.isFinite(age)||age<0)return 'Tregruppe/alder ikke avklart: bekreft etableringsstatus og vannbehov i felt.';
  if(age<=2)return 'Ung tregruppe (foreløpig planleggingskategori 0–2 år): prioriter etableringskontroll og overlevelse. Kontroller rotsonen og vanntilgang.';
  if(age>=100&&/changlot\s*real/i.test(group?.variety||''))return 'Historisk Changlot Real: individuell feltkontroll og bevaring. Ikke bruk standard vanningsdose.';
  return 'Tregruppe over to år etter registrert alder: bekreft om den er etablert. For etablerte trær vurderes begrenset vanning etter faktisk behov.';
}
function confidenceScore(reasons: string[], values: IrrigationZoneAdvice['values']): number {
  let score = 0.35;
  if (typeof values.soil_moisture_30cm === 'number') score += 0.18;
  if (typeof values.soil_moisture_60cm === 'number') score += 0.18;
  if (typeof values.pressure === 'number') score += 0.08;
  if (typeof values.flow === 'number') score += 0.08;
  if (typeof values.soil_ec === 'number' || typeof values.water_ec === 'number') score += 0.08;
  if (typeof values.deficit7d === 'number' || typeof values.rain7d === 'number') score += 0.08;
  if (typeof values.forecastRain7d === 'number') score += 0.05;
  if (reasons.length >= 4) score += 0.06;
  return Math.min(0.98, Math.round(score * 100) / 100);
}


function recentIrrigationForZone(events: IrrigationEvent[], zoneId: string): IrrigationEvent | undefined {
  return events
    .filter(event => event.zone_id === zoneId || event.irrigation_sector_id === zoneId)
    .sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime())[0];
}

export function buildIrrigationZoneAdvice(params: {
  zoneId: string;
  zoneName?: string;
  readings: SensorReading[];
  climate?: ClimateWaterInput;
  irrigationEvents?: IrrigationEvent[];
  treeGroup?: TreeGroup;
}): IrrigationZoneAdvice {
  const { zoneId, zoneName, readings, climate = {}, irrigationEvents = [] } = params;
  const context=treeWaterContext(params.treeGroup);

  const m30 = latestByTypeAndDepth(readings, 'soil_moisture', 30);
  const m60 = latestByTypeAndDepth(readings, 'soil_moisture', 60);
  const soilEc = latestByType(readings, 'soil_ec');
  const waterEc = latestByType(readings, 'water_ec');
  const flow = latestByType(readings, 'flow');
  const pressure = latestByType(readings, 'pressure');
  const recentIrrigation = zoneId.startsWith('zone:')?recentIrrigationForZone(irrigationEvents,zoneId.slice(5)):undefined;

  const values: IrrigationZoneAdvice['values'] = {
    soil_moisture_30cm: m30?.value,
    soil_moisture_60cm: m60?.value,
    soil_ec: soilEc?.value,
    water_ec: waterEc?.value,
    flow: flow?.value,
    pressure: pressure?.value,
    rain7d: climate.rain7d,
    deficit7d: climate.deficit7d,
    forecastRain7d: climate.forecastRain7d,
  };

  const treeGroup = params.treeGroup?.name || m30?.tree_group || m60?.tree_group || soilEc?.tree_group;
  const reasons: string[] = [context];
  const usableSensorCount=[m30,m60,soilEc,waterEc,flow,pressure].filter(Boolean).length;
  if(!usableSensorCount){
    return{
      zone_id:zoneId,
      zone_name:zoneName||zoneId,
      tree_group:treeGroup,
      severity:'watch',
      action:'monitor',
      title:'Mangler ferske, brukbare sensordata',
      message:'Olivia gir ikke vanningsbeslutning for sonen før en relevant måling er fersk og består kvalitetsporten.',
      confidence:0.2,
      reasons:[context,'Gamle, uegnede eller lavkvalitets målinger brukes ikke som dagens vanningsgrunnlag.'],
      values,
    };
  }
  let severity: IrrigationAdvisorSeverity = 'watch';
  let action: IrrigationAdvisorAction = 'monitor';
  let title = 'Følg med – vannbehov ikke bekreftet';
  let message = 'Tilgjengelige signaler er ikke alene nok til å fastslå vannbehov. '+context;
  if (pressure && flow && pressure.value < 0.8 && flow.value > 5 && !!pressure.zone_id && pressure.zone_id===flow.zone_id && pressure.parcel_id===flow.parcel_id && pressure.tree_group_id===flow.tree_group_id && Math.abs(Date.parse(pressure.measured_at)-Date.parse(flow.measured_at))<=15*60*1000) {
    severity='warning';action='inspect_dripline';title='Kontroller aktiv vanningssektor';
    message='Lavt trykk og aktiv flow i samme registrerte område. Bekreft at målingene gjelder samme anlegg og tidspunkt før tiltak.';
    reasons.push('Trykk '+pressure.value+' bar, flow '+flow.value+' L/min.');
  }
  if ((soilEc && soilEc.value>2.5)||(waterEc && waterEc.value>1.8)){
    reasons.push('EC over generell varslingsgrense. Kontroller målemetode, jord og vannkilde.');
    if(action==='monitor'){severity='warning';action='check_salinity';title='Kontroller saltstatus';message='Bekreft målemetode og vannkvalitet før tiltak.';}
  }
  if((m60&&m60.value<28)||(m30&&m30.value<30)){
    severity='critical';
    reasons.push('Lav jordfuktmåling etter generell varslingsgrense. Grensen er ikke kalibrert til tregruppe eller jordtype.');
    if(action==='monitor'){title='Prioriter feltkontroll av jordfuktighet';message=context+' Ingen automatisk vanningsdose eller tidspunkt.';}
  }else if(m30&&m30.value<38){
    reasons.push('Følg utviklingen i jordfuktighet; generell terskel er kun et kontrollsignal.');
  }
  if(!m30&&!m60)reasons.push('Ingen fersk, egnet jordfuktmåling på ca. 30 eller 60 cm. Kontroller relevant rotdybde i felt.');
  if(typeof climate.deficit7d==='number'&&climate.deficit7d>25)reasons.push('Modellert klimatisk underskudd '+Math.round(climate.deficit7d)+' mm siste 7 dager. Ikke direkte vannbehov.');
  if(typeof climate.forecastRain7d==='number')reasons.push('Modellert regnvarsel '+Math.round(climate.forecastRain7d)+' mm neste 7 dager. Kontroller faktisk regn.');
  if(recentIrrigation){
    const hoursSince=(Date.now()-Date.parse(recentIrrigation.started_at))/36e5;
    if(hoursSince>=0&&hoursSince<24)reasons.push('Registrert vanning i sonen for ca. '+Math.round(hoursSince)+' timer siden.');
  }
  const recommended_minutes=undefined;
  const confidence = confidenceScore(reasons, values);

  return {
    zone_id: zoneId,
    zone_name: zoneName || zoneId,
    tree_group: treeGroup,
    severity,
    action,
    title,
    message,
    recommended_minutes,
    recommended_timing: undefined,
    confidence,
    reasons: reasons.length ? reasons : ['Ingen tydelige avvik i tilgjengelige sensorer og klimadata.'],
    values,
  };
}

export function buildIrrigationAdvice(params: {
  readings: SensorReading[];
  climate?: ClimateWaterInput;
  irrigationEvents?: IrrigationEvent[];
  zoneNames?: Record<string, string>;
  treeGroups?: TreeGroup[];
}): IrrigationZoneAdvice[] {
  const scoped=new Map<string,SensorReading[]>();
  for(const reading of params.readings){
    const key=scopeKey(reading);
    scoped.set(key,[...(scoped.get(key)||[]),reading]);
  }
  for(const group of params.treeGroups||[])if(!scoped.has('group:'+group.id))scoped.set('group:'+group.id,[]);
  if(!scoped.size)scoped.set('unmapped',[]);
  return [...scoped.entries()].map(([key,readings])=>{
    const group=(params.treeGroups||[]).find(g=>key==='group:'+g.id && readings.every(r=>(!r.parcel_id||r.parcel_id===g.parcel_id)&&(!r.zone_id||!g.zone_id||r.zone_id===g.zone_id)));
    return buildIrrigationZoneAdvice({
      zoneId:key,zoneName:group?.name||params.zoneNames?.[key.slice(5)]||(key==='unmapped'?'Ikke kartlagt':key),
      readings,climate:params.climate,irrigationEvents:params.irrigationEvents,treeGroup:group,
    });
  })
    .sort((a, b) => {
      const order = { critical: 4, warning: 3, watch: 2, optimal: 1 };
      return order[b.severity] - order[a.severity] || b.confidence - a.confidence;
    });
}
