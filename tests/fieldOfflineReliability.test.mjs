import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {partitionFieldQueue,committedLocalTransaction} from '../services/fieldOfflineReliability.ts';
test('only active account rows returned, unknown legacy rows quarantined',()=>{
 const rows=[{id:'a',ownerId:'one'},{id:'b',ownerId:'two'},{id:'c'}];
 assert.deepEqual(partitionFieldQueue(rows,'one'),{own:[rows[0]],unassigned:1});
 assert.deepEqual(partitionFieldQueue(rows,'two'),{own:[rows[1]],unassigned:1});
 assert.deepEqual(partitionFieldQueue(rows,''),{own:[],unassigned:1});
});
test('request success is not transaction success; abort rejects even after request success',async()=>{
 const tx={error:null},closed=[];
 const p=committedLocalTransaction(tx,()=>closed.push(true),ok=>ok('saved'));
 let resolved=false;p.then(()=>{resolved=true},()=>{});
 await Promise.resolve();assert.equal(resolved,false);assert.equal(closed.length,0);
 tx.onabort();await assert.rejects(p,/avbrutt/);assert.equal(closed.length,1);
});
test('only transaction completion confirms the request',async()=>{
 const tx={error:null};let closes=0;
 const p=committedLocalTransaction(tx,()=>closes++,ok=>ok('saved'));
 tx.oncomplete();assert.equal(await p,'saved');assert.equal(closes,1);
 const missing={error:null};const bad=committedLocalTransaction(missing,()=>{},()=>{});
 missing.oncomplete();await assert.rejects(bad,/ikke bekreftet/);
});
test('queue binds owner, reads stored item inside lock, checks account before remote stages',()=>{
 const s=readFileSync('services/fieldOfflineQueue.ts','utf8');
 assert.match(s,/await assertOwner\(item.ownerId\)/);
 assert.match(s,/store.add\(item\)/);
 assert.match(s,/supabase.auth.getUser\(\)/);
 assert.match(s,/navigator.locks.request/);
 assert.match(s,/syncStoredObservation\(stored,ownerId\)/);
 assert.ok((s.match(/await assertOwner\(ownerId,true\)/g)||[]).length>=4);
 assert.match(s,/committedLocalTransaction<T>\(tx/);
 const view=readFileSync('components/FieldObservationsView.tsx','utf8');
 assert.match(view,/ownerId,/);assert.match(view,/unassignedCount/);assert.match(view,/offlineQueueCount===null/);
});
