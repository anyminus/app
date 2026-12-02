import test from 'node:test';
import assert from 'node:assert/strict';
import {classify} from '../scripts/ci-scope.mjs';
test('isolated docs and architecture changes select only relevant checks',()=>{
 assert.equal(classify(['docs/architecture.md','CHANGELOG.md']),'docs');
 assert.equal(classify(['public/architecture/index.html','docs/design-roadmap.md']),'architecture');
 assert.equal(classify(['scripts/build-architecture.mjs','tests/e2e/architecture.spec.ts']),'architecture');
});
test('mixed, shared, release and unknown changes always retain full checks',()=>{
 for(const path of ['src/App.tsx','package.json','package-lock.json','public/icons/logo-v1.2.svg','.github/workflows/pages.yml','scripts/ci-scope.mjs','docs/releases/v0.8.5.md','stories/DesignSystem.stories.tsx','tests/visual/matrix.spec.ts','unknown'])assert.equal(classify(['public/architecture/index.html',path]),'full',path);
});
