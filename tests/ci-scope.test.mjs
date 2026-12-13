import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {classify,select,isPanelBootstrap,isTabletPublication,effectiveVisualScope} from '../scripts/ci-scope.mjs';
test('isolated docs and architecture changes select only relevant checks',()=>{
 assert.equal(classify(['docs/architecture.md','CHANGELOG.md']),'docs');
 assert.equal(classify(['public/architecture/index.html','docs/design-roadmap.md']),'architecture');
 assert.equal(classify(['scripts/build-architecture.mjs','tests/e2e/architecture.spec.ts']),'architecture');
});
test('mixed, shared, release and unknown changes always retain full checks',()=>{
 for(const path of ['src/App.tsx','package.json','package-lock.json','vite.config.ts','public/icons/logo-v1.2.svg','.github/workflows/pages.yml','scripts/ci-scope.mjs','docs/releases/v0.8.5.md','stories/DesignSystem.stories.tsx','tests/visual/matrix.spec.ts','unknown'])assert.equal(classify(['public/architecture/index.html',path]),'full',path);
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

test('Storybook and screenshot rendering are absent from all CI routes, including releases',()=>{
 const result={mode:'full'},env={STORYBOOK_PAUSED:'true',GITHUB_EVENT_NAME:'push',GITHUB_REF:'refs/heads/main'};
 assert.equal(effectiveVisualScope(result,env),'paused');
 assert.equal(effectiveVisualScope(result,{...env,PUBLISH_RELEASE:'true'}),'full');
 assert.equal(effectiveVisualScope(result,{...env,APPROVE_VISUAL_BASELINE:'true'}),'full');
 assert.equal(effectiveVisualScope(result,env,'Release-Approved: 0.9.0'),'full');
 assert.equal(effectiveVisualScope(result,{...env,STORYBOOK_PAUSED:'false'}),'paused');
 const workflow=readFileSync(new URL('../.github/workflows/pages.yml',import.meta.url),'utf8');
 assert.doesNotMatch(workflow,/npm run build-storybook|visual-baseline\.sh|storybook_plan|npm run test:ui-contract/);
 assert.match(workflow,/run: npm run test:visual -- matrix\.spec\.ts --grep 'application matrix '/);
 assert.match(workflow,/visual_scope == 'full'\s+run: npm run test:visual -- matrix\.spec\.ts/);
 assert.match(workflow,/prepare:\s+needs: scope\s+if: needs\.scope\.outputs\.mode != 'docs'/);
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




test('matrix grep matches Playwright full titles, not only leaf test titles',()=>{
 const workflow=readFileSync(new URL('../.github/workflows/pages.yml',import.meta.url),'utf8');
 const filters=[...workflow.matchAll(/matrix\.spec\.ts --grep '([^']+)'/g)].map(m=>new RegExp(m[1]));
 assert.equal(filters.length,2);
 for(const re of filters){
  assert.ok(re.test('matrix.spec.ts application matrix ru'));
  assert.ok(!re.test('matrix.spec.ts extended application text scale matrix ru')||re.source.includes('text scale'));
 }
 const basic=filters.find(re=>re.source==='application matrix ');
 assert.ok(basic);
 assert.ok(!basic.test('matrix.spec.ts application text scale matrix ru'));
 assert.ok(!basic.test('matrix.spec.ts extended application text scale matrix ru'));
});


test('demo-only publication is isolated and conflicting inputs fail',()=>{
 const env={GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_REF:'refs/heads/main',DEMO_ONLY:'true'};
 assert.equal(select(env).mode,'demo');
 assert.throws(()=>select({...env,PANEL_ONLY:'true'}),/Conflicting/);
 assert.throws(()=>select({...env,PUBLISH_RELEASE:'true'}),/Conflicting/);
 assert.equal(select({GITHUB_EVENT_NAME:'workflow_run',GITHUB_REF:'refs/heads/main',DEMO_TRIGGER:'true'}).mode,'demo');
});

test('module workers retain code splitting required by the AAC encoder',()=>{
 const config=readFileSync(new URL('../vite.config.ts',import.meta.url),'utf8');
 assert.match(config,/worker\s*:\s*\{\s*format\s*:\s*['"]es['"]/);
 for(const path of ['storyCompression.ts','smartMastering.ts','faceMask.ts','NativeMix.ts']){
  const source=readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
  assert.match(source,/new Worker\(new URL\([^\n]+?,\s*import\.meta\.url\),\s*\{type:\s*['"]module['"]\}\)/,path);
 }
 assert.equal(classify(['vite.config.ts']),'full');
});

test('new template implementations and registries require full safety scope',()=>{
 for(const path of ['src/interface-templates/default/AppView.tsx','src/interface-templates/default/styles/index.css','src/interface-templates/registries/LiveCatalog.ts','src/interface-templates/experimental/VideoKaraokeView.tsx','src/interface-templates/liquid/styles/index.css','src/interface-templates/liquid/vendor/engine.ts'])assert.equal(classify([path]),'full',path);
});

test('Tablet publication is restricted to the exact bootstrap or explicit preview revision update',()=>{
 const paths=[".github/workflows/pages.yml","scripts/ci-scope.mjs","tests/ci-scope.test.mjs","docs/pages-previews.md","docs/ci-policy.md","AGENTS.md","scripts/assemble-tablet-pages.py","tablet-preview.json"];
 assert.equal(isTabletPublication(paths,'Tablet-Preview-Publication: 1'),true);
 assert.equal(isTabletPublication([...paths,'src/App.tsx'],'Tablet-Preview-Publication: 1'),false);
 assert.equal(isTabletPublication(paths.slice(1),'Tablet-Preview-Publication: 1'),false);
 assert.equal(isTabletPublication(['tablet-preview.json'],'Tablet-Preview-Publication: 1'),true);
 assert.equal(isTabletPublication(['tablet-preview.json'],'no marker'),false);
});
