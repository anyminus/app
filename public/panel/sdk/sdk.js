import {API,session,trackId,dateTime} from '../performance/metrics.js';
const $=id=>document.getElementById(id);
const lookup=$('lookup-panel'),result=$('result'),status=$('status'),form=$('lookup'),submit=$('submit'),copy=$('copy');
let active=null,authorized=null,timer=null,displayed=null;
function access(){let shared=null,legacy=null;try{shared=localStorage.getItem('anyminus.panel.shared-session.v2')}catch{}try{legacy=sessionStorage.getItem('anyminus.panel.session.v1')}catch{}return session(shared,legacy)}
function same(a,b){return !!a&&!!b&&a.token===b.token&&a.expiry===b.expiry}
function clearResult(){displayed=null;result.hidden=true;$('json').textContent='';$('classification').replaceChildren();$('receipt').textContent='';$('copy-status').textContent=''}
function clear(){active?.abort();active=null;authorized=null;clearTimeout(timer);clearResult();lookup.hidden=true;submit.disabled=false;$('track').value=''}
function protect(){if(!same(authorized,access())){clear();status.textContent='Войдите в панель как владелец.';return false}return true}
async function request(path,auth,signal){return fetch(new URL(path,API),{headers:{Authorization:'Bearer '+auth.token},credentials:'omit',cache:'no-store',redirect:'error',signal})}
async function authorize(){const auth=access();if(!auth){clear();status.textContent='Войдите в панель как владелец.';return}active?.abort();const req=new AbortController();active=req;
 try{const r=await request('/admin/v1/me',auth,req.signal);if(!r.ok)throw Error('denied');const me=await r.json();if(active!==req||!same(auth,access()))return;if(me.accessRole!=='owner')throw Error('denied');authorized=auth;lookup.hidden=false;status.textContent='Введите ID трека.';clearTimeout(timer);timer=setTimeout(protect,Math.max(0,auth.expiry-Date.now()+1))}
 catch(e){if(active!==req||req.signal.aborted)return;clear();status.textContent='Доступ только для владельца панели.'}
}
const cell=v=>v===undefined||v===null?'—':typeof v==='object'?JSON.stringify(v):String(v);
function render(data){const compact=data.responses.tracks?.result?.[0],full=data.responses.tracks_full_info?.result?.track;const body=$('classification');body.replaceChildren();
 for(const [name,track] of [['tracks',compact],['full-info',full]]){const albums=Array.isArray(track?.albums)&&track.albums.length?track.albums:[null];for(const album of albums){const row=document.createElement('tr');for(const v of [name,track?.type,album?.type,album?.metaType??album?.meta_type,album?.genre,track?.rememberPosition??track?.remember_position]){const td=document.createElement('td');td.textContent=cell(v);row.append(td)}body.append(row)}}
 displayed=JSON.stringify(data,null,2);$('json').textContent=displayed;$('receipt').textContent='Track ID '+data.trackId+' · SDK '+data.sdkVersion+' · '+dateTime(data.fetchedAt)+' (МСК)';result.hidden=false}
form.addEventListener('submit',async e=>{e.preventDefault();if(!protect())return;const id=trackId($('track').value.trim());if(!id)return;const auth=authorized;active?.abort();const req=new AbortController();active=req;clearResult();submit.disabled=true;status.textContent='Получение ответа SDK…';
 try{const r=await request('/admin/v1/sdk/track?trackId='+encodeURIComponent(id),auth,req.signal);if(active!==req||!same(auth,access()))return;if(r.status===401||r.status===403){clear();status.textContent='Сессия истекла или доступ отозван.';return}if(r.status===404){status.textContent='Запись не найдена в каталоге SDK.';return}if(r.status===429){status.textContent='Превышен лимит запросов.';return}if(!r.ok)throw Error('unavailable');const data=await r.json();if(active!==req||!same(auth,access()))return;if(data.schemaVersion!==1||data.trackId!==id||data.redacted!==true||!data.responses?.tracks||!data.responses?.tracks_full_info)throw Error('invalid');render(data);status.textContent='Ответ получен.'}
 catch(e){if(active!==req||req.signal.aborted)return;clearResult();status.textContent='Диагностика недоступна.'}finally{if(active===req)submit.disabled=false}
});
copy.addEventListener('click',async()=>{if(!protect()||displayed===null)return;try{await navigator.clipboard.writeText(displayed);if(protect())$('copy-status').textContent='JSON скопирован.'}catch{if(protect())$('copy-status').textContent='Не удалось скопировать. Выделите текст вручную.'}});
addEventListener('storage',()=>{if(!protect())authorize()});addEventListener('pageshow',()=>{if(!protect())authorize()});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!protect())authorize()});authorize();
