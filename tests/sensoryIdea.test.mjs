import test from 'node:test';
import assert from 'node:assert/strict';
import {describeIdea} from '../services/sensoryIdea.ts';
const input={primary:'Sitron',accent:'Timian',style:'bit'};
const allowed=['Sitron','Timian'];
test('AI may only select listed aromas and a defined stage',()=>{
 assert.match(describeIdea(input,allowed),/sitron.*første biten.*timian/);
 assert.match(describeIdea({...input,accent:null,style:'slutt'},['Sitron']),/ettersmaken/);
 for(const patch of [{primary:'Chili'},{accent:'Sitron'},{accent:'annet'},{style:'feil'}]) assert.throws(()=>describeIdea({...input,...patch},allowed));
});
test('unstructured model output cannot become a suggestion',()=>{
 assert.throws(()=>describeIdea(null,allowed));
 assert.equal(describeIdea({...input,amount:'unexpected'},allowed),describeIdea(input,allowed));
});
