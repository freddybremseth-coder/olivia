import React,{useEffect,useRef,useState} from 'react';
import {RefreshCcw,Loader2,AlertTriangle} from 'lucide-react';
import {fetchSettings} from '../services/db';
import {BIAR_FARM_COORDS,resolveFarmWeatherLocation} from '../services/weatherLocation';
import {madridDate,shiftDay,type WaterDaily} from '../services/waterHistory';
import WaterHistoryPanel from './WaterHistoryPanel';
import OliveMarketPanel from './OliveMarketPanel';

export default function ClimateDecisionStats(){
 const [coords,setCoords]=useState<{lat:number;lon:number}>(BIAR_FARM_COORDS);
 const [daily,setDaily]=useState<WaterDaily|null>(null);
 const [forecast,setForecast]=useState<WaterDaily|null>(null);
 const [archiveGrid,setArchiveGrid]=useState<{lat:number;lon:number;elevation:number|null}|null>(null);
 const [forecastGrid,setForecastGrid]=useState<{lat:number;lon:number;elevation:number|null}|null>(null);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const request=useRef(0);
 const load=async()=>{
  const id=++request.current;setLoading(true);setError('');setDaily(null);setForecast(null);setArchiveGrid(null);setForecastGrid(null);
  try{
   const {coords:point}=resolveFarmWeatherLocation(await fetchSettings().catch(()=>null));
   if(id!==request.current)return;
   setCoords(point);
   const today=madridDate(),end=shiftDay(today,-1),year=Number(today.slice(0,4));
   const base='&latitude='+point.lat+'&longitude='+point.lon+'&daily=precipitation_sum,et0_fao_evapotranspiration,temperature_2m_max&timezone=Europe%2FMadrid';
   const fetchDaily=async(url:string)=>{const res=await fetch(url);const data=await res.json();if(!res.ok||!Array.isArray(data?.daily?.time)||!Array.isArray(data.daily.precipitation_sum)||!Array.isArray(data.daily.et0_fao_evapotranspiration))throw new Error('Klimakilden svarte ikke med gyldige data');return {daily:data.daily as WaterDaily,grid:Number.isFinite(data.latitude)&&Number.isFinite(data.longitude)?{lat:data.latitude as number,lon:data.longitude as number,elevation:Number.isFinite(data.elevation)?data.elevation as number:null}:null};};
   const [past,next]=await Promise.allSettled([fetchDaily('/api/weather/open-meteo?endpoint=archive'+base+'&start_date='+(year-10)+'-01-01&end_date='+end),fetchDaily('/api/weather/open-meteo?endpoint=forecast'+base+'&forecast_days=7')]);
   if(id!==request.current)return;
   if(past.status==='fulfilled'){setDaily(past.value.daily);setArchiveGrid(past.value.grid);}
   if(next.status==='fulfilled'){setForecast(next.value.daily);setForecastGrid(next.value.grid);}
   if(past.status==='rejected'||next.status==='rejected')setError(past.status==='rejected'?'Historiske klimadata kunne ikke hentes.':'Prognosen er midlertidig utilgjengelig.');
  }catch(e){if(id===request.current)setError(e instanceof Error?e.message:'Klimakilden er utilgjengelig.');}finally{if(id===request.current)setLoading(false);}
 };
 useEffect(()=>{load();return()=>{request.current++;};},[]);
 return <div className="space-y-6 pb-20">
 <div className="flex items-start justify-between gap-3"><div><h1 className="text-2xl sm:text-3xl font-black text-white">Klima, vann og marked</h1><p className="text-xs text-slate-400 mt-2">Doña Anna · La Canya, Biar · {coords.lat.toFixed(4)}, {coords.lon.toFixed(4)} · Open-Meteo</p></div><button type="button" onClick={load} disabled={loading} aria-label="Oppdater klimadata" className="p-3 rounded-xl border border-white/10 disabled:opacity-40">{loading?<Loader2 className="animate-spin"/>:<RefreshCcw/>}</button></div>
 {error&&<p role="alert" className="rounded-xl border border-amber-500/30 p-4 text-amber-200"><AlertTriangle size={18} className="inline mr-2"/>{error}</p>}
 {loading&&!daily&&<p className="text-slate-400">Henter historiske data for de siste ti årene …</p>}
 {(archiveGrid||forecastGrid)&&<details className="rounded-xl border border-white/10 p-4 text-xs text-slate-400"><summary className="cursor-pointer font-bold text-slate-200">Datakilde og modellens rutenett</summary><p className="mt-2">Open-Meteo velger et modellpunkt nær den forespurte gårdsposisjonen. Historikk og prognose kan komme fra ulike rutenett. Verdiene er modellestimater, ikke direkte gårdsmålinger.</p>{archiveGrid&&<p className="mt-2">Arkiv: {archiveGrid.lat.toFixed(4)}, {archiveGrid.lon.toFixed(4)} · kildehøyde {archiveGrid.elevation??'—'} moh.</p>}{forecastGrid&&<p className="mt-1">Prognose: {forecastGrid.lat.toFixed(4)}, {forecastGrid.lon.toFixed(4)} · kildehøyde {forecastGrid.elevation??'—'} moh.</p>}</details>}
 {daily&&<WaterHistoryPanel daily={daily} forecast={forecast}/>}
 <OliveMarketPanel/>
 </div>;
}
