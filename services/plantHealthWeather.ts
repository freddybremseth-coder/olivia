// Environmental screening only; not a diagnosis or pesticide threshold.
// RAIF: https://www.juntadeandalucia.es/agriculturapescaaguaydesarrollorural/raif/riesgo-de-repilo-en-olivar/
// RAIF: https://www.juntadeandalucia.es/agriculturapescaaguaydesarrollorural/raif/actividad-de-la-mosca-del-olivo-en-la-segunda-mitad-de-agosto-en-andalucia/
export type WeatherHour={time:string;temperature:number|null;humidity:number|null;rain:number|null};
export type Screening={status:'insufficient'|'favorable'|'not_detected';hours:number;note:string};
export function screenPlantHealth(hours:WeatherHour[]){
 const sorted=[...hours].sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
 const valid=sorted.length>=24&&sorted.every((h,i)=>Number.isFinite(Date.parse(h.time))&&h.temperature!==null&&Number.isFinite(h.temperature)&&h.humidity!==null&&Number.isFinite(h.humidity)&&h.humidity>=0&&h.humidity<=100&&h.rain!==null&&Number.isFinite(h.rain)&&h.rain>=0&&(!i||Date.parse(h.time)-Date.parse(sorted[i-1].time)===3600000));
 if(!valid){const s:Screening={status:'insufficient',hours:0,note:'Mangler sammenhengende og gyldige værdata.'};return {fly:s,repilo:s};}
 let streak=0,max=0,flyHours=0;
 for(const h of sorted){const t=h.temperature!;if(t>=20&&t<=25)flyHours++;if(t>=8&&t<=28&&(h.humidity!>=98||h.rain!>0)){streak++;max=Math.max(max,streak)}else streak=0;}
 return {fly:{status:flyHours>0?'favorable':'not_detected',hours:flyHours,note:'Timer i temperaturens optimum. Fruktstadium og feltfangst må vurderes separat.'} as Screening,repilo:{status:max>4?'favorable':'not_detected',hours:max,note:'Lengste sammenhengende fuktige periode estimert fra regn eller RH ≥98 %. Ikke målt bladfuktighet eller bekreftet infeksjon.'} as Screening};
}
export async function fetchPlantHealthWeather(lat:number,lon:number,signal?:AbortSignal):Promise<WeatherHour[]>{
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('Ugyldige parsellkoordinater');
 const url=new URL('https://api.open-meteo.com/v1/forecast');
 url.search=new URLSearchParams({latitude:String(lat),longitude:String(lon),hourly:'temperature_2m,relative_humidity_2m,precipitation',forecast_days:'3',timezone:'GMT',timeformat:'unixtime'}).toString();
 const res=await fetch(url,{signal});if(!res.ok)throw Error('Værdata utilgjengelige');
 const data=await res.json(),h=data.hourly;if(!h||!Array.isArray(h.time))throw Error('Ufullstendige værdata');
 const now=Date.now();return h.time.map((t:number,i:number)=>({time:new Date(t*1000).toISOString(),temperature:h.temperature_2m?.[i]??null,humidity:h.relative_humidity_2m?.[i]??null,rain:h.precipitation?.[i]??null})).filter((x:WeatherHour)=>Date.parse(x.time)>=now&&Date.parse(x.time)<now+48*3600000);
}
