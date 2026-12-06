import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {classify,select,isPanelBootstrap,effectiveVisualScope} from '../scripts/ci-scope.mjs';
test('isolated docs and architecture changes select only relevant checks',()=>{
 assert.equal(classify(['docs/architecture.md','CHANGELOG.md']),'docs');
 assert.equal(classify(['public/architecture/index.html','docs/design-roadmap.md']),'architecture');
 assert.equal(classify(['scripts/build-architecture.mjs','tests/e2e/architecture.spec.ts']),'architecture');
});
test('mixed, shared, release and unknown changes always retain full checks',()=>{
 for(const path of ['src/App.tsx','package.json','package-lock.json','public/icons/logo-v1.2.svg','.github/workflows/pages.yml','scripts/ci-scope.mjs','docs/releases/v0.8.5.md','stories/DesignSystem.stories.tsx','tests/visual/matrix.spec.ts','unknown'])assert.equal(classify(['public/architecture/index.html',path]),'full',path);
});

test('explicit architecture publication cannot publish a release or approve a baseline',()=>{
 const env={GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_REF:'refs/heads/main',ARCHITECTURE_ONLY:'true'};
 assert.equal(select(env).mode,'architecture');
 assert.throws(()=>select({...env,PUBLISH_RELEASE:'true'}),/cannot approve/);
 assert.throws(()=>select({...env,APPROVE_VISUAL_BASELINE:'true'}),/cannot approve/);
 assert.equal(select({...env,GITHUB_REF:'refs/heads/other'}).mode,'full');
});

test('panel-only scope and mixed scopes fail closed',()=>{
 assert.equal(classify(['public/panel/index.html','public/panel/assets/index-A.js']),'panel');
 assert.equal(classify(['public/panel/index.html','docs/ci-policy.md']),'panel');
 for(const path of ['public/architecture/index.html','src/App.tsx','package.json','scripts/ci-scope.mjs','.github/workflows/pages.yml','docs/releases/v0.8.5.md'])assert.equal(classify(['public/panel/index.html',path]),'full');
});
test('explicit panel publication is isolated and cannot release or approve baseline',()=>{
 const env={GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_REF:'refs/heads/main',PANEL_ONLY:'true'};
 assert.equal(select(env).mode,'panel');
 assert.throws(()=>select({...env,PUBLISH_RELEASE:'true'}),/cannot approve/);
 assert.throws(()=>select({...env,APPROVE_VISUAL_BASELINE:'true'}),/cannot approve/);
 assert.throws(()=>select({...env,ARCHITECTURE_ONLY:'true'}),/Conflicting/);
 assert.equal(select({...env,GITHUB_REF:'refs/heads/other'}).mode,'full');
});
test('bootstrap must match exact scope, marker and no application paths',()=>{
 const paths=['scripts/ci-scope.mjs','tests/ci-scope.test.mjs','.github/workflows/pages.yml','scripts/assemble-panel-pages.py','tests/test_panel_pages.py','docs/ci-policy.md'];
 assert.equal(isPanelBootstrap(paths,'Panel-Publication-Bootstrap: 1'),true);
 assert.equal(isPanelBootstrap([...paths,'src/App.tsx'],'Panel-Publication-Bootstrap: 1'),false);
 assert.equal(isPanelBootstrap(paths.slice(1),'Panel-Publication-Bootstrap: 1'),false);
 assert.equal(isPanelBootstrap(paths,'no marker'),false);
});

test('visual inventory is checked only inside the parallel visual job, using the scope reference',()=>{
 const workflow=readFileSync(new URL('../.github/workflows/pages.yml',import.meta.url),'utf8');
 const script=readFileSync(new URL('../scripts/visual-baseline.sh',import.meta.url),'utf8');
 const prepare=workflow.slice(workflow.indexOf('\n  prepare:'),workflow.indexOf('\n  build:'));
 const visual=workflow.slice(workflow.indexOf('\n  visual:'),workflow.indexOf('\n  architecture:'));
 assert.doesNotMatch(prepare,/visual-baseline\.sh|visual_preflight|--preflight/);
 assert.equal((workflow.match(/run: bash scripts\/visual-baseline\.sh\b/g)||[]).length,1);
 assert.match(visual,/VISUAL_REFERENCE: \$\{\{ needs\.scope\.outputs\.visual_reference \}\}/);
 assert.match(script,/node scripts\/check-visual-inventory\.mjs "\$reference" "\$requested"/);
 assert.doesNotMatch(script,/--preflight|check-visual-preflight/);
 assert.equal((script.match(/gh run download "\$reference"/g)||[]).length,1);
});

