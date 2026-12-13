import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {investmentLeaveDecision,assertInvestmentOnline} from '../services/investmentDraftGuard.ts';
const clean={dirty:false,busy:false,uncertain:false};
test('draft navigation distinguishes clean, dirty, in-flight and uncertain writes',()=>{
 assert.equal(investmentLeaveDecision([]),'allow');assert.equal(investmentLeaveDecision([clean]),'allow');
 assert.equal(investmentLeaveDecision([{...clean,dirty:true}]),'confirm');
 assert.equal(investmentLeaveDecision([{...clean,dirty:true},{...clean,busy:true}]),'block');
 assert.equal(investmentLeaveDecision([{...clean,uncertain:true}]),'block');
});
test('offline preflight fails explicitly without claiming a write',()=>{assert.throws(()=>assertInvestmentOnline(false),/Ingen nettforbindelse/);assert.doesNotThrow(()=>assertInvestmentOnline(true));});
test('journal and measurement editor guard navigation and preserve the retry identity',()=>{
 for(const path of ['components/InvestmentProjectLogPanel.tsx','components/InvestmentProjectMetricsPanel.tsx']){
  const s=readFileSync(path,'utf8');
  assert.match(s,/useInvestmentDraftGuard\(dirty,busy,retry\)/);
  assert.match(s,/setDirty\(true\)/);
  assert.match(s,/assertInvestmentOnline\(\);pending\.current=buildProject/);
  assert.match(s,/pending\.current=null;setDirty\(false\)/);
  assert.match(s,/catch\(e\)\{setRetry\(true\)/);
 }
 const daily=readFileSync('components/DailyInvestmentOverview.tsx','utf8');
 const workspace=readFileSync('components/OperationalInvestmentPanel.tsx','utf8');
 assert.match(daily,/if\(guardInvestmentNavigation\(\)\)setTarget/);
 assert.match(workspace,/if\(guardInvestmentNavigation\(\)\)setProject/);
 assert.match(workspace,/if\(guardInvestmentNavigation\(\)\)setParcel/);
 const app=readFileSync('App.tsx','utf8');
 assert.match(app,/onTabChange=\{target=>\{if\(guardInvestmentNavigation\(\)\)activateTab\(target\)\}\}/);
});
