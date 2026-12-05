// Conservative feature selection. Unknown inputs and changed shared code are full.
import {execFileSync} from 'node:child_process';
const unitOnly=new Set(['tests/model.test.mjs','tests/face-mask.test.mjs','tests/lyrics-comparison.test.mjs']);
const docsOnly=new Set(['AGENTS.md','CHANGELOG.md','docs/architecture.md','docs/design-roadmap.md','docs/design-system.md','docs/pages-previews.md','docs/ui-quality.md','docs/ci-policy.md','docs/product-ux-review.md']);
const profile=new Map([['src/AvatarCropEditor.tsx','AvatarCropEditor'],['src/ProfileIdentityEditor.tsx','ProfileIdentityEditor']]);
const knownConsumers=new Set(['src/App.tsx','src/AvatarCropEditor.tsx','src/ProfileIdentityEditor.tsx','stories/DesignSystem.stories.tsx']);
const profileStories=new Set(['ProfileScreen','ProfileWithoutUsername','ProfileCompactLight','ProfileTablet','ProfileSettings','ProfileIdentityEditing','ProfileAvatarCrop','ProfileAvatarCropLight','ProfileIdentityError','ProfileIdentityErrorLight']);
export const profileGrep='Storybook Profile[A-Za-z0-9]+$|ProfileIdentityError(Light)? shared error feedback$|application (matrix|text scale matrix|extended application text scale matrix) ';
function prefix(source,name){
 const marker='export function '+name+'(';
 const first=source.indexOf(marker);
 if(first<0||source.indexOf(marker,first+1)>=0)return null;
 return source.slice(0,first);
}
export function chooseVisualScope({paths,requested='',read,consumers}){
 if(!Array.isArray(paths)||!paths.length)return 'full';
 const inputs=paths.filter(p=>!docsOnly.has(p)&&!unitOnly.has(p));
 if(!inputs.length)return !requested&&paths.some(p=>unitOnly.has(p))?'none':'full';
 if(inputs.some(p=>!profile.has(p)))return 'full';
 if(requested&&requested.trim().split(/\s+/).some(s=>!profileStories.has(s)))return 'full';
 try{
  for(const p of inputs){
   const old=read('base',p),next=read('head',p),name=profile.get(p);
   const before=prefix(old,name),after=prefix(next,name);
   // No changed hook, module imports, globals or other exports before the component.
   if(before===null||before!==after)return 'full';
   const declarations=s=>s.split('\n').filter(l=>/^(?:import|export)\b/.test(l)).map(l=>l.trim()).join('\n');
   if(declarations(old)!==declarations(next))return 'full';
  }
  for(const rev of ['base','head']){
   const found=consumers(rev);
   if(!Array.isArray(found)||!found.includes('src/App.tsx')||!found.includes('stories/DesignSystem.stories.tsx')||found.some(p=>!knownConsumers.has(p)))return 'full';
  }
 }catch{return 'full'}
 return 'profile';
}
export function planVisualScope(result,env=process.env){
 if(result.mode!=='full'||env.GITHUB_EVENT_NAME!=='push'||env.GITHUB_REF!=='refs/heads/main'||!result.base||!result.reference)return 'full';
 const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024});
 try{
  const message=git('log','-1','--format=%B');
  if(/^(Release-Approved|Release-Notes-Approved|Visual-Baseline-Bootstrap):/m.test(message))return 'full';
  const trailers=execFileSync('git',['interpret-trailers','--parse'],{input:message,encoding:'utf8'});
  const updates=trailers.split('\n').filter(l=>l.startsWith('Visual-Update: ')).map(l=>l.slice(15));
  if(updates.length>1)return 'full';
  const requested=updates[0]||'';
  const ref=rev=>rev==='base'?result.base:'HEAD';
  return chooseVisualScope({paths:result.paths,requested,read:(rev,path)=>git('show',ref(rev)+':'+path),consumers:rev=>git('grep','-l','-F','-e','AvatarCropEditor','-e','ProfileIdentityEditor',ref(rev),'--','src','stories','tests/visual','.storybook').trim().split('\n').map(l=>l.slice(l.indexOf(':')+1))});
 }catch{return 'full'}
}
