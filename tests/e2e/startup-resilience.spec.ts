import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

test('startup reaches the catalog after an asset failure and repeated network disconnection',async({page})=>{
 await mockApi(page);let assets=0,probes=0,network=false;
 // The tiny initial entry is the first built module. Use the actual served HTML to locate it.
 const response=await page.request.get('/');
 const entry=/<script[^>]+id="am-app-entry"[^>]+src="([^"]+)"/.exec(await response.text())?.[1];
 expect(entry).toMatch(/assets\/index-.*\.js$/);
 await page.route(url=>url.pathname.endsWith(entry!.replace(/^\.\//,'')),route=>{
  assets++;return network?route.fallback():route.abort('internetdisconnected');
 });
 await page.route('**/version.json',route=>{
  probes++;return network?route.fallback():route.abort('internetdisconnected');
 });
 await page.goto('/#/home');const notice=page.locator('#am-startup-status');
 await expect(notice).toBeVisible();await expect(notice).toHaveText('Не удалось загрузить приложение. Продолжаем попытки…');
 await expect.poll(()=>probes).toBeGreaterThanOrEqual(2);
 expect(assets).toBe(1);network=true;
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible({timeout:15000});
 expect(assets).toBe(2);await expect(notice).toBeHidden();await expect(page).toHaveURL(/#\/home$/);
 expect(await page.evaluate(()=>history.state?.anyminusStartupRetry)).toBeUndefined();
});

test('signed Telegram startup retries only transport failures and keeps the document',async({page})=>{
 await mockApi(page,'accepted');let posts=0;const signed:string[]=[];
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram$/,route=>{
  if(route.request().method()==='OPTIONS')return route.fallback();
  signed.push(route.request().postDataJSON().initData);posts++;
  if(posts<=2)return route.abort('internetdisconnected');
  return route.fallback();
 });
 await page.goto('/#/profile');
 await page.evaluate(()=>Reflect.set(window,'__startupAuthProbe',true));
 await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-mini-session-v1')||'null')?.session?.name),{timeout:15000}).toBe('Test Telegram');
 expect(posts).toBe(3);expect(new Set(signed).size).toBe(1);
 expect(await page.evaluate(()=>Reflect.get(window,'__startupAuthProbe'))).toBe(true);
});

test('a rejected signed launch is not automatically replayed on later connectivity wakes',async({page})=>{
 await mockApi(page,'rejected');let posts=0;
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram$/,route=>{if(route.request().method()==='POST')posts++;return route.fallback()});
 await page.clock.install();
 await page.goto('/#/profile');
 await expect(page.getByText('Telegram не подтвердил вход. Откройте мини-приложение заново.',{exact:true})).toBeVisible();
 await page.clock.fastForward(31000);await page.evaluate(()=>window.dispatchEvent(new Event('online')));await page.clock.runFor(1500);
 expect(posts).toBe(1);expect(await page.evaluate(()=>sessionStorage.getItem('anyminus:telegram-mini-session-v1'))).toBeNull();
});

test('startup also recovers a failed main chunk without losing the browser route',async({page})=>{
 await mockApi(page);let attempts=0;
 await page.route(/\/assets\/main-[\w-]+\.js$/,route=>++attempts===1?route.abort('internetdisconnected'):route.fallback());
 await page.goto('/#/search');
 await expect(page.locator('#am-startup-status')).toBeVisible();
 await expect(page.getByRole('textbox',{name:'Поиск песни'})).toBeVisible({timeout:15000});
 expect(attempts).toBe(2);await expect(page).toHaveURL(/#\/search$/);
});

test('a different Telegram launch cancels the old reconnect before retrying',async({page})=>{
 await mockApi(page,'accepted');const signed:string[]=[];
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram$/,route=>{
  if(route.request().method()==='OPTIONS')return route.fallback();
  const data=route.request().postDataJSON().initData;signed.push(new URLSearchParams(data).get('hash')??'');
  return signed.at(-1)==='test-only'?route.abort('internetdisconnected'):route.fallback();
 });
 await page.goto('/#/profile');
 await expect(page.getByText('Не удалось подключиться. Продолжаем попытки…',{exact:true})).toBeVisible();
 await page.evaluate(()=>{
  const app=Reflect.get(window,'Telegram').WebApp;
  app.initData='user='+encodeURIComponent(JSON.stringify({id:43,first_name:'Fresh launch'}))+'&hash=fresh-launch';
  window.dispatchEvent(new Event('online'));
 });
 await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-mini-session-v1')||'null')?.session?.name)).toBe('Fresh launch');
 expect(signed).toEqual(['test-only','fresh-launch']);
});

