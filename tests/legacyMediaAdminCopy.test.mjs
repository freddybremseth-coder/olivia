import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {buildLegacyInventory,legacyCopyItem,verifyLegacyCopy,LEGACY_ORIGIN,LEGACY_BUCKET} from '../services/legacyMediaCopy.ts';
import {migrationDestination} from '../scripts/lib/oliviaLegacyMediaCopy.mjs';
const hash=async b=>createHash('sha256').update(new Uint8Array(b)).digest('hex');
const paths=Array.from({length:15},(_,i)=>'agent-evidence/pruning/'+i+'.jpg');
const urls=paths.map(p=>LEGACY_ORIGIN+'/storage/v1/object/public/'+LEGACY_BUCKET+'/'+p);
const media=urls.map((media_url,i)=>({id:'m'+i,media_url}));
const history=urls.map((url,i)=>({id:'p'+i,images:[url],after_images:[]}));
const blob=()=>new Blob(['original'],{type:'image/jpeg'});
test('browser inventory requires all 15 files with both expected references',()=>{
 const items=buildLegacyInventory(media,history,paths);assert.equal(items.length,15);assert.equal(items.flatMap(i=>i.refs).length,30);
 assert.throws(()=>buildLegacyInventory(media,history,paths.slice(1)),/avviker/);
 assert.throws(()=>buildLegacyInventory(media,[...history,{id:'extra',images:[urls[0]],after_images:[]}],paths),/avviker/);
 assert.throws(()=>buildLegacyInventory([{...media[0],media_url:urls[0].replace(LEGACY_ORIGIN,'https://other.invalid')},...media.slice(1)],history,paths),/Uventet/);
});
test('browser and CLI produce identical destination, hash and reference',async()=>{
 const item=buildLegacyInventory(media,history,paths)[0];
 const planned=await legacyCopyItem(item,blob(),hash);
 assert.deepEqual(planned,{...item,...migrationDestination(item.path,Buffer.from('original'),'image/jpeg')});
});
test('private copy resumes after lost reply; changed original, bad bytes and revoked session fail closed',async()=>{
 const item=await legacyCopyItem(buildLegacyInventory(media,history,paths)[0],blob(),hash);
 let target=null,writes=0;
 const ops={assertOwner:async()=>{},source:async()=>blob(),target:async()=>{if(!target)throw Error('missing');return target;},upload:async(_,data)=>{writes++;target=data;throw Error('lost reply');}};
 assert.equal(await verifyLegacyCopy(item,ops,hash),item.reference);
 assert.equal(await verifyLegacyCopy(item,ops,hash),item.reference);assert.equal(writes,1);
 target=new Blob(['changed'],{type:'image/jpeg'});
 await assert.rejects(verifyLegacyCopy(item,ops,hash),/ikke verifiseres/);assert.equal(writes,1);
 await assert.rejects(verifyLegacyCopy(item,{...ops,source:async()=>target},hash),/endret/);
 await assert.rejects(verifyLegacyCopy(item,{...ops,assertOwner:async()=>{throw Error('session revoked');}},hash),/session revoked/);
});
test('migration UI and service enforce explicit approval and authenticated admin, not data changes',()=>{
 const data=readFileSync('services/legacyMediaCopyData.ts','utf8');
 assert.match(data,/profile.data\?\.role!=='super_admin'/);
 assert.match(data,/if\(!approved\)throw/);
 assert.match(data,/JSON.stringify\(current\)!==JSON.stringify\(plan\)/);
 assert.match(data,/upsert:false/);
 assert.doesNotMatch(data,/\.delete\(|\.remove\(|\.update\(|\.upsert\(/);
 const ui=readFileSync('components/LegacyMediaCopyPanel.tsx','utf8');
 assert.match(ui,/fieldSessionGate.beginActivity/);
 assert.match(ui,/revision.current===ticket/);
 assert.match(ui,/disabled=\{busy\|\|!approved\}/);
 assert.match(readFileSync('App.tsx','utf8'),/showLegacyMediaCopy=\{user.role==='super_admin'\}/);
});
