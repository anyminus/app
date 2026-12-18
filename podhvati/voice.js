'use strict';
const rate=12000;
function pitch(x){
 const n=x.length-160;
 let power=0;
 for(let i=0;i<n;i++)power+=x[i]*x[i];
 if(power/n<.000054)return 0;
 const r=new Float32Array(161);
 let best=.66;
 for(let k=16;k<=160;k++){
  let a=0,b=0;
  for(let i=0;i<n;i++){a+=x[i]*x[i+k];b+=x[i+k]**2}
  r[k]=a/Math.sqrt(power*b);
  best=Math.max(best,r[k]);
 }
 for(let k=17;k<160;k++)if(r[k]>.65&&r[k]>=best*.92&&r[k]>=r[k-1]&&r[k]>r[k+1])
  return 69+12*Math.log2(rate/k/440);
 return 0;
}
function judge(track,plan){
 let cursor=0,total=0,good=0,index=0;
 return end=>{
  while(index<48 && cursor+600<=end){
   const time=(cursor+300)/rate,row=plan.rows[Math.floor(time/plan.line)];
   const note=pitch(track.pcm.subarray(cursor,cursor+600));
   const diff=note-row[1+Math.floor(time*8/plan.line)%8];
   total++;
   if(note && Math.abs(diff-12*Math.round(diff/12))<=2.4)good++;
   cursor+=300;
   if(cursor+300>=Math.round(plan.ends[index]*rate)){
    track.hits[index++]=Number(good>=total*.38);
    good=total=0;
   }
  }
 };
}
// Adaptive 4-bit differential PCM, two samples per byte.
function codec(track,data){
 let y=0,step=.001;
 for(let i=0;i<track.pcm.length;i++){
  const j=48+(i>>1),shift=(i%2)*4;
  let q;
  if(data){
   q=((data[j]>>shift)&15)-8;
  }else{
   q=Math.max(-8,Math.min(7,Math.round((track.pcm[i]-y)/step)));
   track.data[j]|=(q+8)<<shift;
  }
  y=Math.max(-1,Math.min(1,y+step*q));
  if(data)track.pcm[i]=y;
  step=Math.min(.35,Math.max(.00002,step*(Math.abs(q)>=5?1.55:Math.abs(q)<2?.82:1.02)));
 }
}
function blank(plan){
 return {hits:new Uint8Array(48),pcm:new Float32Array(Math.round(plan.length*rate))};
}
async function transfer(id,seat,code,track){
 const enc=new TextEncoder(),send=!!track;
 track??=blank(chart(songs[id],seat));
 const key=await secret(code),iv=bytes(code.slice(0,24));
 const options={name:'AES-GCM',iv,additionalData:enc.encode('relay1:'+id+':'+seat)};
 const size=48+track.pcm.length/2,packet=new Uint8Array(size+16);
 if(send){
  track.data=new Uint8Array(size);
  track.data.set(track.hits);
  codec(track);
  packet.set(new Uint8Array(await crypto.subtle.encrypt(options,key,track.data)));
  delete track.data;
 }
 for(let i=0;i<packet.length;i+=120000){
  const digest=await crypto.subtle.digest('SHA-256',enc.encode(code.slice(0,48)+':'+i));
  const token=hex(new Uint8Array(digest,0,24)),part=packet.subarray(i,i+120000);
  if(send){
   let str='';
   for(let j=0;j<part.length;j+=8192)str+=String.fromCharCode(...part.subarray(j,j+8192));
   if(await requestVoice(token,btoa(str))!=='ok')throw Error();
  }else{
   const str=atob(await requestVoice(token));
   if(str.length!==part.length)throw Error();
   for(let j=0;j<part.length;j++)part[j]=str.charCodeAt(j);
  }
 }
 if(!send){
  const data=new Uint8Array(await crypto.subtle.decrypt(options,key,packet));
  track.hits.set(data.subarray(0,48));
  if(track.hits.some(x=>x>1))throw Error();
  codec(track,data);
 }
 return track;
}
