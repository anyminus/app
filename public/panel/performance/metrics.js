export const STAGES=Object.freeze({admission_wait:'Ожидание заявки',separation_start_wait:'Ожидание сепарации',separation:'Сепарация',source_handoff:'Передача к тексту',source_queue_wait:'Ожидание текста',source:'Подготовка текста',alignment_queue_wait:'Ожидание таймкодов',alignment:'Генерация таймкодов'});
export const API='https://anyminus-demo-search-dev.demo-search.workers.dev/admin/v1/pipeline';
export function session(shared,legacy,now=Date.now()){
 try{const raw=shared===null?legacy:shared;const v=JSON.parse(raw);const expiry=Date.parse(v?.expiresAt);return typeof v?.token==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v.token)&&typeof v.expiresAt==='string'&&expiry>now&&expiry<=now+8*3600000+60000?{token:v.token,expiry}:null}catch{return null}
}
export function metricRows(value,daily=false){
 if(!Array.isArray(value))return [];
 return value.filter(r=>r&&Object.hasOwn(STAGES,r.stage)&&Number.isSafeInteger(r.samples)&&r.samples>0&&Number.isFinite(r.mean_ms)&&r.mean_ms>=0&&Number.isFinite(r.p95_ms)&&r.p95_ms>=0&&(!daily||(typeof r.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)))).slice(0,daily?320:8);
}
export function seconds(ms){return Number.isFinite(ms)&&ms>=0?new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(ms/1000)+' с':'—'}
export function trackId(v){return typeof v==='string'&&/^[0-9]{1,20}$/.test(v)?v:null}
export function dateTime(v){const date=new Date(v);return Number.isFinite(date.getTime())?new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(date):'—'}
