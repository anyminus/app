import {t as trUi} from './i18n.mjs';
export function normalizeStoredLyrics(payload,durationMs){
 if(!payload||!['available','absent','transient_error'].includes(payload.state)||!['LRC','TEXT'].includes(payload.format)||!Array.isArray(payload.lines))throw Error(trUi('Некорректный ответ текста'));
 // Generated timing is a separate strict contract, not provider LRC.
 if(payload.state==='available'&&payload.format==='LRC'&&payload.timingOrigin==='aligned'){
  const text=typeof payload.text==='string'?payload.text.trim():'';
  const fallback={state:'transient_error',lines:[],text:''};
  if(payload.source!=='yandex'||payload.timing!=='line'||payload.reviewRequired!==true||!text||!/^[a-f0-9]{40}$/.test(payload.modelRevision??'')||!/^[a-f0-9]{64}$/.test(payload.sourceBaseHash??''))return fallback;
  const source=payload.text.split(/\r\n|\n|\r/u).filter(l=>l.trim());
  if(source.length<1||source.length>1000||source.length!==payload.lines.length)return fallback;
  let previous=-1;
  for(let i=0;i<source.length;i++){
   const l=payload.lines[i];
   if(!l||l.text!==source[i]||l.startOrigin!=='aligned'||l.endMs!==null||!Number.isSafeInteger(l.startMs)||l.startMs<=previous||l.startMs>=durationMs)return fallback;
   previous=l.startMs;
  }
  return {state:payload.state,lines:payload.lines.map(l=>({text:l.text,startMs:l.startMs,endMs:null})),text:''};
 }
 const lines=payload.state==='available'&&payload.format==='LRC'&&payload.timing==='line'?payload.lines.filter(l=>l&&typeof l.text==='string'&&l.text.trim()&&Number.isSafeInteger(l.startMs)&&l.startMs>=0&&l.startMs<durationMs&&l.startOrigin==='source').map(l=>({text:l.text,startMs:l.startMs,endMs:Number.isSafeInteger(l.endMs)&&l.endMs>=l.startMs?Math.min(l.endMs,durationMs):null})).sort((a,b)=>a.startMs-b.startMs):[];
 // Legacy TEXT is an internal source, never a playable untimed mode.
 if(payload.state==='available'&&payload.format==='TEXT')return {state:typeof payload.text==='string'&&payload.text.trim()?'pending_alignment':'transient_error',lines:[],text:''};
 return {state:payload.state==='available'&&!lines.length?'transient_error':payload.state,lines,text:''};
}
export function retryLyricsStatus(status){return status===0||status===408||status===429||status>=500}

// Normalized critically damped spring-like curve. No overshoot, bounded 0..1.
/** @param {number} progress */
export function lyricScrollEase(progress){const t=Math.max(0,Math.min(1,progress));const curve=x=>1-(1+7*x)*Math.exp(-7*x);return t===0?0:t===1?1:curve(t)/curve(1)}

// Only long intros with a validated source timestamp qualify. Countdown follows
// the audio position, not wall time; ceil avoids a visible zero before singing.
/** @param {number|undefined} firstStartMs @param {number} positionSeconds @param {number} [rate] */
export function introCountdown(firstStartMs,positionSeconds,rate=1){if(typeof firstStartMs!=='number'||!Number.isFinite(firstStartMs)||firstStartMs<=10000||!Number.isFinite(positionSeconds))return null;const remaining=firstStartMs-Math.max(0,positionSeconds)*1000;return remaining>0?Math.ceil(remaining/1000/(Number.isFinite(rate)&&rate>0?rate:1)):null}

// Only explicit line ends can establish an instrumental gap. A missing end
// or a long interval between starts alone is not evidence of silence.
/** @param {readonly {startMs:number,endMs:number|null}[]} lines @param {number} active @param {number} positionSeconds @param {number} [rate] */
export function interludeCountdown(lines,active,positionSeconds,rate=1){
 const current=lines[active],next=lines[active+1];
 if(active<0||!current||!next||!Number.isFinite(positionSeconds))return null;
 const end=current.endMs,start=next.startMs;
 if(typeof end!=='number'||!Number.isFinite(end)||end<=current.startMs||!Number.isFinite(start)||start-end<=10000)return null;
 const now=positionSeconds*1000;
 if(now<end||now>=start)return null;
 return Math.ceil((start-now)/1000/(Number.isFinite(rate)&&rate>0?rate:1));
}

/** Last three real seconds before the first timed lyric, for recorded video only.
 * @param {number|undefined} firstStartMs @param {number} positionSeconds @param {number} [rate]
 */
export function videoIntroCountdown(firstStartMs,positionSeconds,rate=1){
 if(typeof firstStartMs!=='number'||!Number.isFinite(firstStartMs)||firstStartMs<=3000||!Number.isFinite(positionSeconds))return null;
 const remaining=(firstStartMs/1000-Math.max(0,positionSeconds))/(Number.isFinite(rate)&&rate>0?rate:1);
 return remaining>0&&remaining<=3?Math.ceil(remaining):null;
}

/** Approximate TEXT-only scroll target. Centers are measured in the scrollport's content coordinates.
 * Empty source lines are excluded by the caller; wrapped lines remain one source line.
 * @param {readonly number[]} centers @param {number} position @param {number} duration
 * @param {number} viewportHeight @param {number} maxScroll @param {boolean} [discrete]
 */
export function plainLyricScrollTarget(centers,position,duration,viewportHeight,maxScroll,discrete=false){
 if(!centers.length||!Number.isFinite(position)||!Number.isFinite(duration)||duration<=0||!Number.isFinite(viewportHeight)||viewportHeight<=0||!Number.isFinite(maxScroll)||maxScroll<=0)return 0;
 const progress=Math.max(0,Math.min(1,position/duration)),index=Math.min(centers.length-1,progress*centers.length);
 const i=Math.floor(index),a=centers[i],b=centers[Math.min(i+1,centers.length-1)];
 const center=discrete?a:a+(b-a)*(index-i);
 return Number.isFinite(center)?Math.max(0,Math.min(maxScroll,center-viewportHeight/2)):0;
}
