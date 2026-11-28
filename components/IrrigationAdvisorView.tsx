import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Gauge,
  Loader2,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Waves,
} from 'lucide-react';
import type { SensorReading, IrrigationEvent, TreeGroup } from '../types/farmIoT';
import {
  fetchLatestSensorReadings,
  fetchTreeGroups,
  fetchRecentIrrigationEvents,
} from '../services/farmIoT';
import { fetchClimateInput } from '../services/farmClimateWater';
import {
  buildIrrigationAdvice,
  type ClimateWaterInput,
  type IrrigationZoneAdvice,
} from '../services/irrigationAdvisor';

type DataSource = 'supabase' | 'empty' | 'error';

function severityClass(severity: IrrigationZoneAdvice['severity']): string {
  if (severity === 'critical') return 'border-red-500/30 bg-red-500/10 text-red-400';
  if (severity === 'warning') return 'border-yellow-500/30 bg-yellow-500/10 text-yellow-400';
  if (severity === 'watch') return 'border-blue-500/30 bg-blue-500/10 text-blue-400';
  return 'border-green-500/20 bg-green-500/10 text-green-400';
}

function severityIcon(severity: IrrigationZoneAdvice['severity']) {
  if (severity === 'critical' || severity === 'warning') return <AlertTriangle size={18} />;
  if (severity === 'watch') return <Sparkles size={18} />;
  return <CheckCircle2 size={18} />;
}

