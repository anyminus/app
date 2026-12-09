import {origin} from './catalog';

// A bounded, inert viewport snapshot, never a second live React tree or player.
const MAX_ENTRIES=12, MAX_NODES=1800, OVERSCAN=96;
const omitted='video,audio,canvas,iframe,object,embed,script,link,style,source,picture,textarea,select,form,dialog,[role="dialog"],[role="alertdialog"],.ds-pull-refresh,.ds-back-preview,.profile-avatar-photo,foreignObject,image,use';
type Snapshot={node:HTMLElement;width:number;height:number};
function visible(rect:DOMRect,height:number,left:number,right:number){
 return rect.width>0&&rect.height>0&&rect.bottom>=-OVERSCAN&&rect.top<=height+OVERSCAN&&rect.right>=left&&rect.left<=right;
}
function publicImage(el:HTMLImageElement){
 if(!el.complete||!el.naturalWidth||!el.hasAttribute('data-am-public-artwork'))return null;
 try{
  const url=new URL(el.currentSrc||el.src);
  if(url.protocol!=='https:'||url.username||url.password||url.hash)return null;
  if(url.origin===origin&&/^\/demo\/(artist-)?artwork\/\d{1,20}$/.test(url.pathname)&&(!url.search||url.search==='?size=orig'))return url.href;
  if(['avatars.yandex.net','avatars.mds.yandex.net','avatars-fast.yandex.net'].includes(url.hostname)&&!url.port&&!url.search&&url.pathname.startsWith('/get-music-content/'))return url.href;
 }catch{}
 return null;
}
export function createBackPreviews(){
 const cache=new Map<string,Snapshot>();
 return {
  capture(root:HTMLDivElement|null,hash:string){
   if(!root||!hash.startsWith('#/'))return;
   // Replace stale entries even when the new screen cannot safely be captured.
   cache.delete(hash);
   if(document.body.classList.contains('karaoke-open'))return;
   const source=root.querySelector<HTMLElement>('[data-am-surface="content"]');
   if(!source||source.querySelector('[data-am-surface="player"]'))return;
   const rect=source.getBoundingClientRect(),height=window.innerHeight;
   if(rect.width<=0||height<=0)return;
   let remaining=MAX_NODES;
   const stage=document.createElement('main');stage.className='content ds-back-preview-stage';
   // Coordinates are already viewport-relative; this preserves the exact
   // scroll offset without cloning the thousands of rows above/below it.
   function copy(el:Element):Element|null{
    if(remaining--<=0||el.matches(omitted))return null;
    if(el instanceof HTMLImageElement){
     const url=publicImage(el);if(!url)return null;
     const img=document.createElement('img');img.className=el.className;img.alt='';img.referrerPolicy='no-referrer';img.decoding='async';img.draggable=false;img.src=url;return img;
    }
    if(el instanceof HTMLInputElement){
     // Show a non-interactive search value only, not profile/private form data.
     if(!el.closest('[data-am-search]'))return null;
     const span=document.createElement('span');span.textContent=el.value||el.placeholder;span.className='ds-back-preview-query';return span;
    }
    const node=el.cloneNode(false) as Element;
    for(const attr of Array.from(node.attributes)){
     if(/^(id|href|src|srcset|autofocus|action|formaction|xlink:href)$/i.test(attr.name)||/^data-am-/.test(attr.name)||/^on/i.test(attr.name)||(attr.name==='style'&&/url\s*\(/i.test(attr.value)))node.removeAttribute(attr.name);
    }
    // Long ordinary containers use absolute viewport intersections for their
    // visible direct children; small sections retain the original layout.
    const box=el instanceof HTMLElement?el.getBoundingClientRect():null;
    const clipped=box&&box.height>height+OVERSCAN*2&&el.children.length>0;
    for(const child of Array.from(el.childNodes)){
     if(remaining<=0)break;
     if(child.nodeType===Node.TEXT_NODE){node.append(child.cloneNode());continue}
     if(!(child instanceof Element))continue;
     if(clipped&&child instanceof HTMLElement){
      const childBox=child.getBoundingClientRect();
      if(!visible(childBox,height,rect.left,rect.right))continue;
      const item=copy(child);
      if(item instanceof HTMLElement){place(item,childBox,box.left+el.clientLeft,box.top+el.clientTop);node.append(item)}
     }else{
      const item=copy(child);if(item)node.append(item);
     }
    }
    if(clipped&&node instanceof HTMLElement){node.style.position='relative';node.style.height=box.height+'px';node.style.minHeight=box.height+'px';}
    return node;
   }
   function place(node:HTMLElement,box:DOMRect,left:number,top:number){
    Object.assign(node.style,{position:'absolute',inset:'auto',left:(box.left-left)+'px',top:(box.top-top)+'px',margin:'0',width:box.width+'px',height:box.height+'px',minWidth:'0',maxWidth:'none',minHeight:'0',maxHeight:'none',boxSizing:'border-box',transform:'none',translate:'none'});
   }
   for(const child of Array.from(source.children)){
    if(remaining<=0)break;
    const box=child.getBoundingClientRect();if(!visible(box,height,rect.left,rect.right))continue;
    const item=copy(child);if(item instanceof HTMLElement){place(item,box,rect.left,0);stage.append(item)}
   }
   if(!stage.childElementCount)return;
   cache.set(hash,{node:stage,width:rect.width,height});
   while(cache.size>MAX_ENTRIES){const first=cache.keys().next().value;if(first===undefined)break;cache.delete(first)}
  },
  show(root:HTMLDivElement,hash:string){
   const entry=cache.get(hash);if(!entry||Math.abs(entry.height-window.innerHeight)>80||entry.width>window.innerWidth+1)return null;
   const wrapper=document.createElement('div');wrapper.className='ds-back-preview';wrapper.setAttribute('aria-hidden','true');wrapper.inert=true;
   // Keep the original page shell centered, including tablet-to-player returns.
   wrapper.style.left=(window.innerWidth-entry.width)/2+'px';wrapper.style.width=entry.width+'px';
   wrapper.append(entry.node.cloneNode(true));root.prepend(wrapper);return wrapper;
  },
  clear(){cache.clear()}
 };
}
