import {parseRoute} from './model.mjs';
const roots=['home','search','favorites','profile','playlists'];
const rootHash=tab=>'#/'+tab;
const clean=hash=>typeof hash==='string'&&hash.startsWith('#/')?hash:'#/home';
const playback=hash=>['track','player','prepare'].includes(parseRoute(hash).page);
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
 const stacks=Object.fromEntries(roots.map(tab=>[tab,[rootHash(tab)]]));
 if(current!==rootHash(active))stacks[active].push(current);
 // Restore only the current tab's bounded route chain, and only for the
 // exact current hash. Cold links and malformed snapshots keep the fallback.
 if(restored&&restored.current===current&&roots.includes(restored.active)){
  const s=restored.stack;
  if(Array.isArray(s)&&s.length>=1&&s.length<=24&&s[0]===rootHash(restored.active)&&s.at(-1)===current&&s.every(h=>typeof h==='string'&&h.startsWith('#/')&&h.length<=8192)&&s.slice(1).every(h=>!roots.includes(parseRoute(h).page)&&owner(h,restored.active)===restored.active)){
   active=restored.active;stacks[active]=s.slice();
  }
 }
 function trim(){const s=stacks[active];if(s.length>24)s.splice(1,s.length-24)}
 function leave(){
  const s=stacks[active];
  // Never reopen a playback route by switching tabs.
  while(s.length>1&&playback(s.at(-1)))s.pop();
 }
 return {
  get active(){return active},
  get current(){return current},
  snapshot(){return {current,active,stack:stacks[active].slice()}},
  peek(){const s=stacks[active];return s.at(-2)??'#/home'},
  push(hash){
   const next=clean(hash);if(next===current)return current;
   const page=parseRoute(next).page;
   if(roots.includes(page)||page==='live'){
    const tab=owner(next);if(tab!==active)leave();
    active=tab;stacks[active]=[rootHash(active)];if(next!==rootHash(active))stacks[active].push(next);
   }else {
    const tab=owner(next,active);if(tab!==active){leave();active=tab}
    const s=stacks[active];if(s.at(-1)!==next)s.push(next);trim();
   }
   current=next;return current;
  },
  select(tab){
   if(!roots.includes(tab))return current;
   if(tab===active)stacks[tab]=[rootHash(tab)];
   else{leave();active=tab}
   current=stacks[active].at(-1)??rootHash(active);return current;
  },
  backToSearch(){
   leave();active='search';stacks.search=['#/search'];current='#/search';return current;
  },
  back(){
   const s=stacks[active];
   if(s.length>1){s.pop();current=s.at(-1)??rootHash(active)}
   else{active='home';stacks.home=['#/home'];current='#/home'}
   return current;
  },
  sync(hash){
   const next=clean(hash);if(next===current)return;
   const page=parseRoute(next).page;
   if(roots.includes(page)||page==='live'){this.push(next);return}
   const candidates=[active,...roots.filter(t=>t!==active)];
   const tab=candidates.find(t=>stacks[t].includes(next));
   if(tab){active=tab;const s=stacks[tab];s.splice(s.lastIndexOf(next)+1);current=next}
   else this.push(next);
  }
 };
}
