// Initial HTML needs a recovery path even if Vite's entry module cannot load.
const statusCopy = {
 ru: ['Загрузка занимает больше времени. Проверяем соединение…','Не удалось загрузить приложение. Продолжаем попытки…','Не удалось открыть приложение. Откройте его заново.'],
 en: ['Loading is taking longer. Checking your connection…','Could not load the app. We’ll keep trying…','Could not open the app. Please reopen it.'],
 de: ['Das Laden dauert länger. Verbindung wird geprüft…','Die App konnte nicht geladen werden. Wir versuchen es weiter…','Die App konnte nicht geöffnet werden. Öffnen Sie sie erneut.'],
 es: ['La carga está tardando más. Comprobando tu conexión…','No se pudo cargar la aplicación. Seguiremos intentándolo…','No se pudo abrir la aplicación. Vuelve a abrirla.'],
 el: ['Η φόρτωση διαρκεί περισσότερο. Ελέγχουμε τη σύνδεση…','Δεν ήταν δυνατή η φόρτωση της εφαρμογής. Θα συνεχίσουμε να προσπαθούμε…','Δεν ήταν δυνατό το άνοιγμα της εφαρμογής. Ανοίξτε την ξανά.'],
};
const startupCss = '#am-startup-status{box-sizing:border-box;position:fixed;inset:50% auto auto 50%;transform:translate(-50%,-50%);width:min(90vw,24rem);margin:0;padding:1rem;text-align:center;font:400 1rem/1.5 system-ui,sans-serif;color:#f5f4fa;background:#101019;border-radius:1rem;}#am-startup-status[hidden]{display:none;}@media(prefers-color-scheme:light){#am-startup-status{color:#181726;background:#f7f6fb;}}';
export function startupStatusMarkup(message=''){
 return '<style>'+startupCss+'</style><p id="am-startup-status" role="status"'+(message?'':' hidden')+'>'+message+'</p>';
}
export function startupStatusCopy(lang='ru'){return statusCopy[lang]??statusCopy.en}
function installStartup(copy) {
 const key='anyminusStartupRetry';
 const intervals=[1000,2000,4000,8000,15000,30000];
 let broken=false, done=false, inFlight=false, due=0, timer=0, probe, revision=0;
 const prior=history.state?.[key];
 const hardDue=Number.isFinite(prior?.time)?Math.min(Date.now()+1000,prior.time+1000):0;
 let attempts=Number.isInteger(prior?.count)&&prior.count>=0&&Date.now()-prior.time>=0&&Date.now()-prior.time<120000?Math.min(prior.count,5):0;
 const locale=(navigator.language||'en').toLowerCase().split('-')[0];
 const messages=copy[locale]||copy.en;
 const show=(index)=>{
  const panel=document.getElementById('am-startup-status');
  if(!panel){document.addEventListener('DOMContentLoaded',()=>{if((index===2&&done)||(!done&&broken===!!index))show(index)},{once:true});return;}
  panel.textContent=messages[index];panel.hidden=false;
 };
 const slow=window.setTimeout(()=>{if(!done&&!broken)show(0)},5000);
 const deadline=window.setTimeout(fail,20000);
 const stop=(terminal=false)=>{
  if(done)return;done=true;clearTimeout(slow);clearTimeout(deadline);clearTimeout(timer);probe?.abort();
  const panel=document.getElementById('am-startup-status');if(panel)panel.hidden=true;
  if(terminal)show(2);
  window.removeEventListener('error',entryError,true);window.removeEventListener('anyminus:startup-load-error',fail);
  window.removeEventListener('anyminus:startup-fatal',fatal);window.removeEventListener('anyminus:startup-mounted',mounted);
  window.removeEventListener('online',wake);document.removeEventListener('visibilitychange',wake);
  if(history.state?.[key])try{const next={...history.state};delete next[key];history.replaceState(next,'')}catch{}
 };
 const schedule=()=>{
  clearTimeout(timer);
  if(done||!broken||inFlight||document.hidden)return;
  timer=window.setTimeout(tryRecover,Math.max(0,due-Date.now()));
 };
 const wake=()=>{
  if(document.hidden){revision++;probe?.abort();return;}
  due=Math.max(Date.now(),hardDue);
  schedule();
 };
 async function tryRecover(){
  if(done||!broken||inFlight||document.hidden)return;
  inFlight=true;const original=revision,c=new AbortController();probe=c;
  const timeout=window.setTimeout(()=>c.abort(),5000);
  try{
   // Probe same-origin version only; never send Telegram launch or OIDC data.
   const url=new URL('./version.json',location.origin+location.pathname);
   const response=await fetch(url,{cache:'no-store',signal:c.signal,redirect:'error',referrerPolicy:'no-referrer',credentials:'omit'});
   if(!response.ok||!(response.headers.get('content-type')||'').includes('application/json'))return;
   const version=await response.json();
   if(version?.schemaVersion!==1||typeof version.version!=='string')return;
   if(done||document.hidden||original!==revision)return;
   try{history.replaceState({...history.state,[key]:{count:Math.min(attempts+1,5),time:Date.now()}},'')}catch{return;}
   location.reload(); // A fresh document clears the failed module map and preserves the exact launch URL.
   done=true;
  }catch{/* Retry transient failure without a busy loop, including without online events. */}
  finally{
   clearTimeout(timeout);probe=undefined;inFlight=false;
   due=Date.now()+intervals[Math.min(attempts++,5)];schedule();
  }
 }
 function fail(){if(done||broken)return;broken=true;show(1);due=Date.now()+intervals[attempts];schedule();}
 function fatal(){stop(true)}
 function mounted(){stop()}
 function entryError(e){const element=e.target;if(element?.id==='am-app-entry'&&element.tagName==='SCRIPT')fail();}
 window.addEventListener('error',entryError,true);
 window.addEventListener('anyminus:startup-load-error',fail);
 window.addEventListener('anyminus:startup-mounted',mounted,{once:true});
 window.addEventListener('anyminus:startup-fatal',fatal,{once:true});
 window.addEventListener('online',wake);document.addEventListener('visibilitychange',wake);
}
export function appStartupScript(){return '('+installStartup.toString()+')('+JSON.stringify(statusCopy)+');'}
