// Some Vite versions also surface import evaluation exceptions through this
// event. Only recognize JS/CSS loading errors, never reload on arbitrary code bugs.
let assetLoadFailed=false;
window.addEventListener('vite:preloadError',event=>{
 const payload=(event as Event&{payload?:unknown}).payload;
 if(!(payload instanceof Error))return;
 if(/^Unable to preload CSS for /i.test(payload.message)||
    (payload instanceof TypeError&&/failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|unable to load dynamic module/i.test(payload.message))){
  assetLoadFailed=true;window.dispatchEvent(new Event('anyminus:startup-load-error'));
 }
},{once:true});
void import('./main').catch(error=>{if(!assetLoadFailed)window.dispatchEvent(new Event('anyminus:startup-fatal'));console.error(error);});
