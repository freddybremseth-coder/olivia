import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {prepareOfflineImage,uploadOfflineImages} from '../services/fieldOfflineMedia.ts';
const hash=async b=>createHash('sha256').update(new Uint8Array(b)).digest('hex');
const image=s=>'data:image/jpeg;base64,'+Buffer.from(s).toString('base64');
const input={ownerId:'account-1',observationId:'obs-1',images:[image('one'),image('two')],previous:[]};
function fixture(){
 const objects=new Map(),calls=[],checkpoints=[];
 const ops={assertOwner:async()=>{},publicUrl:p=>'https://example.invalid/'+p,
 upload:async i=>{calls.push(i.path);if(objects.has(i.path))throw Error('already exists');objects.set(i.path,i.blob);},
 read:async u=>{const b=objects.get(u.replace('https://example.invalid/',''));if(!b)throw Error('missing');return b;},
 checkpoint:async urls=>{checkpoints.push(urls)}};
 return {objects,calls,checkpoints,ops};
}
test('paths stable per account, observation, index and content without exposing account identifier',async()=>{
 const p=await prepareOfflineImage('account-1','obs-1',0,image('one'),hash);
 assert.equal(p.path,(await prepareOfflineImage('account-1','obs-1',0,image('one'),hash)).path);
 assert.notEqual(p.path,(await prepareOfflineImage('account-2','obs-1',0,image('one'),hash)).path);
 assert.notEqual(p.path,(await prepareOfflineImage('account-1','obs-2',0,image('one'),hash)).path);
 assert.notEqual(p.path,(await prepareOfflineImage('account-1','obs-1',1,image('one'),hash)).path);
 assert.notEqual(p.path,(await prepareOfflineImage('account-1','obs-1',0,image('different'),hash)).path);
 assert.ok(!p.path.includes('account-1'));assert.ok(!p.path.includes('obs-1'));
 await assert.rejects(prepareOfflineImage('account-1','obs-1',0,'https://example.invalid/a.jpg',hash));
});
test('resume partial checkpoint; retry lost upload response by checking exact bytes',async()=>{
 const f=fixture(),original=f.ops.upload;
 f.ops.upload=async i=>{await original(i);if(f.calls.length===2)throw Error('lost response');};
 // Simulate network still down during readback.
 const read=f.ops.read;f.ops.read=async()=>{throw Error('offline')};
 await assert.rejects(uploadOfflineImages(input,f.ops,hash),/lost response/);
 assert.equal(f.checkpoints.length,1);assert.equal(f.objects.size,2);
 f.ops.read=read;f.ops.upload=original;
 const result=await uploadOfflineImages({...input,previous:f.checkpoints[0]},f.ops,hash);
 assert.equal(result.length,2);assert.equal(f.objects.size,2);assert.equal(f.calls.length,3);
 assert.equal(result[0],f.checkpoints[0][0]);
});
test('wrong bytes, wrong checkpoint and revoked account fail closed',async()=>{
 const f=fixture();f.ops.upload=async()=>{throw Error('exists')};f.ops.read=async()=>new Blob(['bad']);
 await assert.rejects(uploadOfflineImages(input,f.ops,hash),/Eksisterende bilde/);assert.equal(f.checkpoints.length,0);
 await assert.rejects(uploadOfflineImages({...input,previous:['wrong']},f.ops,hash),/bildekvittering/);
 const g=fixture();g.ops.assertOwner=async()=>{throw Error('account changed')};
 await assert.rejects(uploadOfflineImages(input,g.ops,hash),/account changed/);assert.equal(g.objects.size,0);
});
test('queue checkpoints protocol before upload, disallows overwrite and retains existing legacy links',()=>{
 const s=readFileSync('services/fieldOfflineQueue.ts','utf8');
 assert.match(s,/mediaUploadVersion:1,uploadedUrls:\[\]/);
 assert.match(s,/upsert:false/);
 assert.match(s,/checkpoint:async urls/);
 assert.match(s,/uploadedUrls\.length!==item\.imageDataUrls\.length/);
 assert.match(s,/cache:'no-store',credentials:'omit'/);
});