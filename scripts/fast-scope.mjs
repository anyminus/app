// Fail-closed, source-level proof. No commit marker or path alone grants a fast scope.
// Known source tokens must be the ONLY runtime changes; no shared CSS, imports,
// translations, persistence, routing, API, recording or dependency changes qualify.
const plans={
 'src/SongEndPanel.tsx':{mode:'ultra',tests:['player-layout','accessibility-quality','promo','viral-share'],icons:['Play','Share2','Search']},
 'src/LyricsRequestAction.tsx':{mode:'ultra',tests:['api','accessibility-quality'],icons:['Bell','Check']},
 'src/LyricsPreparationStatus.tsx':{mode:'ultra',tests:['api','accessibility-quality'],icons:['Bell','RefreshCw']},
 'src/HomeCatalogEnd.tsx':{mode:'smart',tests:['api','app','home-shortcut','edge-back']},
 'src/App.tsx':{mode:'smart',tests:['search-history','artist-popular','edge-back','original-player','api','telegram-back-reload','navigation-layout','player-layout','profile-identity','home-shortcut','accessibility-quality']}
};
const testsFor=p=>p.tests.map(n=>'tests/e2e/'+n+'.spec.ts');
function normalizeIcons(source,icons){
 const re=new RegExp('<(?:'+icons.join('|')+') size=\\{(\\d+)\\}', 'g');
 return source.replace(re,(all,n)=>{if(Number(n)<12||Number(n)>24)throw Error('Icon size outside proven range');return all.replace('{'+n+'}','{ICON_SIZE}')});
}
function normalizeHome(source){
 const a=/bounds\.top<=window\.innerHeight\+(\d+)&&bounds\.bottom>=0/g,b=/rootMargin:'0px 0px (\d+)px 0px'/g;
 const x=[...source.matchAll(a)],y=[...source.matchAll(b)];
 if(x.length!==1||y.length!==1||x[0][1]!==y[0][1]||Number(x[0][1])>300)throw Error('Unproven home prefetch threshold');
 return source.replace(a,'bounds.top<=window.innerHeight+THRESHOLD&&bounds.bottom>=0').replace(b,"rootMargin:'0px 0px THRESHOLDpx 0px'");
}
function normalizeSearch(source){
 const variants=[
 " useLayoutEffect(()=>{if(route.page==='search')focusSearch()},[route.page]);",
 " // Search is transient to its page; keep submitted history and route ancestry independently.\n useLayoutEffect(()=>{if(route.page==='search')focusSearch();else setQuery('')},[route.page,setQuery]);"
 ];
 const matches=variants.filter(x=>source.split(x).length===2);
 if(matches.length!==1)throw Error('Unproven search effect');
 return source.replace(matches[0],' /* SEARCH_LIFECYCLE */');
}
// Explicit feature/selector ownership. Shared or unknown CSS remains full.
// Compare all non-local bytes; never infer a fast scope from .css alone.
const localCss=new Map([
 ['.karaoke-transport .play-main:not(.video-record-main)','transport'],
 ['.karaoke-transport .play-main:not(.video-record-main)>svg','transport'],
 ['.player-coach-dots i','coach'],
 ['.player-coach-dots i.active','coach'],
 ['.player-coach-panel strong','coach'],
 ['.player-coach-panel p','coach'],
 ['.player-coach-actions button.player-coach-next','coach'],
 ['.player-coach-help,.karaoke-screen>.karaoke-report-action','coach'],
 ['.player-coach-help','coach'],
 ['.karaoke-screen>.karaoke-report-action','coach']
]);
const cssTests={transport:['player-layout','accessibility-quality'],coach:['player-layout','accessibility-quality','karaoke-feedback']};
const ownCss=new Map([
 ['src/lyrics-quality-feedback.css',['karaoke-feedback','player-layout','accessibility-quality','api','lrc-recheck']]
]);
const px=/^(?:0|\d{1,2}(?:\.\d{1,2})?px|var\(--am-(?:space-[1-6]|radius-(?:sm|md|lg|full)|font-(?:body|secondary|section))\))$/;
const color=/^(?:transparent|currentColor|#[0-9a-fA-F]{3,8}|var\(--(?:accent|muted|text|on|raised|border|base|card)\))$/;
function safeDeclaration(d,group){
 const m=/^\s*([a-z-]+)\s*:\s*([^:;]+?)\s*$/.exec(d);if(!m)return false;
 const [,p,v]=m;
 if(['margin','padding','padding-inline','padding-block','margin-inline','margin-block','gap','row-gap','column-gap','border-radius'].includes(p))return v.split(/ +/).length<=4&&v.split(/ +/).every(x=>px.test(x)||(p==='border-radius'&&x==='999px'));
 if(['width','height','min-width','min-height','max-width','max-height','font-size'].includes(p))return px.test(v);
 if(['color','background','background-color','border-color'].includes(p))return color.test(v);
 if(p==='line-height')return /^(?:1(?:\.\d{1,2})?|2)$/.test(v);
 if(p==='font-weight')return /^(?:[4-8]00|550|650|750)$/.test(v);
 if(p==='overflow-wrap')return v==='anywhere';
 if(p==='box-shadow')return v==='none';
 if(p==='display')return /^(?:flex|grid|block)$/.test(v);
 if(['appearance','-webkit-appearance','flex'].includes(p))return group==='transport'&&v==='none';
 if(['align-items','justify-content','place-items'].includes(p))return v==='center';
 return false;
}
function cssRule(line,path){
 const m=/^\s*([^{}]+)\{([^{}]+)\}\s*$/.exec(line);if(!m)return null;
 const selector=m[1].trim();
 const group=path==='src/styles.css'?localCss.get(selector):
  ownCss.has(path)&&/^\.karaoke-feedback-[a-z-]+(?:[ >.]?[a-zA-Z0-9_.-]+)*$/.test(selector)?'feedback':null;
 if(!group)return null;
 const ds=m[2].split(';');if(ds.at(-1)==='')ds.pop();
 return ds.length&&ds.every(d=>safeDeclaration(d,group))?group:null;
}
function partitionCss(source,path){
 const rest=[],rules=[];
 let depth=0,comment=false,quote='';
 for(const line of source.split('\n')){
  const top=depth===0&&!comment&&!quote;
  const group=top?cssRule(line,path):null;
  if(group)rules.push({anchor:rest.length,group,line});
  else if(!(top&&path==='src/styles.css'&&line.trim()==='/* Center the SVG independently of native button insets, including iOS WebKit. */'))rest.push(line);
  for(let i=0;i<line.length;i++){
   const c=line[i],n=line[i+1];
   if(comment){if(c==='*'&&n==='/'){comment=false;i++;}continue;}
   if(c==='\\'){i++;continue;}
   if(quote){if(c===quote)quote='';continue;}
   if(c==='/'&&n==='*'){comment=true;i++;continue;}
   if(c==='"'||c==="'"){quote=c;continue;}
   if(c==='{')depth++;
   if(c==='}'&&--depth<0)throw Error('unbalanced CSS');
  }
 }
 if(depth||comment||quote)throw Error('unbalanced CSS');
 return {rest:rest.join('\n'),rules};
}
function proveLocalCss(sources,read){
 const names=new Set();
 for(const path of sources){
  if(path!=='src/styles.css'&&!ownCss.has(path))return null;
  const a=partitionCss(read('base',path),path),b=partitionCss(read('head',path),path);
  if(a.rest!==b.rest||JSON.stringify(a.rules)===JSON.stringify(b.rules))return null;
  // Include all eligible selectors in the changed stylesheet; this also covers
  // interactions between overlapping local rules and changed cascade order.
  for(const r of [...a.rules,...b.rules])for(const n of (r.group==='feedback'?ownCss.get(path):cssTests[r.group]))names.add(n);
 }
 return names.size?{mode:'ultra',tests:[...names].map(n=>'tests/e2e/'+n+'.spec.ts'),feature:'local CSS'}:null;
}
// These leaf modules have explicit feature regression ownership. Runtime
// changes remain Smart (unit + targeted E2E), not decorative Ultra Fast.
// Shared app entrypoints, audio/video, auth, API, storage and dependencies
// are deliberately absent.
const featureTests=new Map([
 ['src/PlayerCoach.tsx',['player-layout','accessibility-quality','karaoke-feedback']],
 ['src/KaraokeFeedback.tsx',['karaoke-feedback','player-layout','accessibility-quality','api']],
 ['src/LyricsQualityFeedback.tsx',['api','lrc-recheck','player-layout','accessibility-quality']],
 ['src/AvatarCropEditor.tsx',['profile-identity','accessibility-quality']],
 ['src/ProfileIdentityEditor.tsx',['profile-identity','accessibility-quality']]
]);
function appendedTest(old,next){
 if(!next.startsWith(old))return false;
 const added=next.slice(old.length).trim();
 return /^(?:test\(|for\s*\(const width of \[320,390\]\)\{)/.test(added)
  &&!/\btest\.(?:skip|only|fixme|describe|beforeAll|beforeEach|afterAll|afterEach|fail)\b/.test(added);
}
function proveFeature(paths,read){
 const sources=paths.filter(p=>p.startsWith('src/'));
 if(!sources.length)return null;
 let proof=proveLocalCss(sources,read);
 if(!proof&&sources.every(p=>featureTests.has(p))){
  const tests=new Set();
  for(const p of sources){
   const a=read('base',p),b=read('head',p);
   if(!a||!b||a===b)return null;
   // Imports and external dependencies may not change under this proof.
   const imports=s=>s.split('\n').filter(l=>/^\s*(?:import|export)\b/.test(l)).join('\n');
   if(imports(a)!==imports(b)||/\b(?:fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|eval|Function)\b/.test(b))return null;
   for(const n of featureTests.get(p))tests.add('tests/e2e/'+n+'.spec.ts');
  }
  proof={mode:'smart',tests:[...tests],feature:'mapped isolated feature'};
 }
 if(!proof)return null;
 for(const p of paths.filter(p=>!sources.includes(p))){
  if(!proof.tests.includes(p)||!appendedTest(read('base',p),read('head',p)))return null;
 }
 return proof;
}

export function proveFastScope({paths,read,docs}){
 try{
  const changed=paths.filter(p=>!docs.has(p));
  const feature=proveFeature(changed,read);if(feature)return feature;
  const sources=changed.filter(p=>p.startsWith('src/'));
  if(sources.length!==1||!Object.hasOwn(plans,sources[0]))return null;
  const path=sources[0],plan=plans[path],tests=testsFor(plan);
  if(changed.some(p=>p!==path&&!tests.includes(p)))return null;
  const before=read('base',path),after=read('head',path);
  if(before===after)return null;
  const normalize=plan.icons?s=>normalizeIcons(s,plan.icons):path==='src/HomeCatalogEnd.tsx'?normalizeHome:normalizeSearch;
  if(normalize(before)!==normalize(after))return null;
  // Existing assertions may not be removed or rewritten in fast mode.
  // A changed existing test requires full CI; appended standalone cases are allowed.
  for(const test of changed.filter(p=>p!==path)){
   const old=read('base',test),next=read('head',test);
   const added=next.slice(old.length).trim();
   if(!next.startsWith(old)||!/^test\(/.test(added)||/\btest\.(?:skip|only|fixme|describe|beforeAll|beforeEach|afterAll|afterEach)\b/.test(added))return null;
  }
  return {mode:plan.mode,tests,feature:path};
 }catch{return null}
}
export function verifiedFullJobs(jobs){
 const passed=name=>jobs.filter(j=>j.name===name).length===1&&jobs.some(j=>j.name===name&&j.conclusion==='success');
 const shards=jobs.filter(j=>/^build \/ E2E shard [1-9]\d*\/[1-9]\d*$/.test(j.name));
 const count=Number(shards[0]?.name.split('/').at(-1));
 return [2,4].includes(count)&&shards.length===count&&Array.from({length:count},(_,i)=>'build / E2E shard '+(i+1)+'/'+count).every(passed)
 &&['scope','prepare','Verify architecture presentation','Application UI matrix / optional Storybook','Package full Pages candidate (not deploy)','assemble','deploy'].every(passed)
 &&(count===2?(!jobs.some(j=>j.name==='Production smoke')||passed('Production smoke')):passed('Production smoke'));
}
export function verifiedFastJobs(jobs){
 const passed=name=>jobs.filter(j=>j.name===name).length===1&&jobs.some(j=>j.name===name&&j.conclusion==='success');
 return ['scope','prepare','Package full Pages candidate (not deploy)','assemble','deploy','Production smoke'].every(passed)
 &&jobs.some(j=>j.name==='prepare'&&j.steps?.some(s=>s.name==='Targeted E2E on the exact built artifact'&&s.conclusion==='success'))
 &&jobs.some(j=>j.name==='Application UI matrix / optional Storybook'&&j.conclusion==='skipped');
}