test('one-time browser OIDC exchange is never resubmitted after connection loss',async({page})=>{
 await mockApi(page);let exchanges=0;
 await page.addInitScript(()=>{if(location.search.includes('code=fixture'))sessionStorage.setItem('anyminus:telegram-oidc-pending',JSON.stringify({state:'fixture-state',verifier:'v'.repeat(43),returnHash:'#/profile',expires:Date.now()+60000}))});
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram\/exchange$/,route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':route.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS'}});
  exchanges++;return route.abort('internetdisconnected');
 });
 await page.clock.install();await page.goto('/?code=fixture&state=fixture-state');
 await expect(page.getByText('Не удалось подтвердить вход через Telegram. Попробуйте ещё раз.')).toBeVisible();
 await page.clock.fastForward(31000);await page.evaluate(()=>window.dispatchEvent(new Event('online')));await page.clock.runFor(1500);
 expect(exchanges).toBe(1);expect(new URL(page.url()).search).toBe('');
 expect(await page.evaluate(()=>sessionStorage.getItem('anyminus:telegram-oidc-pending'))).toBeNull();
});

test('startup notices a pending bundle that never returns and resumes when the host answers',async({page})=>{
 await mockApi(page);await page.clock.install();let assets=0;
 let release!:()=>void;const hold=new Promise<void>(resolve=>{release=resolve});
 await page.route(/\/assets\/index-[\w-]+\.js$/,async route=>{
  if(++assets>1)return route.fallback();
  await hold;await route.abort().catch(()=>{});
 });
 try{
  await page.goto('/#/home',{waitUntil:'commit'});
  await expect.poll(()=>assets).toBe(1);
  await page.clock.runFor(6000);
  await expect(page.locator('#am-startup-status')).toHaveText('Загрузка занимает больше времени. Проверяем соединение…');
  await page.clock.runFor(18000);
  await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible({timeout:15000});
  expect(assets).toBe(2);
 }finally{release()}
});

test('built HTML declares the smoke-verifiable startup shim, app bundle and entry CSS',async({request})=>{
 const response=await request.get('/',{timeout:5000});
 expect(response.ok()).toBe(true);
 const html=await response.text();
 expect(html).toMatch(/<script id="am-app-entry"[^>]+src="\.\/assets\/index-[\w-]+\.js"/);
 expect(html).toMatch(/<link rel="modulepreload"[^>]+href="\.\/assets\/main-[\w-]+\.js"/);
 expect(html).toMatch(/<link rel="preload" as="style"[^>]+href="\.\/assets\/main-[\w-]+\.css"/);
});

test('failed startup CSS leaves the UI unmounted until styled recovery',async({page})=>{
 await mockApi(page);let available=false,failed=0;
 await page.route('**/version.json',route=>available?route.fallback():route.abort('internetdisconnected'));
 await page.route(/\/assets\/main-[\w-]+\.css$/,route=>{
  if(available)return route.fallback();
  failed++;return route.abort('internetdisconnected');
 });
 await page.goto('/#/home');
 await expect(page.locator('#am-startup-status')).toHaveText('Не удалось загрузить приложение. Продолжаем попытки…');
 await expect(page.locator('.app')).toHaveCount(0);
 expect(failed).toBeGreaterThan(0);
 available=true;
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible({timeout:15000});
 const style=page.locator('link[rel="stylesheet"][href*="/assets/main-"]');
 await expect(style).toHaveCount(1);
 expect(await style.evaluate(el=>Boolean((el as HTMLLinkElement).sheet))).toBe(true);
});
