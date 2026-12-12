import {videoIntroCountdown,hasIntroCountdown,videoIntroLyricsVisible} from './lyrics.mjs';
import {countdownPopContinuous,countdownPopFrame,COUNTDOWN_POP_DELAY,COUNTDOWN_POP_EXIT,COUNTDOWN_POP_DURATION} from './countdownPop.mjs';
import {classicVideoTemplate,type VideoTemplate} from './videoTemplate';
import watermarkLogoUrl from '../docs/releases/assets/v0.8.0-logo.svg';

// Vite serves the same original media-kit SVG locally; decode once, not per frame.
const watermarkLogo=typeof Image==='undefined'?null:new Image();
if(watermarkLogo)watermarkLogo.src=watermarkLogoUrl;
export type VideoMetadata={title:string;artist:string};
export type TimedLine={text:string;startMs:number;endMs:number|null};

export function overlaySupported(){return typeof HTMLCanvasElement!=='undefined'&&typeof HTMLCanvasElement.prototype.captureStream==='function';}

function wrap(ctx:CanvasRenderingContext2D,text:string,width:number){
 const rows:string[]=[];let row='';
 for(const word of text.trim().split(/\s+/u)){
  if(!word)continue;
  if(row&&ctx.measureText(row+' '+word).width>width){rows.push(row);row='';}
  if(ctx.measureText(word).width>width){for(const letter of Array.from(word)){if(row&&ctx.measureText(row+letter).width>width){rows.push(row);row='';}row+=letter;}}
  else row+=(row?' ':'')+word;
 }
 if(row)rows.push(row);return rows;
}
function layout(ctx:CanvasRenderingContext2D,text:string,width:number,base:number,weight:number,fontFamily:string){
 let size=base,rows:string[]=[];
 for(;size>=Math.floor(base*.65);size--){ctx.font=weight+' '+size+'px '+fontFamily;rows=wrap(ctx,text,width);if(rows.length<=2)break;}
 if(rows.length>2){rows=rows.slice(0,2);while(rows[1]&&ctx.measureText(rows[1]+'…').width>width)rows[1]=rows[1].slice(0,-1);rows[1]+='…';}
 return {size:Math.max(size,Math.floor(base*.65)),rows,weight};
}
type Motion={lines:readonly TimedLine[];index:number;previous:number;started:number;revision:number;seconds:number;now:number;countdown:number|null;countdownPrevious:number|null;countdownStarted:number};
const motionByCanvas=new WeakMap<HTMLCanvasElement,Motion>();
const layoutsByCanvas=new WeakMap<HTMLCanvasElement,Map<string,ReturnType<typeof layout>>>();
const labelsByCanvas=new WeakMap<HTMLCanvasElement,Map<string,string>>();
function cached<K,V>(cache:Map<K,V>,key:K,compute:()=>V){const hit=cache.get(key);if(hit!==undefined)return hit;const value=compute();if(cache.size>=256){const first=cache.keys().next();if(!first.done)cache.delete(first.value);}cache.set(key,value);return value;}
export function resetVideoMotion(canvas:HTMLCanvasElement|null){if(canvas){motionByCanvas.delete(canvas);layoutsByCanvas.delete(canvas);labelsByCanvas.delete(canvas);}}
function blendColor(a:string,b:string,t:number){if(!/^#[0-9a-f]{6}$/i.test(a)||!/^#[0-9a-f]{6}$/i.test(b))return t<.5?a:b;const x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16);return 'rgb('+[16,8,0].map(shift=>Math.round(((x>>shift)&255)*(1-t)+((y>>shift)&255)*t)).join(',')+')';}
export type CameraLayout={mirror:boolean;fixedSize?:{width:number;height:number};pip?:{video:HTMLVideoElement;mirror:boolean}};
export type DisplayViewport={width:number;height:number;top:number;bottom:number};
export function drawKaraokeFrame(canvas:HTMLCanvasElement,video:HTMLVideoElement,lines:readonly TimedLine[],seconds:number,metadata:VideoMetadata,template:VideoTemplate=classicVideoTemplate,revision=0,now=performance.now(),animate=true,rate=1,mask?:(ctx:CanvasRenderingContext2D,video:HTMLVideoElement,w:number,h:number,now:number)=>void,display?:DisplayViewport,cameras?:CameraLayout){
 if(video.readyState<2||!video.videoWidth||!video.videoHeight)return false;
 if(!display&&watermarkLogo&&!watermarkLogo.complete)return false;
 const sourceWidth=cameras?.fixedSize?.width||display?.width||video.videoWidth,sourceHeight=cameras?.fixedSize?.height||display?.height||video.videoHeight;
 const scale=Math.min(1,1280/Math.max(sourceWidth,sourceHeight));
 const w=Math.max(2,Math.round(sourceWidth*scale/2)*2),h=Math.max(2,Math.round(sourceHeight*scale/2)*2);
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;resetVideoMotion(canvas);}
 const context=canvas.getContext('2d');if(!context)return false;const ctx:CanvasRenderingContext2D=context;
 // Mirror only the camera layer. The mask uses reflected eye coordinates;
 // titles, lyrics and watermark are drawn in the original coordinate space.
 const cropped=!!display||!!cameras?.fixedSize;const cover=cropped?Math.max(w/video.videoWidth,h/video.videoHeight):0;
 const cameraW=cropped?video.videoWidth*cover:w,cameraH=cropped?video.videoHeight*cover:h;
 const cameraX=(w-cameraW)/2,cameraY=(h-cameraH)/2;
 if(display){ctx.clearRect(0,0,w,h);}else{
  ctx.save();
  try{if(cameras?.mirror!==false){ctx.translate(cameraX+cameraW,cameraY);ctx.scale(-1,1);}else ctx.translate(cameraX,cameraY);ctx.drawImage(video,0,0,cameraW,cameraH);}
  finally{ctx.restore();}
 }
 if(mask){ctx.save();try{ctx.translate(cameraX,cameraY);mask(ctx,video,cameraW,cameraH,now);}finally{ctx.restore();}}
 let index=-1;for(let i=0;i<lines.length&&lines[i].startMs<=seconds*1000;i++)index=i;
 const firstStart=lines[0]?.startMs,countdown=index<0?videoIntroCountdown(firstStart,seconds,rate):null;
 const showLyrics=lines.length>0&&videoIntroLyricsVisible(firstStart,seconds,rate);
 let motion=motionByCanvas.get(canvas);
 const duration=Math.max(0,display?480:template.lyrics.transitionMs);
 if(!motion||motion.lines!==lines||motion.revision!==revision||seconds<motion.seconds-.05||seconds-motion.seconds>Math.max(.25,(now-motion.now)/1000*2.5+.15)||!animate||duration===0){
  motion={lines,index,previous:index,started:now,revision,seconds,now,countdown,countdownPrevious:null,countdownStarted:now};motionByCanvas.set(canvas,motion);
 }else if(motion.index!==index){motion.previous=index===0?index:index===motion.index+1?motion.index:index;motion.index=index;motion.started=now;}
 if(motion.countdown!==countdown){motion.countdownPrevious=countdownPopContinuous(motion.countdown,countdown)?motion.countdown:null;motion.countdown=countdown;motion.countdownStarted=now;}
 const countdownPrevious=motion.countdownPrevious,countdownElapsed=now-motion.countdownStarted;
 motion.seconds=seconds;motion.now=now;
 const elapsed=Math.min(1,Math.max(0,(now-motion.started)/Math.max(1,duration)));
 const progress=motion.previous===index?1:elapsed*elapsed*(3-2*elapsed);
 if(progress===1)motion.previous=index;
 const unit=Math.min(w,h),margin=Math.max(1,Math.round(unit*template.margin)),gap=Math.max(1,Math.round(unit*template.gap)),width=Math.max(1,w-margin*2);
 const layouts=layoutsByCanvas.get(canvas)??new Map<string,ReturnType<typeof layout>>();layoutsByCanvas.set(canvas,layouts);
 const labels=labelsByCanvas.get(canvas)??new Map<string,string>();labelsByCanvas.set(canvas,labels);
 const font=(weight:number,size:number)=>weight+' '+size+'px '+template.fontFamily;
 const x=(align:CanvasTextAlign)=>align==='left'?margin:align==='right'?w-margin:w/2;
 // Use the existing frame loop; never filter the camera or lyrics.
 function paintCountdown(text:string,size:number,y:number,alpha:number){
  const anchor=x(template.lyrics.align);
  if(countdownPrevious===null||countdownElapsed>=COUNTDOWN_POP_DELAY+COUNTDOWN_POP_DURATION){ctx.globalAlpha=alpha;ctx.fillText(text,anchor,y,width);return;}
  const draw=(digit:string,frame:ReturnType<typeof countdownPopFrame>)=>{
   if(frame.alpha<=0)return;
   ctx.save();try{ctx.globalAlpha=alpha*frame.alpha;const pivotY=y+size*.625;
    ctx.translate(anchor,pivotY+frame.offset*size);ctx.scale(frame.scale,frame.scale);ctx.translate(-anchor,-pivotY);
    if(frame.blur>0&&typeof ctx.filter==='string')ctx.filter='blur('+Math.max(.067*size,.171*size-2.1)*frame.blur+'px)';
    ctx.fillText(digit,anchor,y,width);
   }finally{ctx.restore();}
  };
  if(countdownElapsed<COUNTDOWN_POP_EXIT)draw(String(countdownPrevious),countdownPopFrame(countdownElapsed,true));
  if(countdownElapsed>=COUNTDOWN_POP_DELAY)draw(text,countdownPopFrame(countdownElapsed-COUNTDOWN_POP_DELAY));
 }
 function singleLine(text:string,size:number,weight:number,color:string,align:CanvasTextAlign,y:number){
  ctx.font=font(weight,size);ctx.textAlign=align;ctx.textBaseline='top';ctx.fillStyle=color;
  const value=cached(labels,JSON.stringify([text,width,ctx.font]),()=>{let value=text.trim().replace(/\s+/gu,' ');if(ctx.measureText(value).width>width){const chars=Array.from(value);while(chars.length&&ctx.measureText(chars.join('')+'…').width>width)chars.pop();value=chars.join('')+'…';}return value;});
  if(value)ctx.fillText(value,x(align),y,width);
 }
 const titleSize=Math.max(1,Math.round(unit*template.header.titleSize)),artistSize=Math.max(1,Math.round(unit*template.header.artistSize)),markSize=Math.max(1,Math.round(unit*template.watermark.size));
 function paintWatermark(y:number){
  const mark=template.watermark;
  if(!watermarkLogo?.naturalWidth||!watermarkLogo.naturalHeight){singleLine(mark.text,markSize,650,mark.color,mark.align,y);return;}
  ctx.save();
  try{
   ctx.font=font(650,markSize);ctx.textAlign='left';ctx.textBaseline='top';ctx.fillStyle=mark.color;
   const logoH=markSize*1.05,logoW=logoH*watermarkLogo.naturalWidth/watermarkLogo.naturalHeight,logoGap=Math.max(2,markSize*.28);
   const textW=Math.min(ctx.measureText(mark.text).width,Math.max(1,width-logoW-logoGap)),groupW=logoW+logoGap+textW;
   const left=mark.align==='right'?w-margin-groupW:mark.align==='center'?(w-groupW)/2:margin;
   ctx.drawImage(watermarkLogo,left,y+(markSize-logoH)/2,logoW,logoH);
   ctx.fillText(mark.text,left+logoW+logoGap,y,textW);
  }finally{ctx.restore();}
 }
 const topLogoSize=Math.max(1,Math.round(unit*.07));
 const headerTop=Math.max(margin,h*template.header.safeTop,margin+topLogoSize+gap);
 const headerEnd=display?Math.max(margin,display.top*h/display.height):headerTop+titleSize*1.25+artistSize*1.25+gap+margin;
 if(!display){
 const headerShade=ctx.createLinearGradient(0,0,0,headerEnd+margin);headerShade.addColorStop(0,'rgba(0,0,0,'+template.header.shadeOpacity+')');headerShade.addColorStop(Math.min(.8,headerTop/(headerEnd+margin)),'rgba(0,0,0,'+template.header.shadeOpacity+')');headerShade.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=headerShade;ctx.fillRect(0,0,w,headerEnd+margin);
 if(watermarkLogo?.naturalWidth&&watermarkLogo.naturalHeight){const ratio=watermarkLogo.naturalWidth/watermarkLogo.naturalHeight,logoW=topLogoSize*Math.min(1,ratio),logoH=topLogoSize/Math.max(1,ratio);ctx.drawImage(watermarkLogo,margin,margin,logoW,logoH);}
 singleLine(metadata.title,titleSize,750,template.header.titleColor,template.header.align,headerTop);
 singleLine(metadata.artist,artistSize,500,template.header.artistColor,template.header.align,headerTop+titleSize*1.25+gap/2);
 const pip=cameras?.pip;if(pip&&pip.video.readyState>=2&&pip.video.videoWidth&&pip.video.videoHeight){const pw=Math.round(Math.min(w*.29,h*.26)),ph=Math.round(Math.min(pw*1.2,h*.27)),px=margin,py=headerEnd+gap,fit=Math.max(pw/pip.video.videoWidth,ph/pip.video.videoHeight),dw=pip.video.videoWidth*fit,dh=pip.video.videoHeight*fit;ctx.save();try{ctx.beginPath();ctx.rect(px,py,pw,ph);ctx.clip();ctx.translate(px+pw/2,py+ph/2);if(pip.mirror)ctx.scale(-1,1);ctx.drawImage(pip.video,-dw/2,-dh/2,dw,dh);}finally{ctx.restore();}ctx.save();ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=Math.max(1,unit*.002);ctx.strokeRect(px,py,pw,ph);ctx.restore();}
 }
 const markY=display?h-Math.max(0,display.bottom)*h/display.height-margin:h-margin-markSize*1.2,bottom=display?markY-gap:Math.min(markY-gap,h*(1-template.lyrics.safeBottom));
 if(display&&(!showLyrics||bottom<headerEnd+gap))return true;
 // Branding is independent of lyrics. With no timed rows, shade only the
 // watermark area instead of dimming the lower half of the camera image.
 if(!showLyrics){const shade=ctx.createLinearGradient(0,Math.max(0,markY-margin*2),0,h);shade.addColorStop(0,'rgba(0,0,0,0)');shade.addColorStop(1,'rgba(0,0,0,.55)');ctx.fillStyle=shade;ctx.fillRect(0,Math.max(0,markY-margin*2),w,h);paintWatermark(markY);return true;}
 const activeSize=Math.max(1,Math.round(unit*template.lyrics.currentSize)),nextSize=Math.max(1,Math.round(unit*template.lyrics.nextSize));
 const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
 const line=(i:number,size:number,weight:number)=>{
  const text=lines[i]?.text??'',px=Math.max(1,Math.round(size)),bold=Math.round(weight/50)*50;
  return cached(layouts,JSON.stringify([text,width,px,bold,template.fontFamily]),()=>layout(ctx,text,width,px,bold,template.fontFamily));
 };
 if(display){
  // Match the main player's typography: active and adjacent at 100%, distant at 75%.
  // Freeze wraps at the full-size layout, then scale glyphs continuously; changing
  // wrapping mid-transition caused jumps. Outgoing and entering never coexist.
  const available=bottom-headerEnd,compactGap=Math.max(2,unit*.009),lineSpacing=1.25;
  const intro=index<0,reserveCountdown=hasIntroCountdown(firstStart,rate); // Stable fit: no font jump when the countdown disappears.
  const fit=Math.min(1,Math.max(.05,(available-(reserveCountdown?3:2)*compactGap)/((2*2.75+(reserveCountdown?1:0))*activeSize*lineSpacing)));
  const currentPx=Math.max(1,activeSize*fit);
  type ScreenRow={i:number;item:ReturnType<typeof layout>;color:string;alpha:number;space:number};
  const scaled=(i:number,ratio:number,weight:number)=>{const base=line(i,currentPx,750);return {...base,size:base.size*ratio,weight};};
  const row=(i:number,ratio:number,weight:number,color:string,alpha:number,space=1):ScreenRow=>({i,item:scaled(i,ratio,weight),color,alpha,space});
  const first=Math.max(0,index);
  const nextColor=template.lyrics.nextColor,activeColor=template.lyrics.currentColor;
  // Same temporal easing family as the DOM karaoke: continuous scale/position
  // over 480ms, color/opacity over 420ms. Keep at most three lyric rows visible.
  const ease=(n:number)=>1-Math.pow(1-Math.min(1,Math.max(0,n)),3);
  const transitioning=progress<1&&motion.previous>=0&&index===motion.previous+1;
  let visibleRows:ScreenRow[];
  if(transitioning){
   const move=ease(elapsed),fade=ease((now-motion.started)/420);
   const outgoing=1-ease(elapsed*2),entering=ease((elapsed-.5)*2);
   visibleRows=[
    row(index-1,1,750,blendColor(activeColor,nextColor,fade),outgoing),
    row(index,1,lerp(550,750,move),blendColor(nextColor,activeColor,fade),lerp(.88,1,fade)),
    row(index+1,lerp(.75,1,move),550,nextColor,lerp(.68,.88,fade)),
    row(index+2,.75,550,nextColor,.68*entering,move)
   ];
  }else visibleRows=[
   row(first,1,750,intro?nextColor:activeColor,intro?.9:1),
   row(first+1,1,550,nextColor,.88),
   row(first+2,.75,550,nextColor,.68)
  ];
  // Lay out only lyrics. The intro cue is painted independently above the first row.
  const countdownItem=reserveCountdown&&index<=0?cached(layouts,JSON.stringify(['screen-countdown',width,currentPx]),()=>layout(ctx,'5',width,Math.round(currentPx),750,template.fontFamily)):null;
  let cursor=bottom;
  const rows=visibleRows.filter(row=>row.item.rows.length).reverse().map(row=>{const height=row.item.rows.length*row.item.size*lineSpacing;cursor-=height*row.space;const positioned={...row,y:cursor};cursor-=compactGap*row.space;return positioned;}).reverse();
  const firstY=rows[0]?.y??bottom,countdownY=firstY-(countdownItem?countdownItem.size*lineSpacing+compactGap:0);
  const top=Math.max(headerEnd,countdownY-compactGap),shadeStart=Math.max(0,top-margin);
  const shade=ctx.createLinearGradient(0,shadeStart,0,bottom+margin);shade.addColorStop(0,'rgba(0,0,0,0)');shade.addColorStop(.35,'rgba(0,0,0,.32)');shade.addColorStop(1,'rgba(0,0,0,.6)');ctx.fillStyle=shade;ctx.fillRect(0,shadeStart,w,Math.max(0,h-shadeStart));
  ctx.save();ctx.beginPath();ctx.rect(0,headerEnd,w,Math.max(0,bottom-headerEnd+1));ctx.clip();ctx.textAlign=template.lyrics.align;ctx.textBaseline='top';ctx.shadowColor='rgba(0,0,0,.9)';ctx.shadowBlur=Math.max(2,unit*.008);
  if(countdown!==null&&countdownItem){ctx.font=font(countdownItem.weight,countdownItem.size);ctx.fillStyle=activeColor;paintCountdown(String(countdown),countdownItem.size,countdownY,1);}
  for(const row of rows){if(row.alpha<=0)continue;ctx.globalAlpha=row.alpha;ctx.font=font(row.item.weight,row.item.size);ctx.fillStyle=row.color;let y=row.y;for(const text of row.item.rows){ctx.fillText(text,x(template.lyrics.align),y,width);y+=row.item.size*lineSpacing;}}
  ctx.restore();return true;
 }
 const height=(item:ReturnType<typeof layout>)=>item.rows.length*item.size*1.24;
 // Compact drum spacing for single lines; preserve clearance for wrapped rows.
 const nominalStep=(activeSize+nextSize)*1.24+gap;
 const minimumStep=(a:ReturnType<typeof layout>,b:ReturnType<typeof layout>)=>(height(a)+height(b))/2+gap*.6;
 const pairStep=(a:ReturnType<typeof layout>,b:ReturnType<typeof layout>)=>Math.max(nominalStep*template.lyrics.spacingScale,minimumStep(a,b));
 const first=Math.max(0,index);
 const currentLine=line(first,activeSize,750),nextLine=line(first+1,nextSize,550);
 // Reserve identical clipping/shade geometry during the intro and first active lyric.
 const countdownLine=index<=0&&hasIntroCountdown(firstStart,rate)?cached(layouts,JSON.stringify(['video-intro-countdown',width,activeSize,template.fontFamily]),()=>layout(ctx,'5',width,activeSize,750,template.fontFamily)):null;
 const previousLine=line(index-1,activeSize,750),previousNext=line(index,nextSize,550);
 const step=pairStep(currentLine,nextLine),oldStep=pairStep(previousLine,previousNext);
 const nextCenter=bottom-nextSize*1.24,activeCenter=nextCenter-step;
 const countdownCenter=countdownLine?activeCenter-minimumStep(countdownLine,currentLine):activeCenter;
 const clipTop=Math.max(headerEnd,Math.min(countdownCenter-activeSize*1.24-gap,nextCenter-Math.max(step,progress<1?oldStep:step)-activeSize*1.24-gap));
 const clipBottom=Math.min(markY-gap,bottom+gap);
 const shadeStart=Math.max(0,clipTop-margin*2);
 const shade=ctx.createLinearGradient(0,shadeStart,0,h);shade.addColorStop(0,'rgba(0,0,0,0)');shade.addColorStop(.4,'rgba(0,0,0,.65)');shade.addColorStop(1,'rgba(0,0,0,'+template.lyrics.shadeOpacity+')');
 ctx.fillStyle=shade;ctx.fillRect(0,shadeStart,w,h);
 ctx.save();ctx.beginPath();ctx.rect(0,clipTop,w,Math.max(0,clipBottom-clipTop));ctx.clip();
 ctx.textAlign=template.lyrics.align;ctx.textBaseline='top';ctx.shadowColor='rgba(0,0,0,.7)';ctx.shadowBlur=Math.max(1,unit*.004);
 function paint(item:ReturnType<typeof layout>,color:string,center:number,alpha:number){
  if(alpha<=0||!item.rows.length)return;
  const fade=Math.min(1,Math.max(0,(center-clipTop)/(activeSize*1.24)),Math.max(0,(clipBottom-center)/(nextSize*1.24)));
  ctx.globalAlpha=alpha*fade;ctx.font=font(item.weight,item.size);ctx.fillStyle=color;
  let y=center-height(item)/2;for(const row of item.rows){ctx.fillText(row,x(template.lyrics.align),y,width);y+=item.size*1.24;}
 }
 if(progress<1){
  const outgoing=line(index-1,lerp(activeSize,nextSize,progress),lerp(750,550,progress));
  const incoming=line(index,lerp(nextSize,activeSize,progress),lerp(550,750,progress));
  const center=nextCenter-step*progress;
  const outgoingCenter=Math.min(nextCenter-oldStep-step*progress,center-minimumStep(outgoing,incoming));
  const nextEnteringCenter=Math.max(nextCenter+step*(1-progress),center+minimumStep(incoming,nextLine));
  paint(outgoing,blendColor(template.lyrics.currentColor,template.lyrics.nextColor,progress),outgoingCenter,1-progress);
  paint(incoming,blendColor(template.lyrics.nextColor,template.lyrics.currentColor,progress),center,lerp(template.lyrics.nextOpacity,1,progress));
  paint(nextLine,template.lyrics.nextColor,nextEnteringCenter,template.lyrics.nextOpacity*progress);
 }else{
  if(countdown!==null&&countdownLine){ctx.font=font(countdownLine.weight,countdownLine.size);ctx.fillStyle=template.lyrics.currentColor;const fade=Math.min(1,Math.max(0,(countdownCenter-clipTop)/(activeSize*1.24)),Math.max(0,(clipBottom-countdownCenter)/(nextSize*1.24)));paintCountdown(String(countdown),countdownLine.size,countdownCenter-height(countdownLine)/2,fade);}
  paint(currentLine,index<0?template.lyrics.nextColor:template.lyrics.currentColor,activeCenter,1);
  paint(nextLine,template.lyrics.nextColor,nextCenter,template.lyrics.nextOpacity);
 }
 ctx.restore();
 if(!display)paintWatermark(markY);
 return true;
}
