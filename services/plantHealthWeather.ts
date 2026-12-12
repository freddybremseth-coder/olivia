// Environmental screening only; not a diagnosis or pesticide threshold.
// RAIF: https://www.juntadeandalucia.es/agriculturapescaaguaydesarrollorural/raif/riesgo-de-repilo-en-olivar/
// RAIF: https://www.juntadeandalucia.es/agriculturapescaaguaydesarrollorural/raif/actividad-de-la-mosca-del-olivo-en-la-segunda-mitad-de-agosto-en-andalucia/
export type WeatherHour={time:string;temperature:number|null;humidity:number|null;rain:number|null};
export type Screening={status:'insufficient'|'favorable'|'not_detected';hours:number;note:string};
export function screenPlantHealth(hours:WeatherHour[]){
 const sorted=[...hours].sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
 const valid=sorted.length===48&&sorted.every((h,i)=>Number.isFinite(Date.parse(h.time))&&h.temperature!==null&&Number.isFinite(h.temperature)&&h.humidity!==null&&Number.isFinite(h.humidity)&&h.humidity>=0&&h.humidity<=100&&h.rain!==null&&Number.isFinite(h.rain)&&h.rain>=0&&(!i||Date.parse(h.time)-Date.parse(sorted[i-1].time)===3600000));
 if(!valid){const s:Screening={status:'insufficient',hours:0,note:'Mangler 48 sammenhengende timer med gyldige værdata.'};return {fly:s,repilo:s};}
 let streak=0,max=0,flyHours=0;
 for(const h of sorted){const t=h.temperature!;if(t>=20&&t<=25)flyHours++;if(t>=8&&t<=28&&(h.humidity!>=98||h.rain!>0)){streak++;max=Math.max(max,streak)}else streak=0;}
 return {fly:{status:flyHours>0?'favorable':'not_detected',hours:flyHours,note:'Timer i temperaturens optimum. Fruktstadium og feltfangst må vurderes separat.'} as Screening,repilo:{status:max>4?'favorable':'not_detected',hours:max,note:'Lengste sammenhengende fuktige periode estimert fra regn eller RH ≥98 %. Ikke målt bladfuktighet eller bekreftet infeksjon.'} as Screening};
}
const HOUR=3600000;
export function selectForecastHours(h:any,now:number):WeatherHour[]{
 if(!h||!Array.isArray(h.time)||!Number.isFinite(now))throw Error('Ufullstendige værdata');
 for(const k of ['temperature_2m','relative_humidity_2m','precipitation'])if(!Array.isArray(h[k])||h[k].length!==h.time.length)throw Error('Ufullstendige værdata');
 const start=Math.ceil(now/HOUR)*HOUR;
 const rows=new Map<number,WeatherHour>();
 for(let i=0;i<h.time.length;i++){
  const t=h.time[i];if(typeof t!=='number'||!Number.isSafeInteger(t)||!Number.isFinite(t*1000))throw Error('Ugyldig tidsstempel');
  const ms=t*1000;if(ms<start||ms>=start+48*HOUR)continue;
  if(rows.has(ms)||ms%HOUR!==0)throw Error('Ugyldig timeintervall');
  rows.set(ms,{time:new Date(ms).toISOString(),temperature:h.temperature_2m[i],humidity:h.relative_humidity_2m[i],rain:h.precipitation[i]});
 }
 const result:WeatherHour[]=[];
 for(let i=0;i<48;i++){const row=rows.get(start+i*HOUR);if(!row)throw Error('Værvarslet dekker ikke hele perioden');result.push(row)}
 if(screenPlantHealth(result).fly.status==='insufficient')throw Error('Ugyldige værverdier');
 return result;
}
export async function fetchPlantHealthWeather(lat:number,lon:number,signal?:AbortSignal):Promise<WeatherHour[]>{
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('Ugyldige parsellkoordinater');
 const now=Date.now();
 const url=new URL('https://api.open-meteo.com/v1/forecast');
 url.search=new URLSearchParams({latitude:String(lat),longitude:String(lon),hourly:'temperature_2m,relative_humidity_2m,precipitation',forecast_days:'4',timezone:'GMT',timeformat:'unixtime'}).toString();
 const res=await fetch(url,{signal});if(!res.ok)throw Error('Værdata utilgjengelige');
 const data=await res.json(),h=data?.hourly;
 return selectForecastHours(h,now);
}
