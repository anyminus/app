import {parseRoute} from './model.mjs';
const roots=['home','search','favorites','profile','playlists'];
const rootHash=tab=>'#/'+tab;
const clean=hash=>typeof hash==='string'&&hash.startsWith('#/')?hash:'#/home';
const playback=hash=>['track','player','prepare'].includes(parseRoute(hash).page);
const entry=(hash,detail=false)=>({hash,detail});
const playerEntry=e=>playback(e.hash)&&!e.detail;
function owner(hash,fallback='home'){
 const page=parseRoute(hash).page;
 if(page==='live')return 'home';
 if(roots.includes(page))return page;
 if(['settings','history','karaoke-notifications','lyrics-notifications'].includes(page))return 'profile';
 if(page==='playlist')return 'playlists';
 return fallback;
}
export function createTabHistory(initialHash,restored=null){
 let current=clean(initialHash),active=owner(current);
 const stacks=Object.fromEntries(roots.map(tab=>[tab,[entry(rootHash(tab))]]));
 if(current!==rootHash(active))stacks[active].push(entry(current));
 // Restore only the current tab's bounded route chain, and only for the
 // exact current hash. Cold links and malformed snapshots keep the fallback.
 if(restored&&restored.current===current&&roots.includes(restored.active)){
  const s=restored.stack;
  if(Array.isArray(s)&&s.length>=1&&s.length<=24&&s[0]===rootHash(restored.active)&&s.at(-1)===current&&s.every(h=>typeof h==='string'&&h.startsWith('#/')&&h.length<=8192)&&s.slice(1).every(h=>!roots.includes(parseRoute(h).page)&&owner(h,restored.active)===restored.active)){
   const details=Array.isArray(restored.details)?new Set(restored.details.filter(i=>Number.isInteger(i)&&i>0&&i<s.length&&playback(s[i]))):new Set();
   active=restored.active;stacks[active]=s.map((h,i)=>entry(h,details.has(i)));
  }
 }
 function trim(){
  const s=stacks[active];
  while(s.length>24){
   // Preserve the last non-player page even for a very long player chain.
   let origin=s.length-1;while(origin>0&&playerEntry(s[origin]))origin--;
   s.splice(origin===1?2:1,1);
  }
 }
 function leave(){
  const s=stacks[active];
  // Never reopen a playback route by switching tabs.
  while(s.length>1&&playback(s.at(-1).hash))s.pop();
 }
 return {
  get active(){return active},
  get current(){return current},
  snapshot(){
   const s=stacks[active],details=s.flatMap((e,i)=>e.detail?[i]:[]);
   return {current,active,stack:s.map(e=>e.hash),...(details.length?{details}:{})};
  },
  // Track routes host both karaoke and ordinary song details. Record the
  // actual departing screen, not an assumption based on the hash alone.
  markCurrentDetail(detail){
   const e=stacks[active].at(-1);if(e&&e.hash===current&&playback(e.hash))e.detail=detail===true;
  },
  peek(){const s=stacks[active];return s.at(-2)?.hash??'#/home'},
  push(hash){
   const next=clean(hash);if(next===current)return current;
   const page=parseRoute(next).page;
   if(roots.includes(page)||page==='live'){
    const tab=owner(next);if(tab!==active)leave();
    active=tab;stacks[active]=[entry(rootHash(active))];if(next!==rootHash(active))stacks[active].push(entry(next));
   }else {
    const tab=owner(next,active);if(tab!==active){leave();active=tab}
    const s=stacks[active];if(s.at(-1)?.hash!==next)s.push(entry(next));trim();
   }
   current=next;return current;
  },
  select(tab){
   if(!roots.includes(tab))return current;
   if(tab===active)stacks[tab]=[entry(rootHash(tab))];
   else{leave();active=tab}
   current=stacks[active].at(-1)?.hash??rootHash(active);return current;
  },
  backFromPlayer(){
   const s=stacks[active];
   if(!playback(current))return this.back();
   // Exit the whole consecutive player chain, never the preceding page.
   if(s.length>1)s.pop();
   while(s.length>1&&playerEntry(s.at(-1)))s.pop();
   current=s.at(-1)?.hash??rootHash(active);return current;
  },
  back(){
   const s=stacks[active];
   if(s.length>1){s.pop();current=s.at(-1)?.hash??rootHash(active)}
   else{active='home';stacks.home=[entry('#/home')];current='#/home'}
   return current;
  },
  sync(hash){
   const next=clean(hash);if(next===current)return;
   const page=parseRoute(next).page;
   if(roots.includes(page)||page==='live'){this.push(next);return}
   const candidates=[active,...roots.filter(t=>t!==active)];
   const tab=candidates.find(t=>stacks[t].some(e=>e.hash===next));
   if(tab){active=tab;const s=stacks[tab];s.splice(s.map(e=>e.hash).lastIndexOf(next)+1);current=next}
   else this.push(next);
  }
 };
}
