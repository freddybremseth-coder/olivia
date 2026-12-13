import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=p=>readFileSync(p,'utf8');
test('operational workspace exposes archived experience without opening measurement history or selecting a pair',()=>{
 const operational=source('components/OperationalInvestmentPanel.tsx');
 assert.match(operational,/<ProjectLearningPanel scope=\{\{plan_id:planId,scenario_id:scenarioId,parcel_id:parcelId\}\}/);
 assert.match(operational,/\{entry&&selected&&<ProjectExperienceWorkspace/);
 const panel=source('components/ProjectLearningPanel.tsx');
 assert.match(panel,/explicitScope\?\?group!\.rows\[0\]/);
 assert.match(panel,/if\(group\)return;let current=true;setHistory/);
 assert.match(panel,/\{!group&&<><button/);
 assert.match(panel,/<LearningFollowupPanel key=\{r\.id\}/);
 assert.match(panel,/if\(lock\.current\|\|pending\.current\|\|!group\|\|!a\|\|!b\)return/);
});
test('both investment AI consent texts disclose configured fallback providers',()=>{
 for(const path of ['components/InvestmentDecisionPanel.tsx','components/ProjectLearningPanel.tsx']) assert.match(source(path),/inkludert eventuell reserveleverandør/);
});