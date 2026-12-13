import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {offlineMediaRoute,privateOfflinePath,privateOfflineReference} from '../services/privateOfflineUpload.ts';
import {parseFieldMediaReference} from '../services/privateFieldMediaReference.ts';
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
 assert.match(s,/mediaUploadVersion:version,uploadedUrls:\[\]/);
 assert.match(s,/upsert:false/);
 assert.match(s,/checkpoint:async urls/);
 assert.match(s,/offlineMediaRoute\(item.mediaUploadVersion,uploadedUrls,item.imageDataUrls.length\)/);
 assert.match(s,/item.mediaUploadVersion=2/);
 assert.match(s,/privateUpload\?PRIVATE_FIELD_MEDIA_BUCKET:FIELD_OBSERVATION_IMAGE_BUCKET/);
 assert.match(s,/bucket.download\(parsed.path\)/);
 assert.match(s,/cache:'no-store',credentials:'omit'/);
});
test('new and unstarted uploads are private; existing public protocol never changes',()=>{
 assert.equal(offlineMediaRoute(undefined,[],2),'private-v2');
 assert.equal(offlineMediaRoute(2,[],2),'private-v2');
 assert.equal(offlineMediaRoute(1,[],2),'public-v1');
 assert.equal(offlineMediaRoute(1,['https://example.invalid/a.jpg'],2),'public-v1');
 assert.equal(offlineMediaRoute(undefined,['https://example.invalid/a.jpg'],1),'legacy-complete');
 assert.throws(()=>offlineMediaRoute(undefined,['https://example.invalid/a.jpg'],2),/ufullstendig/);
 assert.throws(()=>offlineMediaRoute(3,[],1),/Ukjent/);
 assert.throws(()=>offlineMediaRoute(2,[],9),/bildehistorikk/);
});
test('private retries retain checkpoint and verify exact bytes with no public URL',async()=>{
 const objects=new Map(),checkpoints=[],calls=[];
 const ops={assertOwner:async()=>{},publicUrl:privateOfflineReference,
 upload:async i=>{const path=privateOfflinePath(i.path);calls.push(path);if(objects.has(path))throw Error('already exists');objects.set(path,i.blob);if(calls.length===2)throw Error('lost response');},
 read:async ref=>{const parsed=parseFieldMediaReference(ref);assert.equal(parsed.kind,'private');const b=objects.get(parsed.path);if(!b)throw Error('missing');return b;},
 checkpoint:async urls=>{checkpoints.push(urls)}};
 const read=ops.read;ops.read=async()=>{throw Error('offline')};
 await assert.rejects(uploadOfflineImages(input,ops,hash),/lost response/);
 assert.equal(objects.size,2);assert.equal(checkpoints.length,1);
 ops.read=read;
 const result=await uploadOfflineImages({...input,previous:checkpoints[0]},ops,hash);
 assert.equal(objects.size,2);assert.equal(calls.length,3);assert.equal(result.length,2);
 assert.ok(result.every(v=>parseFieldMediaReference(v).kind==='private'&&!v.startsWith('http')));
 assert.equal(result[0],checkpoints[0][0]);
 await assert.rejects(uploadOfflineImages({...input,previous:['https://example.invalid/old.jpg']},ops,hash),/bildekvittering/);
 assert.throws(()=>privateOfflineReference('unexpected/path.jpg'));
});

test('internal direct uploader uses private references, authenticated readback and separate source scopes',async()=>{
 const a=await prepareOfflineImage('owner',JSON.stringify(['pruning','same-id']),0,image('one'),hash);
 const b=await prepareOfflineImage('owner',JSON.stringify(['pruning_outcome','same-id']),0,image('one'),hash);
 assert.notEqual(privateOfflineReference(a.path),privateOfflineReference(b.path));
 const uploader=readFileSync('services/privateFarmUpload.ts','utf8');
 assert.match(uploader,/supabase.storage.from\(PRIVATE_FIELD_MEDIA_BUCKET\)/);
 assert.match(uploader,/publicUrl:privateOfflineReference/);
 assert.match(uploader,/bucket.download\(parsed.path\)/);
 assert.match(uploader,/upsert:false/);
 assert.doesNotMatch(uploader,/getPublicUrl/);
 const media=readFileSync('services/farmMediaEvidence.ts','utf8');
 assert.match(media,/\['field_consultant','pruning','fixed_point_check'\].includes\(input.sourceModule\)\)return uploadPrivateFarmImages/);
 assert.match(media,/media:fixed_point_check:'\+url/);
 const outcome=readFileSync('services/pruningOutcome.ts','utf8');
 assert.match(outcome,/sourceModule:'pruning_outcome'/);
 assert.match(outcome,/const allAfterUrls=\[\.\.\.new Set/);
 assert.doesNotMatch(outcome,/getPublicUrl/);
});
