import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OLIVE_REFERENCES,OLIVE_SOURCES,selectOliveReferences,buildOliveReferenceContext} from '../services/oliveKnowledgeLibrary.ts';
test('reference IDs are unique and all source IDs resolve',()=>{
 const ids=OLIVE_REFERENCES.map(r=>r.id);assert.equal(ids.length,new Set(ids).size);
 for(const r of OLIVE_REFERENCES)for(const id of r.sources){assert.ok(Object.hasOwn(OLIVE_SOURCES,id),r.id+' has missing source '+id);assert.match(OLIVE_SOURCES[id].url,/^https:\/\//);}
});
test('photo learning remains available in inspection and field roles',()=>{
 for(const role of ['inspection','field'])assert.ok(selectOliveReferences(role).some(r=>r.id==='operations-02'&&r.title.includes('Foto')));
});
test('traceability and withdrawal rules reach relevant expert context',()=>{
 const context=buildOliveReferenceContext('expert','Sporbarhet av pakkelot og tilbakekalling');
 assert.match(context,/\[operations-04\]/);assert.match(context,/\[operations-03\]/);assert.match(context,/EU_TRACE_178/);
});
test('label and shelf-life references reach relevant recipe context',()=>{
 const context=buildOliveReferenceContext('recipe','Etikett, allergener, avrent nettovekt, holdbarhet og emballasje');
 for(const id of ['table-17','table-18','table-19','table-20'])assert.ok(context.includes('['+id+']'),id);
});
test('all supported role contexts render without unresolved sources',()=>{
 for(const role of ['field','pruning','water','season','recipe','expert','economy','inspection'])assert.ok(buildOliveReferenceContext(role).includes('KILDER:'));
});
