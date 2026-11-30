import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tablePackingEvidenceBlock,validatePacking} from '../services/packingValidation.ts';
const evidence={deviation_state:'resolved',process_ref:'sop',measurement_ref:'journal',marinade_ref:'review',packaging_ref:'pack',release_ref:'signed-ref'};
test('table packing requires all documentary references and assessed deviations',()=>{
 assert.ok(tablePackingEvidenceBlock(undefined));
 for(const k of Object.keys(evidence))assert.ok(tablePackingEvidenceBlock({table_olive_evidence:{...evidence,[k]:''}}));
 assert.equal(tablePackingEvidenceBlock({table_olive_evidence:evidence}),'');
});
test('unresolved journal overrides manually resolved status',()=>{
 const entry={id:'d',kind:'deviation',at:'2026-11-29T10:00:00Z',recordedAt:'2026-11-29T10:00:00Z',point:'A',method:'',note:'synthetic'};
 assert.ok(tablePackingEvidenceBlock({table_olive_evidence:evidence,table_olive_journal:[entry]}));
 const resolution={...entry,id:'r',kind:'resolution',resolves:'d',documentRef:'record',note:'synthetic resolution'};
 assert.equal(tablePackingEvidenceBlock({table_olive_evidence:evidence,table_olive_journal:[entry,resolution]}),'');
});
test('existing oil quantity safeguards remain',()=>{
 assert.throws(()=>validatePacking({category:'EVOO',active:true,size:'750 ml'},2,[{batchId:'a',inputLiters:1}]));
 assert.doesNotThrow(()=>validatePacking({category:'EVOO',active:true,size:'750 ml'},2,[{batchId:'a',inputLiters:1.5}]));
});
