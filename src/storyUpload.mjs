// Only used by the authenticated, fixed-origin personal recording upload endpoints.
export function uploadWithProgress(url,init,onProgress,create=()=>new XMLHttpRequest()){
 return new Promise((resolve,reject)=>{
  const signal=init.signal;if(signal?.aborted){reject(signal.reason);return}
  const xhr=create();let done=false;
  const finish=(fn,value)=>{if(done)return;done=true;signal?.removeEventListener('abort',abort);fn(value)};
  const abort=()=>{xhr.abort();finish(reject,signal?.reason??new DOMException('Aborted','AbortError'))};
  try{
   xhr.open(init.method,url,true);xhr.withCredentials=false;
   for(const [key,value] of Object.entries(init.headers))xhr.setRequestHeader(key,value);
   xhr.upload.onprogress=e=>{if(!done&&e.lengthComputable&&e.total>0)onProgress(Math.min(99,Math.max(0,Math.floor(e.loaded/e.total*100))))};
   xhr.onload=()=>{if(xhr.responseURL!==url||xhr.status<200||xhr.status>599){finish(reject,Error('Unexpected upload response'));return}const headers=new Headers();for(const name of ['content-type','retry-after']){const value=xhr.getResponseHeader(name);if(value!==null)headers.set(name,value)}finish(resolve,new Response(xhr.status===204?null:xhr.responseText,{status:xhr.status,headers}))};
   xhr.onerror=()=>finish(reject,Error('Upload failed'));xhr.onabort=()=>finish(reject,signal?.reason??new DOMException('Aborted','AbortError'));
   signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return}xhr.send(init.body);
  }catch(e){finish(reject,e)}
 });
}
