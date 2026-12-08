import {API,STAGES,session,metricRows,seconds,trackId,dateTime} from './metrics.js';
const $=id=>document.getElementById(id);
const content=$('content'),status=$('status'),refresh=$('refresh'),form=$('lookup'),select=$('stage');
let summary=null,active=null,timer=null;
function access(){let shared=null,legacy=null;try{shared=localStorage.getItem('anyminus.panel.shared-session.v2')}catch{}try{legacy=sessionStorage.getItem('anyminus.panel.session.v1')}catch{}return session(shared,legacy)}
function same(a,b){return !!a&&!!b&&a.token===b.token&&a.expiry===b.expiry}
function clear(){active?.abort();active=null;clearTimeout(timer);summary=null;content.hidden=true;for(const id of ['metrics','chart','days','timeline'])$(id).replaceChildren();$('timeline-status').textContent='';$('track').value='';refresh.disabled=false}
function protect(){const a=access();if(!a||active&&!same(active.auth,a)){clear();status.textContent='Войдите в панель управления.';return false}return true}
async function load(id){
 const auth=access();if(!auth){clear();status.textContent='Войдите в панель управления.';return}
 active?.abort();const request=new AbortController();request.auth=auth;active=request;
 if(id)$('timeline-status').textContent='Загрузка…';else{status.textContent='Загрузка…';refresh.disabled=true}
 try{
 const url=new URL(API);if(id)url.searchParams.set('trackId',id);
 const response=await fetch(url,{headers:{Authorization:'Bearer '+auth.token},credentials:'omit',cache:'no-store',redirect:'error',signal:request.signal});
 if(active!==request||!same(auth,access()))return;
 if(response.status===401||response.status===403){clear();status.textContent='Нет доступа. Войдите в панель управления.';return}
 if(!response.ok)throw Error('unavailable');
 const data=await response.json();if(active!==request||!same(auth,access()))return;
 if(id){if(data.trackId!==id||!Array.isArray(data.events))throw Error('invalid');renderTimeline(data.events);$('timeline-status').textContent=data.events.length?'':'Событий нет.'}
 else{if(data.schemaVersion!==1||data.windowDays!==30||!Array.isArray(data.groups)||!Array.isArray(data.daily))throw Error('invalid');summary=data;renderSummary();content.hidden=false;status.textContent='Данные на '+dateTime(data.observedAt)+' (МСК)'}
 clearTimeout(timer);timer=setTimeout(protect,Math.max(0,auth.expiry-Date.now()+1));
 }catch(e){if(active!==request||request.signal.aborted)return;if(id){$('timeline').replaceChildren();$('timeline-status').textContent='История пока недоступна.'}else{clear();status.textContent='Статистика пока недоступна.'}}finally{if(active===request)refresh.disabled=false}
}
function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function row(parent,values){const tr=node('tr');for(const v of values)tr.append(node('td',v));parent.append(tr)}
function renderSummary(){const rows=metricRows(summary.groups),map=new Map(rows.map(r=>[r.stage,r]));$('metrics').replaceChildren();for(const [key,label] of Object.entries(STAGES)){const r=map.get(key),card=node('div',undefined,'metric');card.append(node('small',label),node('strong',r?seconds(r.mean_ms):'—'),node('p','P95: '+(r?seconds(r.p95_ms):'—')),node('small',r?r.samples+' замеров':'Нет замеров'));$('metrics').append(card)}renderDays()}
function renderDays(){const days=$('days'),chart=$('chart');days.replaceChildren();chart.replaceChildren();if(!summary)return;const rows=metricRows(summary.daily,true).filter(r=>r.stage===select.value).sort((a,b)=>a.day.localeCompare(b.day));for(const r of rows)row(days,[r.day,seconds(r.mean_ms),seconds(r.p95_ms),String(r.samples)]);if(!rows.length){chart.textContent='Нет измерений за выбранный период.';return}
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 600 210');svg.setAttribute('role','img');svg.setAttribute('aria-label','Среднее время и P95 по дням. Значения в таблице ниже.');const max=Math.max(1,...rows.map(r=>Math.max(r.mean_ms,r.p95_ms)));const start=Date.parse(rows[0].day),end=Date.parse(rows.at(-1).day);const x=r=>40+(end===start?260:(Date.parse(r.day)-start)/(end-start)*520),y=v=>180-v/max*150;
 for(const [field,cls] of [['mean_ms','mean'],['p95_ms','p95']]){let previous=null;for(const r of rows){if(previous&&Date.parse(r.day)-Date.parse(previous.day)===86400000){const line=document.createElementNS(ns,'line');for(const [k,v] of Object.entries({x1:x(previous),y1:y(previous[field]),x2:x(r),y2:y(r[field]),class:cls}))line.setAttribute(k,String(v));svg.append(line)}const dot=document.createElementNS(ns,'circle');for(const [k,v] of Object.entries({cx:x(r),cy:y(r[field]),r:3,class:cls}))dot.setAttribute(k,String(v));svg.append(dot);previous=r}}
 const label=document.createElementNS(ns,'text');label.setAttribute('x','40');label.setAttribute('y','20');label.textContent=seconds(max);svg.append(label);chart.append(svg,node('p','Фиолетовый — среднее · янтарный — P95','muted'))}
function renderTimeline(events){const tbody=$('timeline');tbody.replaceChildren();for(const e of events.slice(0,200)){if(!e||typeof e.observed_at!=='string')continue;const label=Object.hasOwn(STAGES,e.stage)?STAGES[e.stage]:String(e.stage??'—').slice(0,60);row(tbody,[dateTime(e.observed_at),label,String(e.state??'—').slice(0,40),Number.isSafeInteger(e.attempt)?String(e.attempt):'—'])}}
for(const [key,label] of Object.entries(STAGES)){const option=node('option',label);option.value=key;select.append(option)}
select.addEventListener('change',renderDays);refresh.addEventListener('click',()=>load());form.addEventListener('submit',e=>{e.preventDefault();const id=trackId($('track').value);if(id){$('timeline').replaceChildren();load(id)}});addEventListener('storage',protect);addEventListener('pageshow',protect);document.addEventListener('visibilitychange',()=>{if(!document.hidden)protect()});load();
