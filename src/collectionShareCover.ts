// Rasterize the actual generated vector mounted in the share preview.
// No screenshot, second artwork generator, network image, or paid conversion service.
export const COLLECTION_SHARE_WIDTH=776,COLLECTION_SHARE_HEIGHT=400,COLLECTION_SHARE_MAX_BYTES=30_000;
// Compact full-size JPEG for the chat preview, without cropping or resizing artwork.
// These are maximum-effort ordered attempts: prefer the highest quality that fits.
const coverQualities=[.88,.74,.62,.5,.38,.26] as const;
export async function collectionShareJpeg(svg:SVGSVGElement,signal:AbortSignal):Promise<Blob>{
 if(signal.aborted)throw signal.reason;
 const clone=svg.cloneNode(true) as SVGSVGElement;
 clone.removeAttribute('style');
 clone.setAttribute('width',String(COLLECTION_SHARE_WIDTH));
 clone.setAttribute('height',String(COLLECTION_SHARE_HEIGHT));
 const source=new XMLSerializer().serializeToString(clone);
 const url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml;charset=utf-8'}));
 const image=new Image(),canvas=document.createElement('canvas');
 try{
  await new Promise<void>((resolve,reject)=>{
   const abort=()=>{cleanup();reject(signal.reason)};
   const cleanup=()=>{image.onload=null;image.onerror=null;signal.removeEventListener('abort',abort)};
   image.onload=()=>{cleanup();resolve()};
   image.onerror=()=>{cleanup();reject(Error('collection_cover_decode'))};
   signal.addEventListener('abort',abort,{once:true});
   if(signal.aborted){abort();return}
   image.src=url;
  });
  if(signal.aborted)throw signal.reason;
  canvas.width=COLLECTION_SHARE_WIDTH;canvas.height=COLLECTION_SHARE_HEIGHT;
  const context=canvas.getContext('2d',{alpha:false});
  if(!context)throw Error('collection_cover_canvas');
  context.drawImage(image,0,0,canvas.width,canvas.height);
  for(const quality of coverQualities){
   const jpeg=await new Promise<Blob>((resolve,reject)=>{
    canvas.toBlob(blob=>blob&&blob.type==='image/jpeg'?resolve(blob):reject(Error('collection_cover_encode')),'image/jpeg',quality);
   });
   if(signal.aborted)throw signal.reason;
   if(jpeg.size<32)throw Error('collection_cover_encode');
   if(jpeg.size<=COLLECTION_SHARE_MAX_BYTES)return jpeg;
  }
  throw Error('collection_cover_size');
 }finally{URL.revokeObjectURL(url);canvas.width=0;canvas.height=0;}
}
