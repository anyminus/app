import test from 'node:test';
import assert from 'node:assert/strict';
import {proveFastScope,verifiedFullJobs,verifiedFastJobs} from '../scripts/fast-scope.mjs';
const docs=new Set(['CHANGELOG.md']);
const path='src/SongEndPanel.tsx',base='return <Play size={18} fill="currentColor"/>;',head=base.replace('18','20');
const check=(paths=[path],a=base,b=head)=>proveFastScope({paths,docs,read:(rev,p)=>p===path?(rev==='base'?a:b):rev==='base'?'test("old",()=>{});':'test("old",()=>{});\ntest("new",()=>{});'});
test('only bounded local icon changes select ultra; unknown and mixed inputs fail closed',()=>{
 assert.equal(check()?.mode,'ultra');
 assert.equal(check([path,'CHANGELOG.md','tests/e2e/player-layout.spec.ts'])?.mode,'ultra');
 for(const extra of ['src/App.tsx','src/styles.css','src/i18n.mjs','package.json','.github/workflows/pages.yml','tests/e2e/audio.spec.ts'])assert.equal(check([path,extra]),null);
 for(const b of [head+'\ncall()',head.replace('20','99'),head.replace('currentColor','red'),base])assert.equal(check([path],base,b),null);
 assert.equal(proveFastScope({paths:[path,'tests/e2e/player-layout.spec.ts'],docs,read:(rev,p)=>p===path?(rev==='base'?base:head):rev==='base'?'test("old",()=>{});':'test("changed",()=>{});'}),null);
});
test('smart proves only matching home thresholds and exact search lifecycle',()=>{
 const home='src/HomeCatalogEnd.tsx',a="if(bounds.top<=window.innerHeight+120&&bounds.bottom>=0)onReach();rootMargin:'0px 0px 120px 0px'";
 const prove=(p,a,b)=>proveFastScope({paths:[p],docs,read:r=>r==='base'?a:b});
 assert.equal(prove(home,a,a.replaceAll('120','180'))?.mode,'smart');
 assert.equal(prove(home,a,a.replace('120','180')),null);
 assert.equal(prove(home,a,a.replaceAll('120','500')),null);
 const before=" useLayoutEffect(()=>{if(route.page==='search')focusSearch()},[route.page]);";
 const after=" // Search is transient to its page; keep submitted history and route ancestry independently.\n useLayoutEffect(()=>{if(route.page==='search')focusSearch();else setQuery('')},[route.page,setQuery]);";
 assert.equal(prove('src/App.tsx',before,after)?.mode,'smart');
 assert.equal(prove('src/App.tsx',before,after+'\nchangeRoute()'),null);
});
test('production baseline requires all exact gates and deploy, never just a green workflow',()=>{
 const names=['scope','prepare','Verify architecture presentation','Application UI matrix / optional Storybook','Package full Pages candidate (not deploy)','assemble','deploy','build / E2E shard 1/2','build / E2E shard 2/2'];
 const jobs=names.map(name=>({name,conclusion:'success'}));
 assert.equal(verifiedFullJobs(jobs),true);
 for(const name of names)assert.equal(verifiedFullJobs(jobs.filter(j=>j.name!==name)),false,name);
 assert.equal(verifiedFullJobs([...jobs,{name:'Production smoke',conclusion:'failure'}]),false);
 const four=jobs.filter(j=>!j.name.startsWith('build /')).concat([1,2,3,4].map(n=>({name:'build / E2E shard '+n+'/4',conclusion:'success'})),[{name:'Production smoke',conclusion:'success'}]);
 assert.equal(verifiedFullJobs(four),true);
 const fast=four.filter(j=>!j.name.startsWith('build /')).map(j=>j.name==='Application UI matrix / optional Storybook'?{...j,conclusion:'skipped'}:j.name==='prepare'?{...j,steps:[{name:'Targeted E2E on the exact built artifact',conclusion:'success'}]}:j);
 assert.equal(verifiedFastJobs(fast),true);assert.equal(verifiedFullJobs(fast),false);
 assert.equal(verifiedFastJobs(fast.filter(j=>j.name!=='Production smoke')),false);
 assert.equal(verifiedFastJobs(fast.map(j=>j.name==='prepare'?{...j,steps:[]}:j)),false);
 assert.equal(verifiedFullJobs(four.filter(j=>j.name!=='Production smoke')),false);
});

test('local CSS uses targeted verification, never blanket stylesheet or server exemptions',()=>{
 const p='src/styles.css',a='.shared{display:flex}\n.karaoke-transport .play-main{width:50px;height:50px;flex:none}\n.karaoke-dock .mixer{gap:4px}';
 const b=a.replace('\n.karaoke-dock','\n/* Center the SVG independently of native button insets, including iOS WebKit. */\n.karaoke-transport .play-main:not(.video-record-main){-webkit-appearance:none;appearance:none;padding:0;display:flex;align-items:center;justify-content:center}\n.karaoke-transport .play-main:not(.video-record-main)>svg{display:block;flex:none;margin:0}\n.karaoke-dock');
 const prove=(next,paths=[p],read=(r)=>r==='base'?a:next)=>proveFastScope({paths,docs,read});
 assert.equal(prove(b)?.mode,'ultra');
 assert.ok(prove(b).tests.includes('tests/e2e/player-layout.spec.ts'));
 for(const next of [b.replace('.shared{display:flex}','.shared{display:none}'),b.replace('padding:0','pointer-events:none'),b.replace('padding:0','padding:999px'),b.replace('>svg{','>svg,input{'),b.replace('margin:0','margin:0;background:url(x)'),b.replace('display:block','display:none')])assert.equal(prove(next),null);
 assert.equal(prove(b,[p,'src/api.mjs']),null);
 assert.equal(prove(b,[p,'src/videoOverlay.ts']),null);
 const t='tests/e2e/player-layout.spec.ts';
 assert.equal(prove(b,[p,t],(r,path)=>path===p?(r==='base'?a:b):r==='base'?'test("old",()=>{});':'test("old",()=>{});\nfor(const width of [320,390]){\n test("new",()=>{});\n}').mode,'ultra');
 assert.equal(prove(b,[p,t],(r,path)=>path===p?(r==='base'?a:b):r==='base'?'test("old",()=>{});':'test("old",()=>{});\ntest.skip("new",()=>{});'),null);
 const feedback='src/lyrics-quality-feedback.css';
 assert.equal(proveFastScope({paths:[feedback],docs,read:r=>r==='base'?'.karaoke-feedback-success{margin:2px;color:var(--text)}':'.karaoke-feedback-success{margin:4px;color:var(--text)}'})?.mode,'ultra');
 assert.equal(proveFastScope({paths:[feedback],docs,read:r=>r==='base'?'.karaoke-feedback-reasons-wrap{visibility:hidden}':'.karaoke-feedback-reasons-wrap{visibility:visible}'}),null);
});
test('isolated feature Smart retains unit and feature tests; changed imports and critical paths stay full',()=>{
 const p='src/PlayerCoach.tsx',a='import React from "react";\nexport function Coach(){\n return <div>Before</div>;\n}',b=a.replace('Before','After');
 const prove=(next,paths=[p])=>proveFastScope({paths,docs,read:r=>r==='base'?a:next});
 assert.equal(prove(b)?.mode,'smart');
 assert.equal(prove(b.replace('"react"','"other"')),null);
 assert.equal(prove(b+'\nfetch("https://example.com")'),null);
 assert.equal(prove(b,[p,'src/LiveCatalog.tsx']),null);
});
