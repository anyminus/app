// Shared viewport geometry for contextual help and the guided tour.
export type BubbleSide='top'|'bottom'|'left'|'right';
export type BubbleBounds={left:number;top:number;right:number;bottom:number};
export type BubblePlacement={left:number;top:number;width:number;maxHeight:number;side:BubbleSide;arrow:number;showArrow:boolean};
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(Math.max(lo,hi),v));
export function bubbleBounds(root:HTMLElement):BubbleBounds{
 const r=root.getBoundingClientRect(),v=window.visualViewport,css=getComputedStyle(root);
 const top=Math.max(r.top+(parseFloat(css.paddingTop)||0),v?.offsetTop??0)+8;
 return {left:Math.max(r.left,v?.offsetLeft??0)+10,right:Math.min(r.right,(v?.offsetLeft??0)+(v?.width??window.innerWidth))-10,top,bottom:Math.min(r.bottom-(parseFloat(css.paddingBottom)||0),(v?.offsetTop??0)+(v?.height??window.innerHeight))-8};
}
export function helpAnchorRect(element:HTMLElement):DOMRect{
 if(element.classList.contains('context-help-label')){
  const range=document.createRange();range.selectNodeContents(element);
  const rect=range.getBoundingClientRect();if(rect.width&&rect.height)return rect;
 }
 return element.getBoundingClientRect();
}
export function placeHelpBubble(anchor:DOMRect,b:BubbleBounds,height:number):BubblePlacement{
 const gap=10,width=Math.max(1,Math.min(300,b.right-b.left)),maxHeight=Math.max(1,b.bottom-b.top);
 const h=Math.min(Math.max(1,height),maxHeight);
 const cx=clamp((anchor.left+anchor.right)/2,b.left,b.right),cy=clamp((anchor.top+anchor.bottom)/2,b.top,b.bottom);
 const top=clamp(anchor.top,b.top,b.bottom),bottom=clamp(anchor.bottom,b.top,b.bottom),left=clamp(anchor.left,b.left,b.right),right=clamp(anchor.right,b.left,b.right);
 const above=top-b.top-gap,below=b.bottom-bottom-gap,spaceLeft=left-b.left-gap,spaceRight=b.right-right-gap;
 // Prefer a full-height vertical placement; use lateral space when available.
 // On short viewports a scrollable bubble is preferable to covering its target.
 let side:BubbleSide=below>=h?'bottom':above>=h?'top':spaceRight>=width?'right':spaceLeft>=width?'left':below>=above?'bottom':'top';
 let x=clamp(cx-width/2,b.left,b.right-width),y=clamp(cy-h/2,b.top,b.bottom-h),limit=maxHeight;
 if(side==='bottom'||side==='top'){
  const room=side==='bottom'?below:above;
  if(room>=76)limit=Math.min(maxHeight,room);
  const actual=Math.min(h,limit);
  y=clamp(side==='bottom'?bottom+gap:top-gap-actual,b.top,b.bottom-actual);
 }else{x=clamp(side==='right'?right+gap:left-gap-width,b.left,b.right-width)}
 const actualHeight=Math.min(h,limit);
 // A tip must never face away from or lie inside the highlighted rectangle.
 // Very large targets with no room get a readable card without a misleading tip.
 const pointsAtTarget=side==='bottom'?y>=anchor.bottom:side==='top'?y+actualHeight<=anchor.top:side==='right'?x>=anchor.right:x+width<=anchor.left;
 const arrow=side==='top'||side==='bottom'?clamp(cx-x-1,12,width-14):clamp(cy-y-1,12,actualHeight-14);
 return {left:x,top:y,width,maxHeight:limit,side,arrow,showArrow:pointsAtTarget};
}