test('temporary Storybook pause never bypasses explicit release or baseline capture',()=>{
 const result={mode:'full'},env={STORYBOOK_PAUSED:'true',GITHUB_EVENT_NAME:'push',GITHUB_REF:'refs/heads/main'};
 assert.equal(effectiveVisualScope(result,env),'paused');
 assert.equal(effectiveVisualScope(result,{...env,PUBLISH_RELEASE:'true'}),'full');
 assert.equal(effectiveVisualScope(result,{...env,APPROVE_VISUAL_BASELINE:'true'}),'full');
 for(const marker of ['Release-Approved: 0.8.8','Release-Notes-Approved: 0.8.8','Visual-Baseline-Bootstrap: 0.7.63'])assert.equal(effectiveVisualScope(result,env,marker),'full');
 assert.equal(effectiveVisualScope(result,{...env,STORYBOOK_PAUSED:'false'}),'full');
 const workflow=readFileSync(new URL('../.github/workflows/pages.yml',import.meta.url),'utf8');
 assert.match(workflow,/run: npm run test:visual -- matrix\.spec\.ts/);
 assert.match(workflow,/needs\.scope\.outputs\.visual_scope != 'paused'.*storybook_plan/);
 assert.match(workflow,/needs\.prepare\.outputs\.visual_scope != 'paused'.*github\.ref.*main/);
 assert.match(workflow,/VISUAL_RESULT.*success.*VISUAL_SCOPE.*none/);
});


test('fast modes still require prepare and package success, and release depends on live smoke',()=>{
 const workflow=readFileSync(new URL('../.github/workflows/pages.yml',import.meta.url),'utf8');
 assert.match(workflow,/needs\.prepare\.result == 'success'/);
 assert.match(workflow,/MODE.*ultra.*MODE.*smart.*PREVIEWS_RESULT.*success.*PACKAGE_RESULT.*success/);
 assert.match(workflow,/Targeted E2E on the exact built artifact/);
 assert.match(workflow,/--shard=\$\{\{ matrix\.shard \}\}\/4/);
 assert.match(workflow,/needs: \[assemble, deploy, smoke\]/);
});


test('E2E retry is bounded and the owner-approved history exception is limited to the marked main push',()=>{
 const workflow=readFileSync(new URL('../.github/workflows/pages.yml',import.meta.url),'utf8');
 const config=readFileSync(new URL('../playwright.config.ts',import.meta.url),'utf8');
 assert.match(config,/retries:process\.env\.CI\?1:0/);
 assert.match(config,/on-first-retry/);
 assert.match(workflow,/SKIP_LEGACY_HISTORY_ONCE: >-\s+\$\{\{ github\.event_name == 'push'.*github\.ref == 'refs\/heads\/main'.*Temporary-E2E-Exception: legacy-history-686/);
 const excluded=/performance-history\.spec\.ts.*legacy history IDs remain visible without fabricated dates/;
 assert.equal(excluded.test('performance-history.spec.ts:11:1 › legacy history IDs remain visible without fabricated dates'),true);
 assert.equal(excluded.test('performance-history.spec.ts:2:1 › repeated karaoke sessions create distinct history rows'),false);
 assert.equal(excluded.test('video-karaoke.spec.ts › legacy history IDs remain visible without fabricated dates'),false);
 assert.match(workflow,/e2e-diagnostics-shard-/);
 assert.doesNotMatch(workflow,/continue-on-error:.*SKIP_LEGACY_HISTORY_ONCE/);
});


test('headphone survey reference is a named full-scope interaction only',()=>{
 const script=readFileSync(new URL('../scripts/visual-baseline.sh',import.meta.url),'utf8');
 const inventory=readFileSync(new URL('../scripts/check-visual-inventory.mjs',import.meta.url),'utf8');
 assert.match(script,/\[\[ "\$story" == RecordingHeadphoneSurveyOpen \]\]/);
 assert.match(script,/interaction_pattern='recording survey open state\$'/);
 assert.match(script,/allowed\+=\("visual-baselines\/storybook\.spec\.ts\/headphone-survey-open\.png"\)/);
 assert.match(inventory,/name==='RecordingHeadphoneSurveyOpen'.*VISUAL_SCOPE==='profile'.*allowed\.add\('headphone-survey-open\.png'\)/);
 assert.match(script,/diff -u "\$manifest" "\$protected_after"/);
 assert.match(script,/npm run test:visual\n/);
 assert.equal(classify(['scripts/visual-baseline.sh','tests/visual/storybook.spec.ts']),'full');
});
