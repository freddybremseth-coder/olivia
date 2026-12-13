import test from 'node:test';
import assert from 'node:assert/strict';
import {screenPlantHealth,selectForecastHours} from '../services/plantHealthWeather.ts';
const hour=3600000, start=Date.UTC(2026,11,12,12);
function fixture(){return {time:Array.from({length:60},(_,i)=>(start+i*hour)/1000),temperature_2m:Array(60).fill(22),relative_humidity_2m:Array(60).fill(65),precipitation:Array(60).fill(0)}}
test('requires exactly 48 consecutive forecast timestamps from next whole hour',()=>{
 const h=fixture();const rows=selectForecastHours(h,start+3000);
 assert.equal(rows.length,48);assert.equal(Date.parse(rows[0].time),start+hour);assert.equal(Date.parse(rows[47].time),start+48*hour);
 assert.equal(screenPlantHealth(rows).fly.hours,48);assert.equal(screenPlantHealth(rows).repilo.status,'not_detected');
 assert.equal(screenPlantHealth(rows.slice(0,47)).fly.status,'insufficient');
});
test('rejects gaps, duplicates, null weather and mismatched arrays',()=>{
 for(const mode of ['gap','duplicate','null','length','humidity','rain','string']){
  const h=fixture();
  if(mode==='gap')h.time[5]+=hour/2000;
  if(mode==='duplicate')h.time[5]=h.time[4];
  if(mode==='null')h.temperature_2m[5]=null;
  if(mode==='length')h.precipitation.pop();
  if(mode==='humidity')h.relative_humidity_2m[5]=101;
  if(mode==='rain')h.precipitation[5]=-1;
  if(mode==='string')h.temperature_2m[5]='22';
  assert.throws(()=>selectForecastHours(h,start),mode);
 }
});
test('repilo indicator requires more than four consecutive favorable timestamps',()=>{
 const h=fixture();for(let i=0;i<4;i++)h.relative_humidity_2m[i]=98;
 let s=screenPlantHealth(selectForecastHours(h,start));
 assert.equal(s.repilo.hours,4);assert.equal(s.repilo.status,'not_detected');
 h.precipitation[4]=1;
 s=screenPlantHealth(selectForecastHours(h,start));assert.equal(s.repilo.hours,5);assert.equal(s.repilo.status,'favorable');
 h.temperature_2m[2]=30;
 s=screenPlantHealth(selectForecastHours(h,start));assert.equal(s.repilo.hours,2);assert.equal(s.repilo.status,'not_detected');
});
