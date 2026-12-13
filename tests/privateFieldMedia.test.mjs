import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareConsentedPruningVision} from '../services/consentedPruningVision.ts';
import {privateFieldMediaReference,parseFieldMediaReference,isPrivateFieldImage,canAutomaticallyReviewFieldImages} from '../services/privateFieldMediaReference.ts';
const path='offline-v1/'+'a'.repeat(64)+'/01-'+'b'.repeat(64)+'.jpg';
test('private reference is durable and only permits exact known object path',()=>{
 const ref=privateFieldMediaReference(path);
 assert.deepEqual(parseFieldMediaReference(ref),{kind:'private',path});
 for(const value of ['../foo.jpg',path+'?token=x',path.replace('/01-','/09-'),path.replace('.jpg','.svg')]){
  assert.throws(()=>privateFieldMediaReference(value));assert.equal(parseFieldMediaReference('olivia-private-media:v1/'+value).kind,'invalid');
 }
 assert.equal(parseFieldMediaReference('javascript:alert(1)').kind,'invalid');
 assert.equal(parseFieldMediaReference('https://example.invalid/photo.jpg').kind,'legacy');
});
test('private download validates type and size',()=>{
 assert.equal(isPrivateFieldImage(new Blob(['test'],{type:'image/jpeg'})),true);
 assert.equal(isPrivateFieldImage(new Blob(['test'],{type:'image/svg+xml'})),false);
 assert.equal(isPrivateFieldImage(new Blob([],{type:'image/jpeg'})),false);
});
test('internal readers download authorized objects and revoke local URL on auth change or unmount',()=>{
 const data=readFileSync('services/privateFieldMediaData.ts','utf8');
 assert.match(data,/\.download\(parsed.path\)/);
 assert.match(data,/supabase.auth.getUser\(\)/);
 assert.match(data,/after.session\?\.user.id!==before.user.id/);
 const view=readFileSync('components/InternalFarmImage.tsx','utf8');
 assert.match(view,/URL.revokeObjectURL/);
 assert.match(view,/SIGNED_OUT/);
 assert.match(view,/revision!==authRevision/);
 for(const p of ['components/FieldObservationsView.tsx','components/FarmJournalView.tsx'])assert.match(readFileSync(p,'utf8'),/<InternalFarmImage/);
 const sql=readFileSync('supabase_migrations/20261213_044_private_field_media.sql','utf8');
 assert.match(sql,/'olivia-private-field-media',false/);
 assert.match(sql,/as restrictive for all to anon/);
 assert.match(sql,/as restrictive for update to anon,authenticated/);
 assert.match(sql,/as restrictive for delete to anon,authenticated/);
});

