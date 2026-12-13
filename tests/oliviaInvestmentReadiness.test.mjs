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
test('control shortcut preselects only the requested experience and can fetch an older scoped row',()=>{
 const daily=source('components/DailyInvestmentOverview.tsx'),operational=source('components/OperationalInvestmentPanel.tsx'),panel=source('components/ProjectLearningPanel.tsx'),data=source('services/investmentProjectLearningData.ts');
 assert.match(daily,/experienceId:a\.experienceId/);
 assert.match(operational,/initialExperienceId=\{initialExperienceId\}/);
 assert.match(panel,/useState\(initialExperienceId\?\?''\)/);
 assert.match(panel,/fetchProjectLearning\(scope\.plan_id,scope\.scenario_id,scope\.parcel_id,initialExperienceId\)/);
 assert.match(panel,/history\.targetUnavailable/);
 assert.match(data,/\.eq\('plan_id',planId\)\.eq\('scenario_id',scenarioId\)\.eq\('parcel_id',parcelId\)\.eq\('id',includeId\)/);
 assert.match(data,/target\.data\.id!==includeId/);
});
