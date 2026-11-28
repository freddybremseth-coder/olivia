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
  const units:Record<string,string[]>={soil_moisture:['%'],soil_ec:['ds/m'],water_ec:['ds/m'],flow:['l/min'],pressure:['bar']};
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
  if(age<=2)return 'Ung tregruppe (registrert alder 0–2 år): prioriter etableringskontroll og overlevelse. Kontroller rotsonen og vanntilgang.';
  if(age>=100&&/changlot\s*real/i.test(group?.variety||''))return 'Historisk Changlot Real: individuell feltkontroll og bevaring. Ikke bruk standard vanningsdose.';
  return 'Etablert tregruppe etter registrert alder: begrenset vanning etter faktisk behov. Kontroller treets tilstand og jord.';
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

  if (typeof pressure?.value === 'number' && typeof flow?.value === 'number' && pressure.value < 0.8 && flow.value > 5) {
    reasons.push(`Lavt trykk (${pressure.value}${pressure.unit}) samtidig som flow er aktiv (${flow.value}${flow.unit}).`);
    severity = 'warning';
    action = 'inspect_dripline';
    title = 'Sjekk vanningssystem før mer vanning';
    message = 'Trykk/flow tyder på mulig lekkasje, tett filter, pumpeproblem eller skadet dryppslange.';
  }

  if (typeof soilEc?.value === 'number' && soilEc.value > 2.5) {
    reasons.push(`Jord-EC er forhøyet (${soilEc.value}${soilEc.unit}).`);
    if (severity !== 'warning') severity = 'watch';
    if (action === 'monitor') {action = 'check_salinity';title='Kontroller saltstatus';message='Kontroller målemetode, vannkilde og jord før tiltak.';}
  }

  if (typeof waterEc?.value === 'number' && waterEc.value > 1.8) {
    reasons.push(`Vann-EC er forhøyet (${waterEc.value}${waterEc.unit}).`);
    if (severity !== 'warning') severity = 'watch';
    if (action === 'monitor') {action = 'check_salinity';title='Kontroller saltstatus';message='Kontroller målemetode, vannkilde og jord før tiltak.';}
  }

  if (typeof m60?.value === 'number' && m60.value < 28) {
    reasons.push(`Dyp jordfukt er kritisk lav (${m60.value}${m60.unit} på ca. ${m60.depth_cm || 60} cm).`);
    severity = 'critical';
    title = 'Prioriter feltkontroll av rotsonen';
    message = 'Lav måleverdi etter generell varslingsterskel. '+context;
  } else if (typeof m30?.value === 'number' && m30.value < 30) {
    reasons.push(`Overflate-/middels jordfukt er kritisk lav (${m30.value}${m30.unit}).`);
    severity = 'critical';
    title = 'Prioriter feltkontroll av jordfuktighet';
    message = 'Lav måleverdi etter generell varslingsterskel. '+context;
  } else if (typeof m30?.value === 'number' && m30.value < 38) {
    reasons.push(`Jordfukt nærmer seg lavt nivå (${m30.value}${m30.unit}).`);
    if (severity === 'optimal') severity = 'watch';
    if (action === 'no_action') action = 'monitor';
    title = 'Følg med på jordfuktighet';
    message = 'Overvåk neste målinger og kontroller tregruppen i felt.';
  }

  if (typeof climate.deficit7d === 'number' && climate.deficit7d > 25) {
    reasons.push(`Siste 7 dager har klimatisk vannunderskudd på ca. ${Math.round(climate.deficit7d)} mm.`);
    if (severity === 'optimal') severity = 'watch';
    if (action === 'no_action') action = 'monitor';
  }

  if (typeof climate.rain7d === 'number' && climate.rain7d < 5) {
    reasons.push(`Lite regn siste 7 dager (${Math.round(climate.rain7d)} mm).`);
  }

  if (typeof climate.forecastRain7d === 'number' && climate.forecastRain7d > 15 && severity !== 'critical') {
    reasons.push(`Det er meldt ca. ${Math.round(climate.forecastRain7d)} mm regn de neste 7 dagene.`);
    if (action === 'irrigate_evening') action = 'monitor';
    // Forecast rain must not suppress equipment or salinity warnings.
  }

  if (recentIrrigation) {
    const hoursSince = (Date.now() - new Date(recentIrrigation.started_at).getTime()) / 36e5;
    if (hoursSince >= 0 && hoursSince < 24) {
      reasons.push(`Sonen ble vannet for ca. ${Math.round(hoursSince)} timer siden.`);
      if (severity !== 'critical' && action === 'irrigate_evening') action = 'monitor';
    }
  }

  const recommended_minutes = undefined;
  if(action==='irrigate_evening'){
    reasons.push('Varighet beregnes ikke automatisk før Olivia har dokumentert kapasitet/emitterdata for sonen.');
  }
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
    recommended_timing: action === 'irrigate_evening' ? 'Etter kl. 20:00 / kveld-natt' : undefined,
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
    const group=(params.treeGroups||[]).find(g=>key==='group:'+g.id);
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
