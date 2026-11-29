import type {RefObject} from 'react';
// In-memory inert preview only, never a second live React tree or media element.
export function createBackPreviews(){
 const cache=new Map<string,{node:HTMLElement;offset:number}>();
 return {
  capture(root:HTMLDivElement|null,hash:string){
   if(!root||!hash.startsWith('#/')||document.body.classList.contains('karaoke-open'))return;
   const source=root.querySelector<HTMLElement>(':scope > .content');
   if(!source||source.querySelector('.karaoke-screen,video,audio,canvas,dialog')||source.querySelectorAll('*').length>450)return;
   const node=source.cloneNode(true) as HTMLElement;
   node.querySelectorAll('img,video,audio,canvas,iframe,object,embed,script,link,source,input,textarea,select,form,dialog,[role="dialog"]').forEach(el=>el.remove());
   for(const el of [node,...node.querySelectorAll<HTMLElement>('*')]){
    el.removeAttribute('id');el.removeAttribute('href');el.removeAttribute('src');el.removeAttribute('srcset');el.removeAttribute('autofocus');
    if(el.getAttribute('style')?.includes('url('))el.removeAttribute('style');
   }
   node.style.paddingTop=getComputedStyle(source).paddingTop;
   cache.delete(hash);cache.set(hash,{node,offset:window.scrollY});
   if(cache.size>4){const first=cache.keys().next().value;if(first!==undefined)cache.delete(first)}
  },
  show(root:HTMLDivElement,hash:string){
   const entry=cache.get(hash);if(!entry)return null;
   const wrapper=document.createElement('div');wrapper.className='ds-back-preview';wrapper.setAttribute('aria-hidden','true');wrapper.inert=true;
   const rect=root.getBoundingClientRect();wrapper.style.left=rect.left+'px';wrapper.style.width=rect.width+'px';
   const clone=entry.node.cloneNode(true) as HTMLElement;clone.style.transform='translateY('+(-entry.offset)+'px)';wrapper.append(clone);root.prepend(wrapper);return wrapper;
  }
 };
}
