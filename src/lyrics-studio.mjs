const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** @typedef {{text:string,startMs:number}} StudioLine */
/** @param {StudioLine[]} lines @param {number} duration @returns {boolean} */
export function validStudioLines(lines,duration){
 if(!Array.isArray(lines)||lines.length<1||lines.length>1000||!Number.isSafeInteger(duration)||duration<1||duration>900000)return false;
 let previous=-1;
 for(const l of lines){if(!l||typeof l.text!=='string'||!l.text.trim()||l.text.length>4096||/[\r\n\u0000-\u001f\u007f]/u.test(l.text)||!Number.isSafeInteger(l.startMs)||l.startMs<=previous||l.startMs>=duration)return false;previous=l.startMs}
 return true;
}
/** @returns {{lines:StudioLine[],durationMs:number}} */
export function decodeStudio(payload,revision,pair,track){
 const q=payload?.revision,l=payload?.lyrics;
 if(!uuid.test(revision)||!uuid.test(pair)||q?.id!==revision||q.pairId!==pair||q.trackId!==track||q.active!==true||q.publishedBefore!==true||!['NONE','TEXT'].includes(q.sdkFormat)||!l||l.state!=='available'||l.format!=='LRC'||l.timing!=='line'||!['aligned','community'].includes(l.timingOrigin)||!Array.isArray(l.lines))throw Error('invalid editor revision');
 if(l.lines.some(x=>x?.startOrigin!==l.timingOrigin||x.endMs!==null))throw Error('invalid editor timing');
 const lines=l.lines.map(x=>({text:x.text,startMs:x.startMs}));
 if(!validStudioLines(lines,q.durationMs)||typeof l.text!=='string'||l.text.split(/\r\n|\n|\r/u).filter(x=>x.trim()).join('\n')!==lines.map(x=>x.text).join('\n'))throw Error('invalid editor lines');
 return {lines,durationMs:q.durationMs};
}
/** @param {StudioLine[]} lines @param {StudioLine[]} base @param {number} duration */
export function studioProposal(lines,base,duration){
 if(!validStudioLines(lines,duration)||JSON.stringify(lines)===JSON.stringify(base))return null;
 const edit={mode:'lines',lines:lines.map(({text,startMs})=>({text,startMs}))};
 return new TextEncoder().encode(JSON.stringify(edit)).length<=125000?edit:null;
}
/** @param {StudioLine[]} lines @param {number} offset */
export function offsetStudio(lines,offset){return lines.map(l=>({...l,startMs:l.startMs+offset}))}
/** @param {StudioLine[]} lines @param {number} index @param {number} duration */
export function insertStudioLine(lines,index,duration){
 if(lines.length>=1000||!lines[index])return lines;
 const start=lines[index].startMs,end=lines[index+1]?.startMs??duration;
 if(end-start<2)return lines;
 return [...lines.slice(0,index+1),{text:'',startMs:start+Math.floor((end-start)/2)},...lines.slice(index+1)];
}

/** @param {StudioLine[]} lines @param {number} index @param {number} startMs @param {number} duration */
export function validStudioPosition(lines,index,startMs,duration){
 return !!lines[index]&&Number.isSafeInteger(startMs)&&startMs>=0&&startMs<duration&&(index===0||startMs>lines[index-1].startMs)&&(index===lines.length-1||startMs<lines[index+1].startMs);
}
/** @param {StudioLine[]} lines @param {number} index @param {number} duration */
export function splitStudioLine(lines,index,duration){
 const line=lines[index],words=line?.text.trim().split(/\s+/u)??[];
 if(words.length<2)return lines;
 const next=insertStudioLine(lines,index,duration);
 if(next===lines)return lines;
 const cut=Math.ceil(words.length/2);
 return next.map((l,i)=>i===index?{...l,text:words.slice(0,cut).join(' ')}:i===index+1?{...l,text:words.slice(cut).join(' ')}:l);
}
/** @param {StudioLine[]} lines @param {number} index */
export function mergeStudioLines(lines,index){
 if(!lines[index]||!lines[index+1])return lines;
 const text=lines[index].text+' '+lines[index+1].text;
 if(text.length>4096)return lines;
 return lines.flatMap((l,i)=>i===index?[{...l,text}]:i===index+1?[]:[l]);
}
/** @param {StudioLine[]} lines @param {number} index @param {number} duration */
export function studioLoop(lines,index,duration){
 const line=lines[index];if(!line||!Number.isSafeInteger(duration)||duration<1||!validStudioPosition(lines,index,line.startMs,duration))return null;
 const from=Math.max(0,line.startMs-1000),to=Math.min(duration,Math.max(line.startMs+500,Math.min(lines[index+1]?.startMs??line.startMs+3000,line.startMs+8000)));
 return to>from?{from,to}:null;
}
