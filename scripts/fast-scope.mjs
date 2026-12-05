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
export function proveFastScope({paths,read,docs}){
 try{
  const changed=paths.filter(p=>!docs.has(p));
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
