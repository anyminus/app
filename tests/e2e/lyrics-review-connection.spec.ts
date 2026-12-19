import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';
const checking='Проверяем доступ…', lost='Нет ответа от сервера. Продолжаем попытки…', slow='Загрузка занимает больше времени. Проверяем соединение…';
const path='**/v1/lyrics-review/**', denied='Раздел доступен только главному администратору.';
test('owner access recovers after a network interruption without reopening',async({page})=>{
 await mockApi(page,'accepted');
 let access=0,loads=0,offline=true;
 await page.route(path,async route=>{
  const request=route.request(),headers={'access-control-allow-origin':request.headers().origin||'http://127.0.0.1:4173','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(/\/v1\/lyrics-review\/(pending|jobs)$/.test(new URL(request.url()).pathname))return route.fulfill({json:{items:[],next:null},headers});
  if(request.url().endsWith('/access')) {
   access++;
   return offline?route.abort('internetdisconnected'):route.fulfill({json:{owner:true},headers});
  }
  loads++;return route.fulfill({json:{items:[],next:null},headers});
 });
 await page.goto('/#/lyrics-review');
 await expect.poll(()=>access).toBeGreaterThan(0);
 await expect(page.getByText(lost)).toBeVisible();
 expect(loads).toBe(0);
 await expect(page.getByText(denied)).toHaveCount(0);
 const initial=access;offline=false;
 await page.evaluate(()=>{window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('anyminus:telegram-resume'));});
 await expect(page.getByText('Пока нет песен на проверку')).toBeVisible();
 expect(access).toBeGreaterThan(initial);expect(loads).toBe(1);
});
for (const status of [0,401,403]) test('queue status '+status+' after owner verification',async({page})=>{
 await mockApi(page,'accepted');
 let q=0, recover=false;
 await page.route(path,async route=>{
  const request=route.request(),headers={'access-control-allow-origin':request.headers().origin||'http://127.0.0.1:4173','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(/\/v1\/lyrics-review\/(pending|jobs)$/.test(new URL(request.url()).pathname))return route.fulfill({json:{items:[],next:null},headers});
  if(request.url().endsWith('/access'))return route.fulfill({json:{owner:true},headers});
  q++;if(recover)return route.fulfill({json:{items:[],next:null},headers});
  return status===0?route.abort('internetdisconnected'):route.fulfill({status,json:{error:'forbidden'},headers});
 });
 await page.goto('/#/profile');
 await page.getByRole('button',{name:'Проверка караоке'}).click();
 await expect.poll(()=>q).toBe(1);
 if(status===0){
  await expect(page.getByText(lost)).toBeVisible();recover=true;
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect(page.getByText('Пока нет песен на проверку')).toBeVisible();
 }else{
  await expect(page.getByText(status===401?'Сессия истекла. Откройте приложение заново.':'Сервер не подтвердил доступ главного администратора.')).toBeVisible();
  expect(q).toBe(1);
  recover=true;
  await page.getByRole('button',{name:'Повторить'}).click();
  await expect(page.getByText('Пока нет песен на проверку')).toBeVisible();
 }
 await expect(page.getByText(denied)).toHaveCount(0);
});

test('slow owner check stays pending and never reads the queue before confirmation',async({page})=>{
 await mockApi(page,'accepted');
 let access=0,loads=0,release=()=>{};
 const waiting=new Promise<void>(r=>{release=r});
 await page.route(path,async route=>{
  const request=route.request(),headers={'access-control-allow-origin':request.headers().origin||'http://127.0.0.1:4173','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(/\/v1\/lyrics-review\/(pending|jobs)$/.test(new URL(request.url()).pathname))return route.fulfill({json:{items:[],next:null},headers});
  if(request.url().endsWith('/access')){access++;await waiting;return route.fulfill({json:{owner:true},headers});}
  loads++;return route.fulfill({json:{items:[],next:null},headers});
 });
 await page.goto('/#/lyrics-review');
 await expect(page.getByText(checking)).toBeVisible();
 await expect(page.getByText(slow)).toBeVisible({timeout:8000});
 expect(access).toBe(1);expect(loads).toBe(0);
 release();
 await expect(page.getByText('Пока нет песен на проверку')).toBeVisible();
 expect(loads).toBe(1);
});

test('offline hint changes to a successful access check and does not leak data',async({page})=>{
 await mockApi(page,'accepted');
 await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false}));
 // This scenario represents actual loss of connectivity, not a stale browser hint.
 await page.route('**/manifest.webmanifest',async route=>{
  if(route.request().method()==='HEAD'&&!await page.evaluate(()=>navigator.onLine))return route.abort('internetdisconnected');
  return route.fallback();
 });
 let loads=0;
 await page.route(path,async route=>{
  const request=route.request(),headers={'access-control-allow-origin':request.headers().origin||'http://127.0.0.1:4173','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(/\/v1\/lyrics-review\/(pending|jobs)$/.test(new URL(request.url()).pathname))return route.fulfill({json:{items:[],next:null},headers});
  if(request.url().endsWith('/access')){
   if(!await page.evaluate(()=>navigator.onLine))return route.abort('internetdisconnected');
   return route.fulfill({json:{owner:true},headers});
  }
  loads++;return route.fulfill({json:{items:[],next:null},headers});
 });
 await page.goto('/#/lyrics-review');
 await expect(page.getByText('Похоже, интернет недоступен. Продолжаем попытки…')).toBeVisible();
 expect(loads).toBe(0);
 await page.evaluate(()=>{Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true});window.dispatchEvent(new Event('online'));});
 await expect(page.getByText('Пока нет песен на проверку')).toBeVisible();
 expect(loads).toBe(1);
});
