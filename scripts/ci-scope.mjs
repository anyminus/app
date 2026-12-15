import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {proveFastScope,verifiedFullJobs,verifiedFastJobs} from './fast-scope.mjs';

// Only explicitly isolated paths qualify. Unknown paths, CI, dependencies,
// app code, shared assets and releases always select full verification.
const docs = new Set(['AGENTS.md','CHANGELOG.md','docs/architecture.md','docs/design-roadmap.md','docs/design-system.md','docs/pages-previews.md','docs/ui-quality.md','docs/ci-policy.md','docs/evidence-policy.md','docs/product-ux-review.md']);
const architecture = new Set(['scripts/build-architecture.mjs','tests/e2e/architecture.spec.ts','stories/Architecture.stories.tsx']);
export function classify(paths) {
  let mode = 'docs';
  for (const path of paths) {
    if (docs.has(path)) continue;
    const next=architecture.has(path)||path.startsWith('public/architecture/')?'architecture':path.startsWith('public/panel/')?'panel':'full';
    if(next==='full'||(mode!=='docs'&&mode!==next))return 'full';
    mode=next;
  }
  return mode;
}
// One narrowly scoped workflow migration: explicit bootstrap marker and
// exact policy-file allowlist. No application, dependencies or shared assets.
const panelBootstrap=new Set(['scripts/ci-scope.mjs','tests/ci-scope.test.mjs','.github/workflows/pages.yml','scripts/assemble-panel-pages.py','tests/test_panel_pages.py','docs/ci-policy.md']);
export function isPanelBootstrap(paths,message){
  return /^Panel-Publication-Bootstrap: 1$/m.test(message)&&paths.length===panelBootstrap.size&&paths.every(p=>panelBootstrap.has(p));
}
// An explicit preview-only scope cannot include application source or dependencies.
const tabletBootstrap=new Set([".github/workflows/pages.yml","scripts/ci-scope.mjs","tests/ci-scope.test.mjs","docs/pages-previews.md","docs/ci-policy.md","AGENTS.md","scripts/assemble-tablet-pages.py","tablet-preview.json"]);
const tabletRevisionUpdate=new Set(['tablet-preview.json','docs/pages-previews.md','docs/ci-policy.md','AGENTS.md']);
export function isTabletPublication(paths,message){
 if(!/^Tablet-Preview-Publication: 1$/m.test(message)||!paths.includes('tablet-preview.json'))return false;
 return (paths.length===tabletBootstrap.size&&paths.every(p=>tabletBootstrap.has(p)))||paths.every(p=>tabletRevisionUpdate.has(p));
}
const command = (cmd,args) => execFileSync(cmd,args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const git = (...args) => command('git',args);
// A docs-only push does not publish. Cross it only when its job record and
// the actual diff to its predecessor both prove that application inputs stayed put.
export function previousPublication(runs,before,jobs,diff){
 for(let i=0;i<runs.length;i++){
  const run=runs[i];
  if(!run||run.head_sha!==before||!/^[a-f0-9]{40}$/.test(before)||run.conclusion!=='success')return null;
  const list=jobs(run);
  if(verifiedFullJobs(list)||verifiedFastJobs(list))return run;
  const next=runs[i+1];
  if(run.event!=='push'||run.head_branch!=='main'||!next||!/^[a-f0-9]{40}$/.test(next.head_sha)
    ||list.filter(j=>j.name==='scope'&&j.conclusion==='success').length!==1
    ||!['prepare','deploy'].every(name=>list.some(j=>j.name===name&&j.conclusion==='skipped'))
    ||list.some(j=>j.name!=='scope'&&j.conclusion!=='skipped'))return null;
  const paths=diff(next.head_sha,before);
  if(!paths.length||classify(paths)!=='docs')return null;
  before=next.head_sha;
 }
 return null;
}
function trustedFastBase(env){
 const repo=env.GITHUB_REPOSITORY;
 const workflow=command('gh',['api',`repos/${repo}/actions/runs/${env.GITHUB_RUN_ID}`,'--jq','.workflow_id']);
 const runs=JSON.parse(command('gh',['api',`repos/${repo}/actions/workflows/${workflow}/runs?branch=main&status=completed&per_page=20`])).workflow_runs;
 const earlier=runs.filter(r=>r.run_number<Number(env.GITHUB_RUN_NUMBER)).sort((a,b)=>b.run_number-a.run_number);
 const cache=new Map();
 const jobs=r=>{
  if(!cache.has(r.id))cache.set(r.id,JSON.parse(command('gh',['api',`repos/${repo}/actions/runs/${r.id}/attempts/${r.run_attempt}/jobs?per_page=100`])).jobs);
  return cache.get(r.id);
 };
 const previous=previousPublication(earlier,env.PUSH_BEFORE,jobs,(from,to)=>{
  git('merge-base','--is-ancestor',from,to);
  return changedPaths(from,to);
 });
 if(!previous)return null;
 const artifacts=JSON.parse(command('gh',['api',`repos/${repo}/actions/runs/${previous.id}/artifacts?per_page=100`])).artifacts;
 if(!artifacts.some(a=>a.name==='github-pages'&&!a.expired))return null;
 for(const r of runs.filter(r=>r.conclusion==='success'&&r.run_number<=previous.run_number).sort((a,b)=>b.run_number-a.run_number)){
  if(!/^[a-f0-9]{40}$/.test(r.head_sha))continue;
  if(!verifiedFullJobs(jobs(r)))continue;
  git('merge-base','--is-ancestor',r.head_sha,'HEAD');
  git('merge-base','--is-ancestor',r.head_sha,env.PUSH_BEFORE);
  return {sha:r.head_sha,id:r.id};
 }
 return null;
}
const changedPaths=(base,to='HEAD')=>execFileSync('git',['diff','--no-renames','--name-only','-z',base,to],{encoding:'utf8',maxBuffer:32*1024*1024}).split('\0').filter(Boolean);
function validateDemoInputs(env) {
  if(env.DEMO_ONLY==='true'&&(env.ARCHITECTURE_ONLY==='true'||env.PANEL_ONLY==='true'||env.PUBLISH_RELEASE==='true'||env.APPROVE_VISUAL_BASELINE==='true'))throw Error('Conflicting demo publication inputs');
}
export function select(env=process.env) {
  validateDemoInputs(env);
  if(env.GITHUB_REF==='refs/heads/main'&&((env.GITHUB_EVENT_NAME==='workflow_dispatch'&&env.DEMO_ONLY==='true')||(env.GITHUB_EVENT_NAME==='workflow_run'&&env.DEMO_TRIGGER==='true')))return {mode:'demo',reason:'isolated demo-only publication; preserve deployed site'};
  if(env.ARCHITECTURE_ONLY==='true'&&env.PANEL_ONLY==='true')throw Error('Conflicting isolated publication inputs');
  if(env.GITHUB_EVENT_NAME==='workflow_dispatch' && env.GITHUB_REF==='refs/heads/main' && (env.ARCHITECTURE_ONLY==='true'||env.PANEL_ONLY==='true')) {
    if(env.PUBLISH_RELEASE==='true'||env.APPROVE_VISUAL_BASELINE==='true')throw Error('Isolated publication cannot approve a release or baseline');
    const mode=env.PANEL_ONLY==='true'?'panel':'architecture';
    return {mode,reason:'explicit '+mode+'-only publication; deployed app preserved'};
  }
  if (!['push','pull_request'].includes(env.GITHUB_EVENT_NAME)) return {mode:'full',reason:'manual or integration trigger'};
  const message=git('log','-1','--format=%B');
  if (/^(Release-Approved|Release-Notes-Approved|Visual-Baseline-Bootstrap):/m.test(message)) return {mode:'full',reason:'release or baseline instruction'};
  const visualUpdate=/^Visual-Update:/m.test(message);
  if(visualUpdate&&(env.GITHUB_EVENT_NAME!=='push'||env.GITHUB_REF!=='refs/heads/main'))return {mode:'full',reason:'baseline instruction'};
  // A standalone architecture push may be published even when an earlier
  // application change remains unverified. It cannot replace application bytes.
  if(!visualUpdate&&env.GITHUB_EVENT_NAME==='push' && env.GITHUB_REF==='refs/heads/main' && /^[a-f0-9]{40}$/.test(env.PUSH_BEFORE||'')){
    try {
      git('merge-base','--is-ancestor',env.PUSH_BEFORE,'HEAD');
      const immediate=changedPaths(env.PUSH_BEFORE);
      const mode=classify(immediate);
      if(mode==='docs')return {mode,reason:'documentation only; no application build or deployment',paths:immediate};
      if(mode==='architecture'||mode==='panel')return {mode,reason:'isolated '+mode+' push; preserve deployed app',paths:immediate};
      if(isTabletPublication(immediate,message))return {mode:'tablet',reason:'owner-authorized isolated tablet preview; preserve deployed app',paths:immediate};
      if(isPanelBootstrap(immediate,message))return {mode:'panel',reason:'explicit panel publication bootstrap; preserve deployed app',paths:immediate};
    } catch {}
  }
  if(!visualUpdate&&env.GITHUB_EVENT_NAME==='push'&&env.GITHUB_REF==='refs/heads/main'&&/^[a-f0-9]{40}$/.test(env.PUSH_BEFORE||'')){
    try {
      git('merge-base','--is-ancestor',env.PUSH_BEFORE,'HEAD');
      const immediate=changedPaths(env.PUSH_BEFORE);
      const immediateProof=proveFastScope({paths:immediate,docs,read:(rev,path)=>git('show',(rev==='base'?env.PUSH_BEFORE:'HEAD')+':'+path)});
      const trusted=immediateProof?trustedFastBase(env):null;
      if(trusted){
        const paths=changedPaths(trusted.sha);
        const proof=proveFastScope({paths,docs,read:(rev,path)=>git('show',(rev==='base'?trusted.sha:'HEAD')+':'+path)});
        if(proof)return {...proof,paths,base:trusted.sha,reason:'proven '+proof.feature+' against fully verified production '+trusted.sha};
      }
    } catch(error){console.warn('Fast scope proof unavailable: '+String(error));}
  }
  if(env.GITHUB_EVENT_NAME==='pull_request'&&/^[a-f0-9]{40}$/.test(env.PR_BASE||'')){
    const paths=changedPaths(env.PR_BASE);
    if(!visualUpdate){
      const mode=classify(paths);
      if(mode!=='full')return {mode,paths,base:env.PR_BASE,reason:'isolated PR scope'};
      const proof=proveFastScope({paths,docs,read:(rev,path)=>git('show',(rev==='base'?env.PR_BASE:'HEAD')+':'+path)});
      if(proof)return {...proof,paths,base:env.PR_BASE,reason:'mapped PR scope; main still requires production ancestry proof'};
    }
    return {mode:'full',paths,base:env.PR_BASE,reason:'mixed, shared, critical or unknown PR'};
  }
  return {mode:'full',reason:'no scoped proof; functional safety fallback'};
}
// The pause is explicit, never equivalent to verified visual coverage.
export function effectiveVisualScope(result,env=process.env,message=''){
  if(env.PUBLISH_RELEASE==='true'||env.APPROVE_VISUAL_BASELINE==='true'||/^(Release-Approved|Release-Notes-Approved|Visual-Baseline-Bootstrap):/m.test(message))return 'full';
  return 'paused';
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  validateDemoInputs(process.env);
  if((process.env.ARCHITECTURE_ONLY==='true'&&process.env.PANEL_ONLY==='true')||((process.env.ARCHITECTURE_ONLY==='true'||process.env.PANEL_ONLY==='true')&&(process.env.PUBLISH_RELEASE==='true'||process.env.APPROVE_VISUAL_BASELINE==='true')))throw Error('Conflicting publication inputs');
  let result;
  try { result=select(); } catch(error) { result={mode:'full',reason:'scope evidence unavailable; fail closed'}; console.warn(String(error)); }
  const visualScope=effectiveVisualScope(result,process.env,git('log','-1','--format=%B'));
  console.log(JSON.stringify({...result,visualScope},null,2));
  appendFileSync(process.env.GITHUB_OUTPUT,`mode=${result.mode}\nvisual_scope=${visualScope}\nvisual_reference=${result.reference||''}\nvisual_base=${result.base||''}\nfast_tests=${(result.tests||[]).join(' ')}\n`);
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,`### Verification scope: ${result.mode}\n${result.reason}\n`);
}
