import test from 'node:test';
import assert from 'node:assert/strict';
import {compareRegen,compareSoil,compareHarvest} from '../services/seasonComparison.ts';
import {REGEN_TITLE} from '../services/regenerativeMetrics';
const now=new Date('2026-12-13T10:00:00Z');
const hist=(rows)=>({rows,total:rows.length,truncated:false});
const r={id:'a',parcel_id:'p',title:REGEN_TITLE,category:'soil',observed_at:'2025-11-12T10:00:00Z',notes:null,regen_site:'Rute A',regen_protocol:'fixed_points_v1',regen_points:20,regen_cover_points:0,regen_erosion_points:null};
const r2={...r,id:'b',observed_at:'2026-11-12T10:00:00Z',regen_cover_points:10};
const compareR=(a=[r],b=[r2])=>compareRegen(hist(a),hist(b),'p',2025,2026,now);
test('same site, month and sample size preserve measured zero and percentage-point difference',()=>{
 const x=compareR();assert.equal(x.length,1);assert.equal(x[0].before[0].value,0);assert.equal(x[0].after[0].value,50);assert.equal(x[0].delta,50);
 for(const patch of [{regen_site:'Rute B'},{regen_points:40},{observed_at:'2026-10-12T10:00:00Z'}])assert.ok(compareR([r],[{...r2,...patch}]).every(g=>g.delta===null));
 assert.equal(compareR([r],[{...r2,parcel_id:'other'}])[0].after.length,0);
 assert.equal(compareR([r],[{...r2,observed_at:'2026-12-14T10:00:00Z'}])[0].after.length,0);
});
test('repeated measurements and incomplete sources never produce a single difference',()=>{
 const x=compareR([r],[r2,{...r2,id:'c',regen_cover_points:12}]);assert.equal(x[0].after.length,2);assert.equal(x[0].delta,null);
 assert.equal(compareRegen(null,hist([r2]),'p',2025,2026,now),null);
 assert.equal(compareRegen({...hist([r]),total:5,truncated:true},hist([r2]),'p',2025,2026,now),null);
});
const s={id:'s',parcel_id:'p',site:'Rute A',sample_ref:'LAB-1',lab:'Lab A',sampled_on:'2025-11-10',reported_on:'2025-11-12',depth_from_cm:0,depth_to_cm:20,analyte:'organic_matter',method:'Reported method',unit:'%',qualifier:'exact',value:1,notes:null};
const s2={...s,id:'s2',sample_ref:'LAB-2',sampled_on:'2026-11-10',reported_on:'2026-11-12',value:2};
const compareS=(a=[s],b=[s2])=>compareSoil(hist(a),hist(b),'p',2025,2026,now);
test('soil matches method, analyte, site, depth, unit, lab and month; preserve censored values',()=>{
 assert.equal(compareS()[0].delta,1);
 for(const patch of [{lab:'Other'},{method:'Other'},{depth_to_cm:30},{site:'Other'},{analyte:'organic_carbon'},{sampled_on:'2026-10-10'}])assert.ok(compareS([s],[{...s2,...patch}]).every(g=>g.delta===null));
 const censored=compareS([s],[{...s2,qualifier:'below'}])[0];assert.equal(censored.after[0].qualifier,'below');assert.equal(censored.delta,null);
 assert.equal(compareS([s],[{...s2,sample_ref:s.sample_ref}])[0].delta,null);
 assert.equal(compareSoil(hist([s]),null,'p',2025,2026,now),null);
});
const h={id:'h',parcel_id:'p',season:'2025/26',date:'2025-11-12',variety:'Picual',kg:150,net_kg:null,gross_kg:null,tare_kg:null,workflow_status:null,received_at:null,destination:null,batch_id:null,source:null,weigh_ticket_number:null,weigh_ticket_path:null};
test('harvest categories and varieties are separate; no inferred season totals or missing zeros',()=>{
 const later={...h,id:'h2',season:'2026/27',date:'2026-11-12',kg:100,net_kg:100,gross_kg:110,tare_kg:10,workflow_status:'received',received_at:'2026-11-12T10:00:00Z',destination:'cooperative'};
 const x=compareHarvest([h,later,{...later,id:'h3',variety:'Gordal'}],[],'p','2025/26','2026/27',now);
 const p=x.find(v=>v.variety==='Picual');assert.equal(p.before.legacy,150);assert.equal(p.before.weighedCount,0);assert.equal(p.after.weighed,100);
 assert.equal(x.find(v=>v.variety==='Gordal').before,null);
 assert.equal(compareHarvest([h,later],[],'p','2025/26','2026/27',now,false),null);
});
