// Calendar-day water indicators. Missing values are never counted as zero.
export type WaterDaily={time:string[];precipitation_sum:(number|null)[];et0_fao_evapotranspiration:(number|null)[];temperature_2m_max?:(number|null)[]};
export type WaterPeriod={rain:number|null;et0:number|null;deficit:number|null;days:number;rainDays:number;expected:number;dryDays:number|null};
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export const madridDate=(date=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export function shiftDay(day:string,n:number){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
export function period(daily:WaterDaily,start:string,end:string):WaterPeriod{
 const expected=Math.max(0,Math.round((Date.parse(end)-Date.parse(start))/86400000)+1);
 let rain=0,et0=0,rainDays=0,etDays=0,days=0,dry=0;
 const index=new Map(daily.time.map((d,i)=>[d,i]));
 for(let i=0;i<expected;i++){
  const j=index.get(shiftDay(start,i));if(j===undefined)continue;days++;
  const r=daily.precipitation_sum?.[j],e=daily.et0_fao_evapotranspiration?.[j];
  if(finite(r)){rain+=r;rainDays++;if(r<1)dry++;}
  if(finite(e)){et0+=e;etDays++;}
 }
 const completeRain=expected>0&&rainDays===expected, completeEt=expected>0&&etDays===expected;
 return {rain:completeRain?rain:null,et0:completeEt?et0:null,deficit:completeRain&&completeEt?et0-rain:null,days,rainDays,expected,dryDays:completeRain?dry:null};
}
export function lastCompleteDate(daily:WaterDaily,latest:string){
 for(let i=daily.time.length-1;i>=0;i--)if(daily.time[i]<=latest&&finite(daily.precipitation_sum?.[i])&&finite(daily.et0_fao_evapotranspiration?.[i]))return daily.time[i];
 return null;
}
export function annualHistory(daily:WaterDaily,end:string,years=10){
 const year=Number(end.slice(0,4)),monthDay=end.slice(5);
 return Array.from({length:years+1},(_,i)=>{
 const y=year-years+i;
 const sameDay=monthDay==='02-29'&&new Date(Date.UTC(y,1,29)).getUTCMonth()!==1?'02-28':monthDay;
 const through=y+'-'+sameDay;
 const ytd=period(daily,y+'-01-01',through);
 const annual=y===year?null:period(daily,y+'-01-01',y+'-12-31');
 return {year:y,ytd,annual,through};
 });
}
export function currentDryStreak(daily:WaterDaily,end:string):number|null{
 const index=new Map(daily.time.map((d,i)=>[d,i]));let n=0;
 for(let i=0;i<daily.time.length;i++){
 const j=index.get(shiftDay(end,-i));if(j===undefined)return null;
 const r=daily.precipitation_sum[j];if(!finite(r))return null;if(r>=1)return n;n++;
 }
 return null;
}
export function cumulativeComparison(daily:WaterDaily,end:string,years=10){
 const history=annualHistory(daily,end,years);
 const year=Number(end.slice(0,4));
 return Array.from({length:12},(_,i)=>{
 const month=String(i+1).padStart(2,'0');
 const vals=history.map(row=>{
 const last=shiftDay(String(row.year)+(i===11?'-12-31':'-'+String(i+2).padStart(2,'0')+'-01'),i===11?0:-1);
 const through=i+1>Number(end.slice(5,7))&&row.year===year?null:i+1===Number(end.slice(5,7))?row.through:last;
 return through?period(daily,row.year+'-01-01',through).rain:null;
 });
 const prior=vals.slice(0,-1).filter((v):v is number=>v!==null);
 return {month, thisYear:vals.at(-1)??null,lastYear:vals.at(-2)??null,mean:prior.length===years?prior.reduce((a,b)=>a+b,0)/years:null};
 });
}