test('private references never enter automatic provider-facing image URLs',()=>{
 const legacy='https://example.invalid/photo.jpg',ref=privateFieldMediaReference(path);
 assert.equal(canAutomaticallyReviewFieldImages([legacy,'data:image/jpeg;base64,dGVzdA==']),true);
 assert.equal(canAutomaticallyReviewFieldImages([legacy,ref]),false);
 assert.equal(canAutomaticallyReviewFieldImages(['javascript:alert(1)']),false);
 const outcome=readFileSync('services/pruningOutcome.ts','utf8');
 assert.match(outcome,/if\(!consented\|\|!isSupabaseConfigured/);
 assert.match(outcome,/input.requestAiReview===true/);
 assert.match(outcome,/prepareConsentedPruningVision\(item.images\|\|\[\],afterUrls,consented,ownerId,downloadPrivateFieldMedia,assertOwner\)/);

});
test('field readers and both farm map popup types use private-aware rendering',()=>{
 for(const p of ['components/FieldModeView.tsx','components/FieldConsultantView.tsx','components/PruningAdvisorView.tsx'])assert.match(readFileSync(p,'utf8'),/<InternalFarmImage/);
 const map=readFileSync('components/FarmMap.tsx','utf8');
 assert.match(map,/attachFarmPopupImage\(marker,row.media_url/);
 assert.match(map,/attachFarmPopupImage\(marker,latestRepeat.media_url/);
 assert.equal((map.match(/return \(\)=>imageCleanups.forEach/g)||[]).length,2);
 const popup=readFileSync('services/farmPopupMedia.ts','utf8');
 assert.match(popup,/marker.on\('popupopen',open\)/);
 assert.match(popup,/marker.on\('popupclose',close\)/);
 assert.match(popup,/marker.on\('remove',close\)/);
 assert.match(popup,/URL.revokeObjectURL/);
 assert.match(popup,/if\(!live\|\|invalidated/);
 assert.match(popup,/event==='SIGNED_OUT'/);
 assert.match(popup,/subscription.subscription.unsubscribe\(\)/);
});

test('private vision requires consent, returns image bytes not reference or signed URL',async()=>{
 const ref=privateFieldMediaReference(path),legacy='https://example.invalid/photo.jpg';
 let reads=0,checks=0;
 const read=async()=>{reads++;return {blob:new Blob(['test'],{type:'image/jpeg'}),ownerId:'owner'}};
 const check=async()=>{checks++};
 await assert.rejects(prepareConsentedPruningVision([ref],[legacy],false,'owner',read,check),/Godkjenn/);
 assert.equal(reads,0);assert.equal(checks,0);
 const payload=await prepareConsentedPruningVision([ref],[legacy],true,'owner',read,check);
 assert.deepEqual(payload,[{data:'dGVzdA==',mimeType:'image/jpeg',label:'FØR · bilde 1'},{url:legacy,mimeType:'image/jpeg',label:'ETTER · bilde 1'}]);
 assert.equal(JSON.stringify(payload).includes(ref),false);
 assert.equal(reads,1);
});
test('private vision rejects account changes and unsupported images before dispatch',async()=>{
 const ref=privateFieldMediaReference(path),legacy='https://example.invalid/photo.jpg';
 const check=async()=>{};
 await assert.rejects(prepareConsentedPruningVision([ref],[legacy],true,'owner',async()=>({blob:new Blob(['test'],{type:'image/jpeg'}),ownerId:'other'}),check),/Innloggingen/);
 await assert.rejects(prepareConsentedPruningVision([ref],[legacy],true,'owner',async()=>({blob:new Blob(['test'],{type:'image/heic'}),ownerId:'owner'}),check),/format/);
 await assert.rejects(prepareConsentedPruningVision([ref],[legacy],true,'owner',async()=>({blob:new Blob([new Uint8Array(3000001)],{type:'image/jpeg'}),ownerId:'owner'}),check),/størrelse/);
 let checks=0;
 await assert.rejects(prepareConsentedPruningVision([ref],[legacy],true,'owner',async()=>({blob:new Blob(['test'],{type:'image/jpeg'}),ownerId:'owner'}),async()=>{if(++checks===3)throw Error('Session changed');}),/Session changed/);
});
test('pruning outcome opt-in is reset and AI failure does not block human record',()=>{
 const view=readFileSync('components/PruningAdvisorView.tsx','utf8');
 assert.match(view,/\[outcomeAiConsent,setOutcomeAiConsent\]=useState\(false\)/);
 assert.match(view,/requestAiReview:outcomeAiConsent&&outcomeStatus!=='cancelled'/);
 assert.match(view,/inkludert eventuell reserveleverandør/);
 assert.match(view,/Beskjæringsfasit lagret. AI-etterkontrollen kunne ikke gjennomføres/);
 const outcome=readFileSync('services/pruningOutcome.ts','utf8');
 assert.match(outcome,/catch\{\s*input.onAiReviewUnavailable\?\.\(\);\s*\}/);
 assert.match(outcome,/await assertCurrentOwner\(\);\s*await upsertPruningItem\(updated\)/);
});
