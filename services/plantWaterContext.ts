export type WaterContextInput={rain:any[];soil:any[];irrigation:any[]};
const calendar=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'});
const day=(v:string)=>{const d=new Date(v);if(!Number.isFinite(d.getTime()))return null;const p=calendar.formatToParts(d);return ['year','month','day'].map(k=>p.find(x=>x.type===k)?.value).join('-')};
const num=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const validDate=(d:unknown):d is string=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
export function buildWaterContext(input:WaterContextInput,parcelId:string,year:number,now=new Date()){
 const today=day(now.toISOString())!;
 const inYear=(d:string|null)=>!!d&&d.startsWith(year+'-')&&d<=today;
 const rain=input.rain.filter(r=>r.parcel_id===parcelId&&validDate(r.measured_on)&&inYear(r.measured_on)&&num(r.mm)&&['manual_gauge','weather_station','sensor'].includes(r.source));
 // More than one rain record on a date might be duplicate gauges or separate intervals.
 // Keep individual measurements rather than silently summing overlapping records.
 const rainGroups=new Map<string,typeof rain>();
 for(const r of rain){const list=rainGroups.get(r.measured_on)||[];list.push(r);rainGroups.set(r.measured_on,list)}
 const rainDays=[...rainGroups].sort(([a],[b])=>b.localeCompare(a)).map(([date,records])=>({date,records}));
 const soil=input.soil.filter(r=>r.parcel_id===parcelId&&r.type==='soil_moisture'&&r.unit==='%'&&num(r.value)&&r.value<=100&&typeof r.sensor_id==='string'&&r.sensor_id.trim()&&num(r.depth_cm)&&r.depth_cm>0&&num(r.quality_score)&&r.quality_score>=0.5&&r.quality_score<=1&&['manual','lorawan','modbus','wifi','bluetooth','api'].includes(String(r.source).trim().toLowerCase())&&inYear(day(r.measured_at))&&Date.parse(r.measured_at)<=now.getTime());
 const groups=new Map<string,typeof soil>();
 for(const r of soil){const key=JSON.stringify([r.sensor_id,r.depth_cm,r.zone_id??null,r.tree_group_id??null]);const list=groups.get(key)||[];list.push(r);groups.set(key,list)}
 const soilSeries=[...groups].map(([key,rows])=>({key,rows:rows.sort((a,b)=>Date.parse(b.measured_at)-Date.parse(a.measured_at)||String(a.id).localeCompare(String(b.id)))}));
 const irrigation=input.irrigation.filter(r=>r.parcel_id===parcelId&&inYear(day(r.started_at))&&Date.parse(r.started_at)<=now.getTime()).sort((a,b)=>Date.parse(b.started_at)-Date.parse(a.started_at));
 const completed=irrigation.filter(r=>Number.isFinite(Date.parse(r.ended_at))&&Date.parse(r.ended_at)>=Date.parse(r.started_at)&&Date.parse(r.ended_at)<=now.getTime());
 const metered=completed.filter(r=>num(r.measured_liters));
 const estimated=completed.filter(r=>!num(r.measured_liters)&&num(r.estimated_liters));
 return {rainDays,soilSeries,irrigation,completed,metered,estimated,excludedRain:input.rain.length-rain.length,excludedSoil:input.soil.length-soil.length};
}
