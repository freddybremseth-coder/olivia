import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Brain,
  CheckCircle2,
  ClipboardList,
  Droplets,
  FlaskConical,
  HelpCircle,
  Leaf,
  Loader2,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { SensorReading, IrrigationEvent, FarmObservation } from '../types/farmIoT';
import { fetchLatestSensorReadings, fetchRecentFarmObservations, fetchRecentIrrigationEvents, isSensorReadingOperationallyUsable } from '../services/farmIoT';
import { buildIrrigationAdvice, type ClimateWaterInput } from '../services/irrigationAdvisor';
import { fetchFarmIntelligenceSummary } from '../services/farmIntelligence';
import type { Batch, Task } from '../types';
import { fetchBatches, fetchTasks } from '../services/db';
import FarmQuestionsPanel from './FarmQuestionsPanel';

type AdvisorPriority = 'critical' | 'high' | 'medium' | 'low';

type AdvisorRecommendation = {
  id: string;
  priority: AdvisorPriority;
  title: string;
  summary: string;
  action: string;
  source: string;
};

const BIAR = { lat: 38.6294, lon: -0.7667, elevation: 650 };

function priorityClass(priority: AdvisorPriority): string {
  if (priority === 'critical') return 'border-red-500/30 bg-red-500/10 text-red-400';
  if (priority === 'high') return 'border-yellow-500/30 bg-yellow-500/10 text-yellow-400';
  if (priority === 'medium') return 'border-blue-500/30 bg-blue-500/10 text-blue-400';
  return 'border-green-500/20 bg-green-500/10 text-green-400';
}

function priorityLabel(priority: AdvisorPriority): string {
  if (priority === 'critical') return 'Kritisk';
  if (priority === 'high') return 'Høy';
  if (priority === 'medium') return 'Middels';
  return 'Lav';
}

function fmtDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = (type: string) => parts.find(p => p.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function sum(values: number[]): number {
  return values.reduce((acc, value) => acc + value, 0);
}

async function fetchClimateInput(): Promise<ClimateWaterInput> {
  const today = fmtDate(new Date());
  // Use recent model history from the same API as the forecast, without
  // treating the current partial day as an observed full day.
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${BIAR.lat}&longitude=${BIAR.lon}&elevation=${BIAR.elevation}&daily=precipitation_sum,et0_fao_evapotranspiration,temperature_2m_max&past_days=30&forecast_days=7&timezone=Europe%2FMadrid`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Klimakilden svarte ikke.');
  const { daily } = await response.json();
  if (!Array.isArray(daily?.time)) throw new Error('Klimakilden mangler datoer.');
  const todayIndex = daily.time.indexOf(today);
  if (todayIndex < 7) throw new Error('Klimakilden mangler siste sju dager.');
  const complete = (values: unknown, length: number): values is number[] => Array.isArray(values) && values.length === length && values.every(v => typeof v === 'number' && Number.isFinite(v));
  const history = (values: unknown, days: number) => Array.isArray(values) && todayIndex >= days ? values.slice(todayIndex - days, todayIndex) : [];
  const expectedDates = (days: number) => Array.from({length: days}, (_, i) => {
    const d = new Date(today + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() - days + i);
    return d.toISOString().slice(0, 10);
  });
  const datesMatch = (days: number) => JSON.stringify(history(daily.time, days)) === JSON.stringify(expectedDates(days));
  const rain7 = history(daily.precipitation_sum, 7);
  const et07 = history(daily.et0_fao_evapotranspiration, 7);
  if (!datesMatch(7) || !complete(rain7, 7) || !complete(et07, 7)) throw new Error('Klimakilden mangler komplette modelldata for siste sju dager.');
  const rain30 = history(daily.precipitation_sum, 30);
  const et030 = history(daily.et0_fao_evapotranspiration, 30);
  const fullMonth = datesMatch(30) && complete(rain30, 30) && complete(et030, 30);
  const temperatures = history(daily.temperature_2m_max, 7);
  const forecast = Array.isArray(daily.precipitation_sum) ? daily.precipitation_sum.slice(todayIndex, todayIndex + 7) : [];
  return {
    rain7d: Math.round(sum(rain7)),
    rain30d: fullMonth ? Math.round(sum(rain30)) : undefined,
    et0_7d: Math.round(sum(et07)),
    et0_30d: fullMonth ? Math.round(sum(et030)) : undefined,
    deficit7d: Math.round(sum(et07) - sum(rain7)),
    deficit30d: fullMonth ? Math.round(sum(et030) - sum(rain30)) : undefined,
    hotDays7d: complete(temperatures, 7) ? temperatures.filter(v => v >= 32).length : undefined,
    forecastRain7d: complete(forecast, 7) ? Math.round(sum(forecast)) : undefined,
  };
}

function buildRecommendations(params: {
  readings: SensorReading[];
  irrigationEvents: IrrigationEvent[];
  observations: FarmObservation[];
  climate: ClimateWaterInput;
  batches: Batch[];
  tasks: Task[];
  unavailable: string[];
}): AdvisorRecommendation[] {
  const recommendations: AdvisorRecommendation[] = [];
  const freshReadings = params.readings.filter(reading => isSensorReadingOperationallyUsable(reading));
  const irrigationAdvice = buildIrrigationAdvice({ readings: freshReadings, climate: params.climate, irrigationEvents: params.irrigationEvents });
  const criticalIrrigation = irrigationAdvice.filter(item => item.severity === 'critical');
  const warningIrrigation = irrigationAdvice.filter(item => item.severity === 'warning');
  const highEc = freshReadings.filter(r => ['soil_ec', 'water_ec'].includes(r.type) && Number(r.value) >= (r.type === 'soil_ec' ? 2.5 : 1.8));
  const lowBattery = freshReadings.filter(r => typeof r.battery_percent === 'number' && r.battery_percent < 25);
  const recentProblems = params.observations.filter(obs => ['irrigation', 'pest', 'disease', 'soil', 'water'].includes(obs.category));
  const organicTasks = params.tasks.filter(task => task.status !== 'DONE' && /øko|organic|sertif|støtte|kompensasjon|catastro|befaring|caecv/i.test(`${task.title} ${task.category}`));
  if (params.unavailable.length) recommendations.push({id:'source-failure', priority:'high', title:'Datakilder utilgjengelige', summary:params.unavailable.join(', '), action:'Oppdater rådgiveren. Ikke bruk manglende data som bevis på normal drift.', source:'Datakvalitet'});
  if (!params.unavailable.includes('Sensorer') && !freshReadings.length) recommendations.push({id:'missing-sensor-data', priority:'medium', title:params.readings.length ? 'Ingen ferske, brukbare sensormålinger' : 'Ingen sensormålinger registrert', summary:'Jordfuktighet og saltstatus kan ikke bekreftes.', action:'Registrer manuell feltkontroll eller måling ved behov. Fravær av sensorer er ikke i seg selv et vanningsbehov.', source:'Datakvalitet'});
  if (!params.unavailable.includes('Feltlogg') && !params.observations.length) recommendations.push({id:'missing-field-data', priority:'medium', title:'Ingen feltobservasjoner registrert', summary:'Olivia mangler dokumentert grunnlag for å vurdere trærnes tilstand.', action:'Registrer en observasjon i feltloggen når du besøker gården.', source:'Datakvalitet'});

  if (criticalIrrigation.length) {
    recommendations.push({
      id: 'critical-irrigation',
      priority: 'critical',
      title: `${criticalIrrigation.length} sone(r) trenger vann-/feltkontroll`,
      summary: criticalIrrigation.slice(0, 2).map(item => `${item.zone_name}: ${item.title}`).join(' · '),
      action: 'Start med sonene som har lav dyp jordfukt eller lav jordfukt kombinert med høyt vannunderskudd. Sjekk felt før lang vanning.',
      source: 'Vannråd 2.0 + klima + IoT',
    });
  } else if (warningIrrigation.length) {
    recommendations.push({
      id: 'warning-irrigation',
      priority: 'high',
      title: `${warningIrrigation.length} sone(r) bør inspiseres`,
      summary: warningIrrigation.slice(0, 2).map(item => `${item.zone_name}: ${item.message}`).join(' · '),
      action: 'Kontroller treets tilstand og jordfuktighet. Der vanning faktisk er installert, kontroller også anlegget. Registrer funn i feltloggen.',
      source: 'Vannråd 2.0',
    });
  }

  if (typeof params.climate.deficit7d === 'number' && params.climate.deficit7d > 25) {
    recommendations.push({
      id: 'water-deficit',
      priority: 'high',
      title: 'Høyt klimatisk vannunderskudd siste 7 dager',
      summary: `Underskudd ca. ${params.climate.deficit7d} mm. Regn siste 7 dager: ${params.climate.rain7d ?? '—'} mm.`,
      action: 'Kontroller unge trær og jordfuktighet i rotsonen. Klimaunderskudd alene er ikke grunnlag for å vanne etablerte trær.',
      source: 'Klima · Open-Meteo modelldata',
    });
  }

  if (highEc.length) {
    recommendations.push({
      id: 'salinity-watch',
      priority: 'high',
      title: 'Salt/EC bør følges tett',
      summary: `${highEc.length} måling(er) ligger på varslingsnivå for jord/vann-EC.`,
      action: 'Sammenlign jord-EC med vann-EC, vurder jord-/vannprøve og kontroller drenering før store endringer i vanning.',
      source: 'Salt / pH + IoT',
    });
  }

  if (lowBattery.length) {
    recommendations.push({
      id: 'low-battery',
      priority: 'medium',
      title: 'Sensorbatterier bør sjekkes',
      summary: `${lowBattery.length} sensor(er) har lavt batteri under 25%.`,
      action: 'Bytt/lade batterier før varmeperioder eller viktige vanningsbeslutninger.',
      source: 'IoT Dashboard',
    });
  }

  if (recentProblems.length) {
    recommendations.push({
      id: 'field-observations',
      priority: 'medium',
      title: 'Feltobservasjoner bør følges opp',
      summary: `${recentProblems.length} nylige observasjon(er) knyttet til vann, skadedyr, jord eller sykdom.`,
      action: 'Koble observasjonene til oppgaver eller vannråd slik at årsakene ikke forsvinner i loggen.',
      source: 'Feltlogg',
    });
  }

  const batchesMissingLab = params.batches.filter(batch => batch.yieldType === 'Oil' && (batch.qualityMetrics?.acidity == null || batch.qualityMetrics?.phenols == null));
  if (batchesMissingLab.length) {
    recommendations.push({
      id: 'batch-lab',
      priority: 'medium',
      title: 'Batcher mangler lab-/kvalitetsdata',
      summary: `${batchesMissingLab.length} oljebatch(er) mangler syregrad eller polyfenoler.`,
      action: 'Legg inn labverdier før QR-side, etikett eller premium salgsargument brukes.',
      source: 'Batch / QR',
    });
  }

  if (organicTasks.length) {
    recommendations.push({
      id: 'organic-tasks',
      priority: 'medium',
      title: 'Økologisk oppfølging har åpne punkter',
      summary: `${organicTasks.length} åpne oppgave(r) knyttet til øko/støtte.`,
      action: 'Prioriter eierregistrering, parceller, befaring og dokumentpakke før neste kontroll.',
      source: 'Øko / støtte',
    });
  }

  if (!recommendations.length) {
    recommendations.push({
      id: 'all-good',
      priority: 'low',
      title: 'Ingen avvik funnet i tilgjengelige data',
      summary: 'Ingen av de kontrollerte signalene utløste varsel. Dette er ikke en bekreftelse på at hele gården er i normal tilstand.',
      action: 'Fortsett ukentlig gjennomgang av sonekart, vannråd, feltlogg og batcher.',
      source: 'Samlet gårdsdata',
    });
  }

  const order = { critical: 4, high: 3, medium: 2, low: 1 };
  return recommendations.sort((a, b) => order[b.priority] - order[a.priority]);
}

const FarmAdvisorView: React.FC = () => {
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [irrigationEvents, setIrrigationEvents] = useState<IrrigationEvent[]>([]);
  const [observations, setObservations] = useState<FarmObservation[]>([]);
  const [climate, setClimate] = useState<ClimateWaterInput>({});
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const [intelligence,setIntelligence]=useState<any>(null);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const results = await Promise.allSettled([
        fetchLatestSensorReadings(1000, true),
        fetchRecentIrrigationEvents(200, true),
        fetchRecentFarmObservations(200, true),
        fetchClimateInput(),
        fetchFarmIntelligenceSummary(),
        fetchBatches(true),
        fetchTasks(true),
      ] as const);
      const names = ['Sensorer', 'Vanning', 'Feltlogg', 'Klima', 'Kunnskapsbase', 'Batcher', 'Oppgaver'];
      setUnavailable(names.filter((_, index) => results[index].status === 'rejected'));
      const value = <T,>(result: PromiseSettledResult<T>, fallback: T): T => result.status === 'fulfilled' ? result.value : fallback;
      setReadings(value(results[0], []));
      setIrrigationEvents(value(results[1], []));
      setObservations(value(results[2], []));
      setClimate(value(results[3], {}));
      setIntelligence(value(results[4], null as any));
      setBatches(value(results[5], []));
      setTasks(value(results[6], []));
      setLastRefresh(new Date());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const recommendations = useMemo(() => isLoading ? [] : buildRecommendations({ readings, irrigationEvents, observations, climate, batches, tasks, unavailable }), [isLoading, readings, irrigationEvents, observations, climate, batches, tasks, unavailable]);
  const critical = recommendations.filter(r => r.priority === 'critical').length;
  const high = recommendations.filter(r => r.priority === 'high').length;
  const medium = recommendations.filter(r => r.priority === 'medium').length;

  return (
    <div className="space-y-8 animate-in fade-in duration-700 pb-24">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3"><Sparkles className="text-green-400" /> Olivia Advisor</h2>
          <p className="text-slate-500 text-sm font-bold uppercase tracking-widest mt-1">Samlet rådgiver · DonaAnna · Biar 650 moh. · {lastRefresh ? `Sist kontrollert ${lastRefresh.toLocaleTimeString('no-NO', { hour: '2-digit', minute: '2-digit' })}` : 'Laster datakilder'}</p>
        </div>
        <button aria-label="Oppdater datakilder" onClick={loadData} disabled={isLoading} className="p-3.5 glass border border-white/10 rounded-2xl text-green-400 hover:bg-white/5 transition-all disabled:opacity-50">
          {isLoading ? <Loader2 size={18} className="animate-spin" /> : <RefreshCcw size={18} />}
        </button>
      </div>

      {isLoading ? <p role="status" className="text-sm text-slate-400">Kontrollerer datakilder…</p> : <div role="status" className="rounded-2xl border border-white/10 p-4 text-sm text-slate-300">{7 - unavailable.length}/7 datakilder tilgjengelige.{unavailable.length ? ` Mangler: ${unavailable.join(", ")}.` : " Tilgjengelig betyr ikke at kilden inneholder registreringer."}</div>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Kritisk', value: critical, icon: <AlertTriangle size={18} />, cls: 'border-red-500/20 bg-red-500/10 text-red-400' },
          { label: 'Høy prioritet', value: high, icon: <ShieldCheck size={18} />, cls: 'border-yellow-500/20 bg-yellow-500/10 text-yellow-400' },
          { label: 'Middels', value: medium, icon: <ClipboardList size={18} />, cls: 'border-blue-500/20 bg-blue-500/10 text-blue-400' },
          { label: 'Åpne spørsmål', value: intelligence?.openQuestionCount ?? '—', icon: <HelpCircle size={18} />, cls: 'border-blue-500/20 bg-blue-500/10 text-blue-300' },
        ].map(card => <div key={card.label} className={`glass rounded-[2rem] p-5 border ${card.cls}`}><div className="mb-2">{card.icon}</div><p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">{card.label}</p><p className="text-3xl font-black text-white mt-1">{isLoading ? '—' : card.value}</p></div>)}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="glass rounded-[2rem] p-5 border border-purple-500/20 bg-purple-500/5"><Brain className="text-purple-300 mb-3"/><p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Lært kunnskap</p><p className="text-3xl font-black text-white mt-1">{intelligence?.knowledgeCount ?? '—'}</p></div>
        <div className="glass rounded-[2rem] p-5 border border-blue-500/20 bg-blue-500/5"><HelpCircle className="text-blue-300 mb-3"/><p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Må avklares</p><p className="text-3xl font-black text-white mt-1">{intelligence?.openQuestionCount ?? '—'}</p></div>
        <div className="glass rounded-[2rem] p-5 border border-green-500/20 bg-green-500/5"><Sparkles className="text-green-300 mb-3"/><p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Lagrede analyser</p><p className="text-3xl font-black text-white mt-1">{intelligence?.assessmentCount ?? '—'}</p></div>
      </div>

      <FarmQuestionsPanel title="Spørsmål Olivia ikke vil gjette på" compact />

      <div className="glass rounded-[2rem] p-6 border border-green-500/20 bg-green-500/5">
        <div className="flex items-start gap-4">
          <Leaf className="text-green-400 mt-1" />
          <div>
            <p className="text-[10px] text-green-400 uppercase font-bold tracking-widest mb-2">Hva rådgiveren gjør</p>
            <p className="text-white font-bold">Olivia samler signaler fra klima, IoT, vanning, feltlogg, salt/pH, batcher og økologiske oppgaver.</p>
            <p className="text-xs text-slate-500 mt-2">Målet er ikke bare å vise tall, men å gi en prioritert handlingsliste for hva du bør gjøre først på gården.</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {recommendations.map(item => (
          <div key={item.id} className={`glass rounded-[2rem] p-6 border ${priorityClass(item.priority)}`}>
            <div className="flex justify-between items-start gap-4">
              <div>
                <p className="text-[10px] uppercase font-bold tracking-widest mb-1">{priorityLabel(item.priority)} · {item.source}</p>
                <h3 className="text-xl text-white font-bold">{item.title}</h3>
              </div>
              {item.priority === 'critical' ? <AlertTriangle /> : item.priority === 'low' ? <CheckCircle2 /> : <Sparkles />}
            </div>
            <p className="text-sm text-slate-400 mt-4 leading-relaxed">{item.summary}</p>
            <div className="mt-5 p-4 rounded-2xl bg-black/20 border border-white/10">
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Anbefalt handling</p>
              <p className="text-sm text-white font-bold mt-2 leading-relaxed">{item.action}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass rounded-[2rem] p-5 border border-white/10"><Droplets className="text-blue-400 mb-3" /><p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Vannunderskudd 7d</p><p className="text-3xl font-black text-white mt-1">{climate.deficit7d ?? '—'} mm</p></div>
        <div className="glass rounded-[2rem] p-5 border border-white/10"><FlaskConical className="text-purple-400 mb-3" /><p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Sensormålinger lest</p><p className="text-3xl font-black text-white mt-1">{isLoading || unavailable.includes('Sensorer') ? '—' : readings.length}</p></div>
        <div className="glass rounded-[2rem] p-5 border border-white/10"><ClipboardList className="text-green-400 mb-3" /><p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Feltobservasjoner</p><p className="text-3xl font-black text-white mt-1">{isLoading || unavailable.includes('Feltlogg') ? '—' : observations.length}</p></div>
      </div>
    </div>
  );
};

export default FarmAdvisorView;
