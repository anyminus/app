import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {classify,select,isPanelBootstrap} from '../scripts/ci-scope.mjs';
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
