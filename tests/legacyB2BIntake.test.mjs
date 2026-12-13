import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('legacy B2B browser intake cannot bypass the guarded current endpoint',()=>{
 const legacy=read('services/b2bTasting.ts');
 const landing=read('components/PublicB2BLandingPage.tsx');
 const server=read('api/public-inquiry.ts');
 const migration=read('supabase_migrations/20261213_032_retire_legacy_b2b_intake.sql');
 assert.doesNotMatch(legacy,/supabase\.from|\.insert\(/);
 assert.match(legacy,/throw new Error/);
 assert.doesNotMatch(landing,/createB2BTastingRequest|b2b_tasting_requests/);
 assert.match(landing,/sendPublicInquiry/);
 assert.match(server,/turnstile\/v0\/siteverify/);
 assert.match(migration,/drop policy if exists olivia_public_b2b_request_insert/);
 assert.match(migration,/revoke insert on table olivia\.b2b_tasting_requests from public, anon, authenticated/);
 assert.doesNotMatch(migration,/drop table|delete from/i);
});
