import test from 'node:test';
import assert from 'node:assert/strict';
import {REGEN_TITLE,validRegen,regenSeries,sameRegen,percent} from '../services/regenerativeMetrics.ts';
const now=new Date('2026-12-13T10:00:00Z');
const base={id:'a',parcel_id:'p1',title:REGEN_TITLE,category:'soil',observed_at:'2026-12-12T10:00:00Z',notes:null,regen_site:'Rute A',regen_protocol:'fixed_points_v1',regen_points:20,regen_cover_points:0,regen_erosion_points:null};
test('zero differs from missing; both counts independently bounded',()=>{
 assert.ok(validRegen(base,now));assert.equal(percent(0,20),0);assert.equal(percent(null,20),null);assert.equal(percent(5,20),25);
 assert.ok(validRegen({...base,regen_cover_points:20,regen_erosion_points:20},now));
 for(const x of [{regen_cover_points:null},{regen_points:0},{regen_points:10001},{regen_cover_points:21},{regen_erosion_points:-1},{regen_cover_points:2.5},{regen_site:''},{regen_site:' Rute A '},{regen_protocol:'unknown'},{observed_at:'2026-12-14T00:00:00Z'}])assert.equal(validRegen({...base,...x},now),false);
});
test('separate sample sizes and sites, exclude wrong parcel and invalid rows',()=>{
 const s=regenSeries([base,{...base,id:'b',regen_site:'Rute B'},{...base,id:'c',regen_points:30},{...base,id:'d',parcel_id:'p2'},{...base,id:'e',regen_points:0},{...base,id:'older',observed_at:'2026-12-01T10:00:00Z'}],'p1',now);
 assert.equal(s.groups.length,3);assert.equal(s.excluded,2);assert.deepEqual(s.groups[0].points.map(x=>x.id),['older','a']);
});
test('same id with different measurement or notes never confirms retry',()=>{
 assert.ok(sameRegen(base,{...base,observed_at:'2026-12-12T11:00:00+01:00'}));
 assert.equal(sameRegen(base,{...base,regen_cover_points:1}),false);
 assert.equal(sameRegen(base,{...base,regen_erosion_points:0}),false);
 assert.equal(sameRegen(base,{...base,notes:'New note'}),false);
});
