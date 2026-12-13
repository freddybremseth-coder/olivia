import test from 'node:test';
import assert from 'node:assert/strict';
import {qualityIntelligence} from '../services/qualityIntelligence.ts';
const now=new Date('2026-12-13T10:00:00Z'),season='2026/27';
const h={id:'h',parcel_id:'p1',season,date:'2026-11-12',variety:'Picual',kg:100,net_kg:100,gross_kg:110,tare_kg:10,workflow_status:'processing',received_at:'2026-11-12T10:00:00Z',destination:'oil',batch_id:'b',source:'manual',weigh_ticket_number:null,weigh_ticket_path:null};
const e={pressed_on:'2026-11-12',harvest_to_press_hours:3,processing_temperature_c:25,maturity_index:2,malaxation_minutes:30,lab_name:'Lab A',lab_sample_id:'S1',lab_report_reference:'R1',lab_analysis_date:'2026-11-14',phenol_method:'Method A',phenol_analyte:'Group A'};
const b={id:'b',parcel_id:'p1',olive_type:'Picual',harvest_date:'2026-11-12',weight:100,status:'ACTIVE',yield_type:'Oil',oil_yield_liters:18,table_olive_yield_kg:null,metadata:{source:'harvest_intake',source_harvest_record_id:'h',oil_quality_evidence:e},quality_metrics:{phenols:420,acidity:0.2,deltaK:-0.001}};
const report=(rows=[h],batches=[b],complete=true)=>qualityIntelligence(rows,batches,season,now,complete);
const withE=(patch)=>({...b,metadata:{...b.metadata,oil_quality_evidence:{...e,...patch}}});
test('linked process and laboratory context; no inferred link or incomplete coverage',()=>{
 const r=report();assert.equal(r.rows.length,1);assert.equal(r.rows[0].reportContext,true);assert.equal(r.rows[0].temperature,25);assert.equal(r.rows[0].deltaK,-0.001);assert.equal(r.groups[0].points[0].phenols,420);
 assert.equal(report([{...h,batch_id:null}]).rows.length,0);assert.equal(report([h],[b],false).rows.length,0);
});
test('missing and invalid values are not interpreted as zero; actual zero retained',()=>{
 const x=report([h],[{...withE({pressed_on:'2026-11-11',maturity_index:8}),quality_metrics:{phenols:0,peroxide:null,acidity:-1}}]);
 assert.equal(x.rows[0].phenols,0);assert.equal(x.rows[0].peroxide,null);assert.equal(x.rows[0].acidity,null);assert.equal(x.rows[0].hours,null);assert.equal(x.rows[0].maturity,null);assert.equal(x.groups.length,0);
 assert.equal(report([h],[withE({lab_analysis_date:'2026-12-14'})]).groups.length,0);
});
test('compare only recorded methods and analyte groups; reject duplicated sample references',()=>{
 const h2={...h,id:'h2',batch_id:'b2'};
 const b2={...b,id:'b2',metadata:{...b.metadata,source_harvest_record_id:'h2',oil_quality_evidence:{...e,lab_sample_id:'S2',phenol_method:'Method B'}}};
 assert.equal(report([h,h2],[b,b2]).groups.length,2);
 const same={...b2,metadata:{...b2.metadata,oil_quality_evidence:{...e,lab_sample_id:'S2'}}};
 assert.equal(report([h,h2],[b,same]).groups[0].points.length,2);
 const duplicate={...b2,metadata:{...b2.metadata,oil_quality_evidence:e}};
 assert.equal(report([h,h2],[b,duplicate]).groups.length,0);
 assert.equal(report([h],[b,{...b,id:'other',metadata:{oil_quality_evidence:e}}]).groups.length,0);
 assert.equal(report([h],[withE({phenol_method:''})]).groups.length,0);
});
