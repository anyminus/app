// Keep identity separate from guest storage and account preference revisions.
export const MAX_AVATAR_BYTES=128*1024;
export const MAX_AVATAR_SIDE=512;
export function normalizeUsername(input){
 if(typeof input!=='string')return null;
 const value=input.trim().replace(/^@/,'');
 return /^[A-Za-z0-9_]{5,32}$/.test(value)?value:null;
}
export function parseProfileIdentity(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('invalid identity response');
 const {username,avatar}=value;
 if(username!==null&&(typeof username!=='string'||!/^[A-Za-z0-9_]{5,32}$/.test(username)))throw Error('invalid username');
 if(avatar!==null&&(typeof avatar!=='string'||avatar.length>23+4*Math.ceil(MAX_AVATAR_BYTES/3)||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar)))throw Error('invalid avatar');
 return {username,avatar};
}
// Crop coordinates are normalized relative to the source image, never the display viewport.
export function avatarCrop(width,height,zoom=1,x=0.5,y=0.5){
 if(![width,height,zoom,x,y].every(Number.isFinite)||width<=0||height<=0||zoom<1||zoom>5)throw Error('invalid crop');
 const side=Math.min(width,height)/zoom;
 return {sx:Math.max(0,Math.min(width-side,x*width-side/2)),sy:Math.max(0,Math.min(height-side,y*height-side/2)),side};
}
// Safari/ImageIO may add EXIF and other application markers to freshly encoded
// canvas JPEGs. Remove private metadata before upload; never relax the API validator.
// Keep JFIF/ICC/Adobe color interpretation markers and all image coding data.
export function cleanAvatarJpeg(data){
 const prefix='data:image/jpeg;base64,';
 if(typeof data!=='string'||!data.startsWith(prefix)||data.length>2_000_000)throw Error('invalid JPEG');
 const raw=atob(data.slice(prefix.length));
 if(raw.length<20||raw.charCodeAt(0)!==255||raw.charCodeAt(1)!==216||raw.charCodeAt(raw.length-2)!==255||raw.charCodeAt(raw.length-1)!==217)throw Error('invalid JPEG');
 let out=raw.slice(0,2),offset=2,dimensions=false;
 while(offset+3<raw.length){
  const start=offset;if(raw.charCodeAt(offset++)!==255)throw Error('invalid JPEG marker');
  while(raw.charCodeAt(offset)===255)offset++;
  const marker=raw.charCodeAt(offset++);
  if(marker===0xda){if(!dimensions||offset+2>=raw.length)throw Error('invalid JPEG scan');return prefix+btoa(out+raw.slice(start))}
  if(marker===0xd9||marker===0xd8||marker===0x01||(marker>=0xd0&&marker<=0xd7))throw Error('invalid JPEG marker');
  const length=raw.charCodeAt(offset)*256+raw.charCodeAt(offset+1),end=offset+length;
  if(!Number.isFinite(length)||length<2||end>raw.length-2)throw Error('invalid JPEG segment');
  if(marker===0xc0||marker===0xc2){
   const h=raw.charCodeAt(offset+3)*256+raw.charCodeAt(offset+4),w=raw.charCodeAt(offset+5)*256+raw.charCodeAt(offset+6);
   if(dimensions||length<8||raw.charCodeAt(offset+2)!==8||w<1||h<1||w>MAX_AVATAR_SIDE||h>MAX_AVATAR_SIDE||raw.charCodeAt(offset+7)!==3)throw Error('invalid JPEG dimensions');
   dimensions=true;
  }else if(marker>=0xc0&&marker<=0xcf&&![0xc4,0xc8,0xcc].includes(marker))throw Error('unsupported JPEG frame');
  const drop=marker===0xfe||(marker>=0xe0&&marker<=0xef&&![0xe0,0xe2,0xee].includes(marker));
  if(!drop)out+=raw.slice(start,end);
  offset=end;
 }
 throw Error('missing JPEG scan');
}

export function encodeAvatar(image,width,height,zoom=1,x=.5,y=.5){
 const crop=avatarCrop(width,height,zoom,x,y);
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=Math.min(MAX_AVATAR_SIDE,Math.max(1,Math.floor(crop.side)));
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('canvas unavailable');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.drawImage(image,crop.sx,crop.sy,crop.side,crop.side,0,0,canvas.width,canvas.height);
 for(const quality of [.9,.8,.7,.6,.5,.4,.3,.2]){
  const data=cleanAvatarJpeg(canvas.toDataURL('image/jpeg',quality));
  if(!data.startsWith('data:image/jpeg;base64,'))throw Error('JPEG encoding unavailable');
  const bytes=(data.length-23)*3/4-(data.endsWith('==')?2:data.endsWith('=')?1:0);
  if(bytes>=20&&bytes<=MAX_AVATAR_BYTES)return data;
 }
 throw Error('avatar too large');
}

// Gesture coordinates are fractions of the circular crop diameter relative to its center.
export function transformAvatarCrop(width,height,state,from,to,factor=1){
 const prev=avatarCrop(width,height,state.zoom,state.x,state.y),zoom=Math.max(1,Math.min(5,state.zoom*factor)),side=Math.min(width,height)/zoom;
 const cx=prev.sx+prev.side/2+from.x*prev.side-to.x*side,cy=prev.sy+prev.side/2+from.y*prev.side-to.y*side;
 const next=avatarCrop(width,height,zoom,cx/width,cy/height);
 return {zoom,x:(next.sx+side/2)/width,y:(next.sy+side/2)/height};
}
