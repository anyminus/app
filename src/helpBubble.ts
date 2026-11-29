// Shared viewport geometry for contextual help and the guided tour.
export type BubbleSide='top'|'bottom'|'left'|'right';
export type BubbleBounds={left:number;top:number;right:number;bottom:number};
export type BubblePlacement={left:number;top:number;width:number;maxHeight:number;side:BubbleSide;arrow:number};
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(Math.max(lo,hi),v));
export function bubbleBounds(root:HTMLElement):BubbleBounds{
 const r=root.getBoundingClientRect(),v=window.visualViewport,css=getComputedStyle(root);
 const top=Math.max(r.top+(parseFloat(css.paddingTop)||0),v?.offsetTop??0)+8;
 return {left:Math.max(r.left,v?.offsetLeft??0)+10,right:Math.min(r.right,(v?.offsetLeft??0)+(v?.width??window.innerWidth))-10,top,bottom:Math.min(r.bottom-(parseFloat(css.paddingBottom)||0),(v?.offsetTop??0)+(v?.height??window.innerHeight))-8};
}
export function placeHelpBubble(anchor:DOMRect,b:BubbleBounds,height:number):BubblePlacement{
 const gap=13,width=Math.max(1,Math.min(300,b.right-b.left)),maxHeight=Math.max(1,b.bottom-b.top);
 const h=Math.min(Math.max(1,height),maxHeight),cx=clamp((anchor.left+anchor.right)/2,b.left,b.right),cy=clamp((anchor.top+anchor.bottom)/2,b.top,b.bottom);
 const top=clamp(anchor.top,b.top,b.bottom),bottom=clamp(anchor.bottom,b.top,b.bottom),left=clamp(anchor.left,b.left,b.right),right=clamp(anchor.right,b.left,b.right);
 const above=top-b.top-gap,below=b.bottom-bottom-gap,spaceLeft=left-b.left-gap,spaceRight=b.right-right-gap;
 let side:BubbleSide=below>=h?'bottom':above>=h?'top':spaceRight>=width&&maxHeight>=h?'right':spaceLeft>=width&&maxHeight>=h?'left':below>=above?'bottom':'top';
 let x=clamp(cx-width/2,b.left,b.right-width),y=clamp(cy-h/2,b.top,b.bottom-h),limit=maxHeight;
 if(side==='bottom'||side==='top'){
  const room=side==='bottom'?below:above;
  // Large highlighted regions can occupy most of the viewport. Keep the card readable rather than shrinking to a sliver.
  if(room>=Math.min(h,112))limit=Math.min(maxHeight,room);
  const actual=Math.min(h,limit);
  y=clamp(side==='bottom'?bottom+gap:top-gap-actual,b.top,b.bottom-actual);
 }else{x=clamp(side==='right'?right+gap:left-gap-width,b.left,b.right-width)}
 const arrow=side==='top'||side==='bottom'?clamp(cx-x,16,width-16):clamp(cy-y,16,Math.min(h,limit)-16);
 return {left:x,top:y,width,maxHeight:limit,side,arrow};
}
