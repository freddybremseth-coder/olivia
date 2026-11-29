import type { ClimateWaterInput } from './irrigationAdvisor';
import { fetchSettings } from './db';
import { resolveFarmWeatherLocation } from './weatherLocation';
function fmtDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = (type: string) => parts.find(p => p.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function sum(values: number[]): number {
  return values.reduce((acc, value) => acc + value, 0);
}

export async function fetchClimateInput(): Promise<ClimateWaterInput> {
  const {coords}=resolveFarmWeatherLocation(await fetchSettings().catch(()=>null));
  const today = fmtDate(new Date());
  // Use recent model history from the same API as the forecast, without
  // treating the current partial day as an observed full day.
  const url = `/api/weather/open-meteo?endpoint=forecast&latitude=${coords.lat}&longitude=${coords.lon}&daily=precipitation_sum,et0_fao_evapotranspiration,temperature_2m_max&past_days=30&forecast_days=7&timezone=Europe%2FMadrid`;
  const response = await fetch(url,{signal:AbortSignal.timeout(15000)});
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

