const assert=require('node:assert/strict');
eval(require('node:fs').readFileSync('songs.js','utf8')+require('node:fs').readFileSync('voice.js','utf8')+`
for(const song of Object.values(songs))for(const seat of [0,1]){
 const p=chart(song,seat);
 assert.equal(p.ends.length,48);
 for(const shift of [null,12,6]){
  const tr=blank(p);
  if(shift!==null)for(let i=0;i<tr.pcm.length;i++){
   const beat=Math.floor(i/rate/song.beat);
   const n=p.rows[Math.floor(beat/8)][beat%8+1];
   tr.pcm[i]=.15*Math.sin(i/rate*2*Math.PI*440*2**((n+shift-69)/12));
  }
  judge(tr,p)(tr.pcm.length);
  const hits=tr.hits.reduce((a,b)=>a+b);
  console.log(song.title,seat,shift,hits);
  assert.equal(hits,shift===12?48:0);
 }
}
`);
