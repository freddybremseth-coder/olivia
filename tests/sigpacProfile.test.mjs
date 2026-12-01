import assert from 'node:assert/strict';
import test from 'node:test';
import { readSigpacProfile, summarizeProfiles } from '../services/sigpacProfile.ts';
const id='12345A00100001';
const key='sigpac_report_2026_01_01';
const report={source_kind:'transcribed_screenshot',full_reference:id+'0000AA',source_updated_on:'2025-12-15',parcel_area_m2:10000,recinto_area_m2:9800,use:'OV',irrigation_coefficient_pct:0,nitrate_overlap_pct:100,altitude_m:500,slope_pct:5,phytosanitary_overlap_pct:99.99};
test('source values retain incomplete coverage and distinguish zero from missing',()=>{
 const r=readSigpacProfile({[key]:report},id);
 assert.equal(r.parcelAreaM2,10000);assert.equal(r.unknownAreaM2,200);assert.equal(r.irrigationPct,0);assert.equal(r.landscapeBoundaryM,null);
});
test('wrong parcel, invalid area, invalid date and unreviewable source fail closed',()=>{
 for(const bad of [{full_reference:'12345A001000020000AA'},{recinto_area_m2:10001},{source_updated_on:'2025-02-31'},{source_kind:'unverified_guess'}])assert.equal(readSigpacProfile({[key]:{...report,...bad}},id),null);
 assert.equal(readSigpacProfile({[key]:report,sigpac_report_2026_02_01:{...report,use:''}},id),null);
});
test('missing percentage is not zero; out-of-range values are unknown',()=>{
 const r=readSigpacProfile({[key]:{...report,irrigation_coefficient_pct:null,nitrate_overlap_pct:101}},id);
 assert.equal(r.irrigationPct,null);assert.equal(r.nitratePct,null);
});
test('aggregate avoids double counting and preserves incomplete coverage',()=>{
 const r=readSigpacProfile({[key]:report},id);
 const s=summarizeProfiles([{id:'a',sigpacProfile:r},{id:'duplicate',sigpacProfile:r},{id:'unknown'}]);
 assert.equal(s.documented,1);assert.equal(s.total,3);assert.equal(s.parcelM2,10000);assert.equal(s.oliveM2,9800);assert.equal(s.unknownM2,200);assert.equal(s.nitrateMappedM2,9800);
});
