import test from 'node:test';
import assert from 'node:assert/strict';
import {BIO_TITLE,validBio,bioSeries,sameBio} from '../services/biodiversityMetrics.ts';
const now=new Date('2026-12-13T10:00:00Z');
const base={id:'a',parcel_id:'p1',title:BIO_TITLE,category:'soil',observed_at:'2026-12-12T10:00:00Z',notes:null,bio_site:'Rute A',bio_kind:'flower_visits',bio_count:0,bio_minutes:10,bio_area_cm2:null,bio_depth_cm:null,bio_certainty:'visual'};
const worm={...base,id:'worm',bio_kind:'earthworms',bio_count:3,bio_minutes:null,bio_area_cm2:400,bio_depth_cm:20};
test('real zero and two distinct measurement methods',()=>{
 assert.ok(validBio(base,now));assert.ok(validBio(worm,now));
 for(const patch of [{bio_count:null},{bio_count:-1},{bio_minutes:null},{bio_minutes:0},{bio_area_cm2:400},{bio_site:' '},{bio_certainty:null},{observed_at:'2026-12-14T00:00:00Z'}])assert.equal(validBio({...base,...patch},now),false);
 assert.equal(validBio({...worm,bio_depth_cm:null},now),false);
 assert.equal(validBio({...worm,bio_minutes:10},now),false);
});
test('separate counts by site, observation kind, effort and certainty',()=>{
 const s=bioSeries([base,worm,{...base,id:'b',bio_minutes:20},{...base,id:'c',bio_certainty:'confirmed'},{...base,id:'d',bio_site:'Rute B'},{...base,id:'e',bio_kind:'beneficial_sightings'},{...base,id:'wrong',parcel_id:'p2'},{...base,id:'older',observed_at:'2026-12-01T10:00:00Z',bio_count:5}],'p1',now);
 assert.equal(s.excluded,1);assert.equal(s.groups.length,6);assert.deepEqual(s.groups[0].points.map(o=>o.bio_count),[5,0]);
});
test('retry never confirms changed counts or effort',()=>{
 assert.ok(sameBio(base,{...base,observed_at:'2026-12-12T11:00:00+01:00'}));
 assert.equal(sameBio(base,{...base,bio_count:1}),false);
 assert.equal(sameBio(worm,{...worm,bio_depth_cm:30}),false);
});
