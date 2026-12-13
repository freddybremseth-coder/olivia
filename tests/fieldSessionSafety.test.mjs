import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFieldSessionGate,fieldLogoutMessage} from '../services/fieldSessionSafety.ts';
test('logout is blocked while any save or sync is active, including concurrent operations',()=>{
 const gate=createFieldSessionGate(),a=gate.beginActivity(),b=gate.beginActivity();
 assert.equal(gate.beginLogout(),null);a();a();assert.equal(gate.beginLogout(),null);b();
 const release=gate.beginLogout();assert.equal(typeof release,'function');assert.equal(gate.beginLogout(),null);
 assert.throws(()=>gate.beginActivity(),/Utlogging pågår/);release();release();
 const next=gate.beginActivity();assert.equal(gate.beginLogout(),null);next();assert.equal(typeof gate.beginLogout(),'function');
});
test('unknown queue status is not shown as zero and legacy items are retained',()=>{
 assert.equal(fieldLogoutMessage(0,0),null);
 assert.match(fieldLogoutMessage(null,null),/kunne ikke kontrolleres/);
 assert.match(fieldLogoutMessage(2,1),/2 feltposter.*1 eldre poster/);
 assert.match(fieldLogoutMessage(0,1),/slettes ikke/);
});
test('save and sync coordinate with logout, guarding the form and awaiting browser lock',()=>{
 const app=readFileSync('App.tsx','utf8');
 assert.match(app,/fieldSessionGate.beginLogout\(\)/);
 assert.match(app,/fieldLogoutMessage\(pending,unassigned\)/);
 assert.match(app,/if\(warning&&!window.confirm\(warning\)\)return/);
 const view=readFileSync('components/FieldObservationsView.tsx','utf8');
 assert.match(view,/if\(saveLock.current\)return/);
 assert.match(view,/release=fieldSessionGate.beginActivity\(\)/);
 assert.match(view,/saveLock.current=false;release\(\);setIsSaving\(false\)/);
 const queue=readFileSync('services/fieldOfflineQueue.ts','utf8');
 assert.match(queue,/const release=fieldSessionGate.beginActivity\(\)/);
 assert.match(queue,/return await navigator.locks.request/);
 assert.match(queue,/finally\{release\(\);\}/);
});
