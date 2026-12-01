// Explicit local-only comparison; never changes provider/catalog lyrics.
export const COMPARISON_TRACK='62663933';
export function comparisonEnabled(hash,trackId){return trackId===COMPARISON_TRACK&&new URLSearchParams(String(hash).split('?')[1]||'').get('lyrics_ab')==='1';}
export function parseComparisonLrc(text,durationMs){
 if(typeof text!=='string'||text.length>64000||!Number.isFinite(durationMs)||durationMs<=0)throw Error('invalid LRC');
 const rows=[];let previous=-1;
 for(const raw of text.split(/\r?\n/)){
  if(!raw.trim())continue;
  const m=raw.match(/^\[(\d{1,3}):([0-5]\d)\.(\d{2,3})\](.+)$/u);
  if(!m||!m[4].trim())throw Error('invalid LRC line');
  const startMs=(Number(m[1])*60+Number(m[2]))*1000+Number(m[3].padEnd(3,'0'));
  if(startMs<previous||startMs>=durationMs)throw Error('invalid LRC timestamp');
  previous=startMs;rows.push({text:m[4],startMs,endMs:null});
 }
 if(!rows.length||rows.length>1000)throw Error('invalid LRC line count');
 return rows;
}
export function parseComparisonPackage(raw,trackId,durationMs){
 if(typeof raw!=='string'||raw.length>140000)throw Error('invalid comparison');
 const p=JSON.parse(raw);
 if(!p||p.schemaVersion!==1||p.trackId!==trackId||trackId!==COMPARISON_TRACK||!Number.isSafeInteger(p.durationMs)||Math.abs(p.durationMs-durationMs)>2000)throw Error('comparison track mismatch');
 return {aligned:parseComparisonLrc(p.aligned,durationMs),audioOnly:parseComparisonLrc(p.audioOnly,durationMs)};
}