const IrrigationAdvisorView: React.FC = () => {
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [treeGroups,setTreeGroups]=useState<TreeGroup[]>([]);
  const [failures,setFailures]=useState<string[]>([]);
  const [irrigationEvents, setIrrigationEvents] = useState<IrrigationEvent[]>([]);
  const [climate, setClimate] = useState<ClimateWaterInput>({});
  const [dataSource, setDataSource] = useState<DataSource>('empty');
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date|null>(null);

  const loadAdvisor = async () => {
    setIsLoading(true);
    try {
      const results=await Promise.allSettled([fetchLatestSensorReadings(500,true),fetchRecentIrrigationEvents(100,true),fetchClimateInput(),fetchTreeGroups(undefined,true)] as const);
      const names=['Sensorer','Vanningslogg','Klima','Tregrupper'];
      setFailures(names.filter((_,i)=>results[i].status==='rejected'));
      const value=<T,>(r:PromiseSettledResult<T>,fallback:T):T=>r.status==='fulfilled'?r.value:fallback;
      const latestReadings=value(results[0],[]);
      setReadings(latestReadings);
      setIrrigationEvents(value(results[1],[]));
      setClimate(value(results[2],{}));
      setTreeGroups(value(results[3],[]));
      setDataSource(results[0].status==='rejected'?'error':latestReadings.length?'supabase':'empty');
      setLastRefresh(new Date());
    } catch (error) {
      console.warn('[IrrigationAdvisorView] Could not load Supabase/climate data.', error);
      setReadings([]);
      setIrrigationEvents([]);
      setDataSource('error');setClimate({});setTreeGroups([]);setFailures(['Rådgiver']);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAdvisor();
  }, []);

  const advice = useMemo(() => isLoading?[]:buildIrrigationAdvice({ readings, climate, irrigationEvents,treeGroups }), [isLoading,readings, climate, irrigationEvents,treeGroups]);
  const topAdvice = advice[0];
  const needsIrrigation = advice.filter(item => item.severity === 'critical').length;
  const needsInspection = advice.filter(item => item.action === 'inspect_dripline').length;
  const salinityWatch = advice.filter(item => item.action === 'check_salinity').length;

  return (
    <div className="space-y-8 animate-in fade-in duration-700 pb-20">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3">
            <Droplets className="text-green-400" /> Vanningsrådgiver 2.0
          </h2>
          <p className="text-slate-500 text-sm font-bold uppercase tracking-widest mt-1">
            DonaAnna · Biar 650 moh. · {dataSource === 'supabase' ? 'Supabase' : dataSource === 'empty' ? 'Ingen sensordata' : 'Datafeil'} · Modellklima for Biar · Oppdatert {lastRefresh?.toLocaleTimeString('no-NO', { hour: '2-digit', minute: '2-digit' })??'—'}
          </p>
        </div>
        <button onClick={loadAdvisor} disabled={isLoading} className="p-3.5 glass border border-white/10 rounded-2xl text-green-400 hover:bg-white/5 transition-all disabled:opacity-50">
          {isLoading ? <Loader2 size={18} className="animate-spin" /> : <RefreshCcw size={18} />}
        </button>
      </div>

      {!isLoading&&dataSource!=='supabase'&&<div className="rounded-[2rem] border border-amber-500/20 bg-amber-500/[0.06] p-5">
        <p className="text-sm font-black text-amber-100">Ingen simulerte sensorer brukes</p>
        <p className="text-xs text-slate-400 mt-2">{dataSource==='empty'?'Det finnes ingen registrerte sensormålinger ennå. Olivia viser derfor ikke en falsk vanningsstatus. Registrer manuell måling eller koble sensor først.':'Sensordata kunne ikke lastes. Ingen demo-data brukes som reserve.'}</p>
      </div>}

      {!isLoading&&failures.length>0&&<p role="alert" className="rounded-xl bg-amber-500/10 p-4 text-sm text-amber-200">Uavklarte kilder: {failures.join(', ')}. Manglende data er ikke et nullresultat.</p>}
      {topAdvice && (
        <div className={`glass rounded-[2rem] p-6 border ${severityClass(topAdvice.severity)}`}>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-2">Viktigste anbefaling</p>
          <div className="flex items-start gap-4">
            <div className="mt-1">{severityIcon(topAdvice.severity)}</div>
            <div>
              <p className="text-xl text-white font-bold">{topAdvice.zone_name}: {topAdvice.title}</p>
              <p className="text-sm text-slate-400 mt-2">{topAdvice.message}</p>
              {topAdvice.recommended_minutes && (
                <p className="text-sm text-white font-bold mt-3">
                  Anbefalt: ca. {topAdvice.recommended_minutes} minutter · {topAdvice.recommended_timing}
                </p>
              )}
              <p className="text-xs text-slate-500 mt-3">Grunnlag: {topAdvice.reasons.join(' ')}</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glass rounded-[2rem] p-6 border border-blue-500/20 bg-blue-500/5">
          <Droplets className="text-blue-400 mb-3" />
          <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Regn 7 / 30 dager</p>
          <p className="text-3xl font-black text-white mt-2">{climate.rain7d ?? '—'} / {climate.rain30d ?? '—'} mm</p>
        </div>
        <div className="glass rounded-[2rem] p-6 border border-orange-500/20 bg-orange-500/5">
          <Gauge className="text-orange-400 mb-3" />
          <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Underskudd 7 / 30 dager</p>
          <p className="text-3xl font-black text-white mt-2">{climate.deficit7d ?? '—'} / {climate.deficit30d ?? '—'} mm</p>
        </div>
        <div className="glass rounded-[2rem] p-6 border border-green-500/20 bg-green-500/5">
          <Waves className="text-green-400 mb-3" />
          <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Regnvarsel 7 dager</p>
          <p className="text-3xl font-black text-white mt-2">{climate.forecastRain7d ?? '—'} mm</p>
        </div>
        <div className="glass rounded-[2rem] p-6 border border-white/10 bg-white/5">
          <ShieldCheck className="text-slate-300 mb-3" />
          <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Vurderte områder</p>
          <p className="text-3xl font-black text-white mt-2">{isLoading?'—':advice.filter(a=>a.zone_id!=='unmapped').length}</p>
          <p className="text-xs text-slate-500 mt-2">{needsIrrigation} prioritert feltkontroll · {needsInspection} inspeksjon · {salinityWatch} salt</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {advice.map(item => (
          <div key={item.zone_id} className={`glass rounded-[2rem] p-6 border ${severityClass(item.severity)}`}>
            <div className="flex justify-between gap-4 items-start mb-4">
              <div>
                <p className="text-[10px] uppercase font-bold tracking-widest mb-1">{item.severity === 'critical' ? 'Kritisk' : item.severity === 'warning' ? 'Viktig' : item.severity === 'watch' ? 'Følg med' : 'OK'}</p>
                <h3 className="text-lg font-bold text-white">{item.zone_name}</h3>
                {item.tree_group && <p className="text-xs text-slate-500 mt-1">{item.tree_group}</p>}
              </div>

            </div>

            <p className="text-white font-bold">{item.title}</p>
            <p className="text-sm text-slate-400 mt-2 leading-relaxed">{item.message}</p>

            {item.recommended_minutes && (
              <div className="mt-4 p-4 rounded-2xl bg-black/20 border border-white/10">
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Anbefalt vanning</p>
                <p className="text-white font-bold mt-1">Ca. {item.recommended_minutes} minutter · {item.recommended_timing}</p>
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-5">
              {[
                ['Fukt ca. 30 cm', item.values.soil_moisture_30cm !== undefined ? `${item.values.soil_moisture_30cm}%` : '—'],
                ['Fukt ca. 60 cm', item.values.soil_moisture_60cm !== undefined ? `${item.values.soil_moisture_60cm}%` : '—'],
                ['Jord EC', item.values.soil_ec !== undefined ? `${item.values.soil_ec} dS/m` : '—'],
                ['Vann EC', item.values.water_ec !== undefined ? `${item.values.water_ec} dS/m` : '—'],
                ['Flow', item.values.flow !== undefined ? `${item.values.flow} L/min` : '—'],
                ['Trykk', item.values.pressure !== undefined ? `${item.values.pressure} bar` : '—'],
              ].map(([label, value]) => (
                <div key={label} className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <p className="text-[9px] text-slate-500 uppercase font-bold tracking-widest">{label}</p>
                  <p className="text-sm text-white font-bold mt-1">{value}</p>
                </div>
              ))}
            </div>

            <div className="mt-5 pt-4 border-t border-white/10">
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest mb-2">Grunnlag</p>
              <ul className="space-y-1">
                {item.reasons.map(reason => (
                  <li key={reason} className="text-xs text-slate-400 leading-relaxed">• {reason}</li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>

      <div className="glass rounded-[2rem] p-6 border border-white/10 bg-white/[0.02]">
        <p className="text-sm text-white font-bold">Bruk dette som beslutningsstøtte</p>
        <p className="text-xs text-slate-500 mt-2 leading-relaxed">
          Rådene er kontrollsignaler, ikke vanningsordre. Unge trær følges opp for etablering; etablerte trær vurderes etter faktisk behov. Kontroller vanningsanlegget bare der det faktisk finnes. Biar-modellklima er ikke en lokal jordmåling.
        </p>
      </div>
    </div>
  );
};

export default IrrigationAdvisorView;
