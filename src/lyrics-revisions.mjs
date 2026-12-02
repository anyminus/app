// Immutable, media-clock based line correction seeds. No UI/storage side effects.
function checked(lines, durationMs) {
  if (!Number.isSafeInteger(durationMs) || durationMs <= 0 || !Array.isArray(lines) || !lines.length) throw Error('invalid lyrics document');
  const ids = new Set();
  let last = -1;
  for (const l of lines) {
    if (!l || typeof l.id !== 'string' || !l.id || ids.has(l.id) || typeof l.text !== 'string' || !l.text.trim() || /[\r\n]/u.test(l.text)) throw Error('invalid line');
    ids.add(l.id);
    if (l.startMs === null) continue;
    if (!Number.isSafeInteger(l.startMs) || l.startMs < 0 || l.startMs >= durationMs || l.startMs <= last) throw Error('invalid line timing');
    last = l.startMs;
  }
}
export function editLine(lines, id, startMs, durationMs) {
  checked(lines, durationMs);
  if (!lines.some(l => l.id === id)) throw Error('unknown line');
  const next = lines.map(l => ({...l, startMs: l.id === id ? startMs : l.startMs}));
  checked(next, durationMs);
  return next;
}
export function makeSeed(parent, next, durationMs) {
  checked(parent, durationMs); checked(next, durationMs);
  if (parent.length !== next.length) throw Error('line count changed');
  return parent.flatMap((p, i) => {
    const n = next[i];
    if (p.id !== n.id || p.text !== n.text) throw Error('source text changed');
    return p.startMs === n.startMs ? [] : [{lineId:p.id, previousStartMs:p.startMs, newStartMs:n.startMs, deltaMs:p.startMs === null || n.startMs === null ? null : n.startMs - p.startMs}];
  });
}
export function applySeed(parent, seed, durationMs) {
  checked(parent, durationMs);
  const patches = new Map();
  if (!Array.isArray(seed)) throw Error('invalid seed');
  for (const p of seed) {
    const old = parent.find(l => l.id === p.lineId);
    if (!old || patches.has(p.lineId) || old.startMs !== p.previousStartMs || p.deltaMs !== (old.startMs === null || p.newStartMs === null ? null : p.newStartMs - old.startMs)) throw Error('stale or invalid seed');
    patches.set(p.lineId, p.newStartMs);
  }
  const next = parent.map(l => ({...l, startMs: patches.has(l.id) ? patches.get(l.id) : l.startMs}));
  checked(next, durationMs);
  return next;
}
export function exportLrc(lines, durationMs) {
  checked(lines, durationMs);
  if (lines.some(l => l.startMs === null)) throw Error('incomplete timing');
  return lines.map(l => {
    const cs = Math.floor(l.startMs / 10); // never round beyond duration
    const mm = String(Math.floor(cs / 6000)).padStart(2, '0');
    const ss = String(Math.floor(cs / 100) % 60).padStart(2, '0');
    const frac = String(cs % 100).padStart(2, '0');
    return '[' + mm + ':' + ss + '.' + frac + ']' + l.text;
  }).join('\n') + '\n';
}

// Generated revision proposals permit word/line edits, but never silently sort
// timecodes, discard repetitions or change the immutable parent.
export function validProposalLines(lines,durationMs){
 if(!Number.isSafeInteger(durationMs)||durationMs<1||durationMs>900000||!Array.isArray(lines)||lines.length<1||lines.length>1000)return false;
 let previous=-1,bytes=0;
 for(const l of lines){
  if(!l||typeof l.text!=='string'||!l.text.trim()||l.text.length>4096||/[\r\n\u0000-\u001f\u007f]/u.test(l.text)||!Number.isSafeInteger(l.startMs)||l.startMs<=previous||l.startMs>=durationMs)return false;
  previous=l.startMs;bytes+=new TextEncoder().encode(l.text).length+48;
 }
 return bytes<=120000;
}
export function shiftProposalLines(lines,offset,durationMs){
 if(!Number.isSafeInteger(offset)||Math.abs(offset)>10000||!offset)throw Error('invalid offset');
 const next=lines.map(l=>({...l,startMs:l.startMs+offset}));
 if(!validProposalLines(next,durationMs))throw Error('invalid timing');
 return next;
}
export function sameProposalLines(a,b){return a.length===b.length&&a.every((l,i)=>l.text===b[i]?.text&&l.startMs===b[i]?.startMs)}
export function insertProposalLine(lines,index,durationMs,text=''){
 const previous=lines[index],next=lines[index+1];if(!previous||lines.length>=1000)throw Error('invalid insertion');
 const end=next?.startMs??durationMs,at=Math.floor((previous.startMs+end)/2);
 if(at<=previous.startMs||at>=end)throw Error('no room');
 return [...lines.slice(0,index+1),{id:crypto.randomUUID(),text,startMs:at},...lines.slice(index+1)];
}
