import {test,expect,type Locator} from '@playwright/test';import {mockApi,mockFullAdminAccess} from './fixture';
import {miniAppStartPath} from '../../src/miniAppLinks.mjs';
const sharedLinkPath=async(link:Locator)=>miniAppStartPath(new URL(await link.inputValue()).searchParams.get('startapp'));
test('catalog, artist, sharing and favorite persistence with real IDs',async({page})=>{await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await page.getByRole('button',{name:'В любимое',exact:true}).click();await page.getByRole('button',{name:'Поделиться песней',exact:true}).click();await expect(page.getByRole('textbox',{name:'Ссылка для отправки'})).toHaveValue('https://t.me/anyminusbot?startapp=track_101');await page.getByRole('button',{name:'Закрыть',exact:true}).click();await page.getByRole('button',{name:'Test artist',exact:true}).click();await expect(page.getByRole('heading',{name:'Test artist',exact:true})).toBeVisible();await page.getByRole('button',{name:'Готовые караоке',exact:true}).click();await page.getByRole('button',{name:'Test song one',exact:true}).waitFor();await page.getByRole('navigation').getByRole('button',{name:'Любимое'}).click();await page.reload();await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible()});
test('shared track link loads both stems from API without local cache',async({page})=>{const api=await mockApi(page);await page.goto('/#/track/101');await expect(page.getByRole('heading',{name:'Test song one'})).toBeVisible();await expect.poll(()=>api.media).toBe(2);await expect(page.getByRole('region',{name:'Плеер караоке'})).toBeVisible();await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:10000});await expect(page.getByRole('button',{name:'Открыть караоке'})).toHaveCount(0);await expect(page.getByRole('button',{name:'Проверить статус'})).toHaveCount(0)});

test('shared ready link retries a transient exact catalog failure without calling provider metadata',async({page})=>{
 const api=await mockApi(page);let attempts=0;let firstCatalog=true;
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,async route=>{if(firstCatalog){firstCatalog=false;await route.fulfill({status:503,json:{},headers:{'Access-Control-Allow-Origin':'*'}})}else await route.fallback()});
 await page.route(/^https:\/\/[^/]+\/demo\/track-metadata\/101$/,async route=>{attempts++;await route.fulfill({status:502,json:{error:{code:'provider_unavailable'}},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.goto('/#/track/101');await expect(page.getByRole('heading',{name:'Test song one'})).toBeVisible({timeout:15000});await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});expect(attempts).toBe(0);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});
test('transient 502 on a shared link recovers with one retry',async({page})=>{
 const api=await mockApi(page);let attempts=0;
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,route=>route.fulfill({json:{items:[],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.route(/^https:\/\/[^/]+\/demo\/track-metadata\/101$/,async route=>{attempts++;if(attempts===1)await route.fulfill({status:502,json:{},headers:{'Access-Control-Allow-Origin':'*'}});else await route.fallback()});
 await page.goto('/#/track/101');await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});expect(attempts).toBe(2);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});

test('shared ready link opens without auth even when auth is rate limited',async({page})=>{
 const api=await mockApi(page);let auth=0;await page.route(/^https:\/\/[^/]+\/demo\/auth$/,async route=>{auth++;await route.fulfill({status:429,json:{},headers:{'Access-Control-Allow-Origin':'*','Retry-After':'30'}})});
 await page.goto('/#/track/101');await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});expect(auth).toBe(0);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);expect(api.requests.filter(p=>p.startsWith('/demo/track-metadata/'))).toHaveLength(0);
});
test('rate limited cold link does not issue repeated auth requests before cooldown',async({page})=>{
 await mockApi(page);let auth=0;await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,route=>route.fulfill({json:{items:[],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.route(/^https:\/\/[^/]+\/demo\/auth$/,async route=>{if(route.request().method()==='OPTIONS'){await route.fallback();return}auth++;await route.fulfill({status:429,json:{},headers:{'Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'Retry-After','Retry-After':'30'}})});
 await page.goto('/#/track/24442527');await expect(page.getByRole('alert')).toContainText('HTTP 429');await page.getByRole('button',{name:'Повторить',exact:true}).click();await expect(page.getByRole('alert')).toContainText('HTTP 429');expect(auth).toBe(1);
});

test('cold link resolves a deep catalog track by exact ID in one request without auth or SDK',async({page})=>{
 const api=await mockApi(page);const queries:string[]=[];let auth=0,metadata=0;
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,async route=>{
  const url=new URL(route.request().url());queries.push(url.search);
  await route.fulfill({json:{items:url.searchParams.get('providerTrackId')==='330786'?[{providerTrackId:'330786',title:'Real title from exact lookup',artist:'Real artist',durationSeconds:8,pairOperationId:'00000000-0000-4000-8000-000000000001',lyricsFormat:'LRC'}]:[],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}});
 });
 await page.route(/^https:\/\/[^/]+\/demo\/auth$/,async route=>{auth++;await route.fulfill({status:502,json:{},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.route(/^https:\/\/[^/]+\/demo\/track-metadata\/330786$/,async route=>{metadata++;await route.fulfill({status:502,json:{},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.goto('/#/track/330786');await expect(page.getByRole('heading',{name:'Real title from exact lookup'})).toBeVisible();await expect(page.getByRole('button',{name:'Real artist',exact:true})).toBeVisible();await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});expect(queries).toEqual(['?providerTrackId=330786']);expect(auth).toBe(0);expect(metadata).toBe(0);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});
test('shared link recovers from a transient auth gateway error',async({page})=>{
 const api=await mockApi(page);let attempts=0;
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,route=>route.fulfill({json:{items:[],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.route(/^https:\/\/[^/]+\/demo\/auth$/,async route=>{if(route.request().method()==='OPTIONS'){await route.fallback();return}attempts++;if(attempts===1)await route.fulfill({status:502,json:{},headers:{'Access-Control-Allow-Origin':'*'}});else await route.fallback()});
 await page.goto('/#/track/101');await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});expect(attempts).toBe(2);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});

import {readFileSync} from 'node:fs';
import {buildVersion} from '../../src/build-version.mjs';
import type {WebSocketRoute} from '@playwright/test';
const pkg=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8'));
const appVersion=buildVersion(pkg.version,process.env.GITHUB_RUN_NUMBER,process.env.GITHUB_RUN_ATTEMPT);
test('home and profile display the package version',async({page})=>{await mockApi(page);await page.goto('/#/home');await expect(page.locator('.brand-header .app-version')).toHaveText('v'+appVersion);await page.getByRole('navigation').getByRole('button',{name:'Профиль',exact:true}).click();await expect(page.getByText('ANYMINUS '+appVersion,{exact:true})).toBeVisible()});

test('published release notice is global, does not reload automatically, and supports later or explicit reload',async({page})=>{
 test.skip(process.env.VITE_APP_UPDATE_SOCKET_REQUIRED==='true','Legacy handoff is deliberately disabled in socket-only rollout');
 await mockApi(page);let published=appVersion;let requests=0;
 await page.route(/\/version\.json(?:\?|$)/,r=>{requests++;return r.fulfill({json:{schemaVersion:1,version:published,highlights:['Новый темп','Переход к артисту']}})});
 await page.goto('/#/home');const notice=page.getByRole('complementary',{name:'Уведомление об обновлении'});await expect.poll(()=>requests).toBeGreaterThan(0);await expect(notice).toHaveCount(0);
 await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 published='999.1.0';await page.waitForTimeout(3100);await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await expect(notice).toContainText('v999.1.0');await expect(notice).toContainText('Новый темп');await expect(notice).toContainText('Переход к артисту');await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect(page).toHaveURL(/#\/track\/101$/);
 const handle=notice.getByRole('button',{name:'Позже'});await expect(handle).toHaveClass('ds-dismiss-handle');
 const box=(await handle.boundingBox())!;const x=box.x+box.width/2,y=box.y+box.height/2;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-18,{steps:4});await page.mouse.up();await expect(notice).toBeVisible();
 await expect(notice).not.toHaveClass(/is-swipe-settling/);
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+60,y,{steps:5});await page.mouse.up();await expect(notice).toBeVisible();
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-100,{steps:8});await page.mouse.up();await expect(notice).toHaveCount(0);
 published='999.2.0';await page.waitForTimeout(3100);await page.evaluate(()=>window.dispatchEvent(new Event('online')));await expect(notice).toContainText('v999.2.0');
 published=appVersion;await Promise.all([page.waitForEvent('load'),notice.getByRole('button',{name:'Обновить страницу'}).click()]);await expect(page).toHaveURL(/#\/track\/101$/);await expect(notice).toHaveCount(0);
});
test('release socket replays a verified snapshot, replaces HTTP checking, and never reloads automatically',async({page})=>{
 test.skip(pkg.anyminusChannel!=='production','Production release announcements are not shown on other channels');
 await mockApi(page);let gets=0,connected:WebSocketRoute|null=null;let opens=0;
 await page.route(/\/version\.json(?:\?|$)/,r=>{gets++;return r.fulfill({json:{schemaVersion:1,version:appVersion}})});
 await page.route(/^https:\/\/[^/]+\/demo\/notifications\/ticket$/,r=>{
  const req=r.request(),headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
  expect(req.headers().authorization).toBeUndefined();
  expect(req.postDataJSON()).toEqual({trackIds:[],appUpdates:true});
  return r.fulfill({json:{ticket:'public.fixture'},headers});
 });
 await page.routeWebSocket(/^wss:\/\/[^/]+\/demo\/notifications\/ws$/,socket=>{
  opens++;connected=socket;socket.send(JSON.stringify({v:1,type:'subscribed'}));
  socket.send(JSON.stringify({v:1,type:'app.updated',version:appVersion}));
  socket.onMessage(data=>{if(data==='ping')socket.send('pong')});
 });
 await page.goto('/#/home');await expect.poll(()=>opens).toBe(1);
 const notice=page.getByRole('complementary',{name:'Уведомление об обновлении'});
 await expect(notice).toHaveCount(0);
 (connected as WebSocketRoute|null)?.send(JSON.stringify({v:1,type:'app.updated',version:'999.1.0',highlights:['Новый темп']}));
 await expect(notice).toContainText('v999.1.0');
 await expect(notice).toContainText('Новый темп');await expect(page).toHaveURL(/#\/home$/);
 const before=gets;await page.waitForTimeout(3200);await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('online'))});
 await expect(notice).toBeVisible();await page.waitForTimeout(400);expect(gets).toBe(before);expect(opens).toBe(1);
 await notice.getByRole('button',{name:'Позже'}).click();await expect(notice).toHaveCount(0);
});
test('built Pages artifact exposes exactly its packaged version',async({request})=>{const r=await request.get('/version.json');expect(r.ok()).toBeTruthy();const manifest=await r.json();expect(manifest).toMatchObject({schemaVersion:1,version:appVersion});expect(manifest.highlights.length).toBeLessThanOrEqual(2)});


test('optional playback settings travel in the song link without overwriting recipient preferences',async({page})=>{
 await mockApi(page);await page.addInitScript(()=>{if(!sessionStorage.getItem('share-preset-test')){localStorage.setItem('anyminus:music','70');localStorage.setItem('anyminus:vocals','15');sessionStorage.setItem('share-preset-test','1')}});
 await page.goto('/#/track/101?music=85&vocals=23&musicMuted=0&vocalsMuted=1&pitch=-2&speed=1.2');
 await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});await expect(page.getByRole('slider',{name:'Музыка',exact:true})).toHaveValue('85');await expect(page.getByRole('button',{name:'Приглушить: Голос артиста'})).toHaveAttribute('aria-pressed','true');
 await expect(page.getByLabel('Тональность в полутонах')).toHaveText('-2');await expect(page.getByLabel('Скорость воспроизведения')).toHaveText('1.2×');
 await page.getByRole('button',{name:'Поделиться песней',exact:true}).click();const sheet=page.getByRole('dialog',{name:'Поделиться песней'}),checkbox=sheet.getByRole('checkbox',{name:/Передать настройки воспроизведения/}),link=sheet.getByRole('textbox',{name:'Ссылка для отправки'});
 await expect(checkbox).not.toBeChecked();await expect(link).toHaveValue('https://t.me/anyminusbot?startapp=track_101');await checkbox.check();await expect.poll(()=>sharedLinkPath(link)).toMatch(/music=85&vocals=23&musicMuted=0&vocalsMuted=1&pitch=-2&speed=1\.2$/);await checkbox.uncheck();await expect(link).toHaveValue('https://t.me/anyminusbot?startapp=track_101');await sheet.getByRole('button',{name:'Закрыть',exact:true}).click();
 expect(await page.evaluate(()=>localStorage.getItem('anyminus:music'))).toBe('70');expect(await page.evaluate(()=>localStorage.getItem('anyminus:vocals'))).toBe('15');
 await page.evaluate(()=>{location.hash='#/track/101'});await expect(page.getByRole('slider',{name:'Музыка',exact:true})).toHaveValue('100');await expect(page.getByRole('slider',{name:'Голос артиста',exact:true})).toHaveValue('15');await expect(page.getByLabel('Тональность в полутонах')).toHaveText('0');await expect(page.getByLabel('Скорость воспроизведения')).toHaveText('1.0×');
});


test('share time is separately optional and opens both stems at the captured source position',async({page})=>{
 await mockApi(page);await page.goto('/#/track/101?t=3');const slider=page.getByRole('slider',{name:'Позиция песни'});
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await page.getByRole('button',{name:'Пауза',exact:true}).click();await expect(page.getByRole('button',{name:'Воспроизвести',exact:true})).toBeVisible();await expect(slider).toBeEnabled();await slider.press('Home');await expect(slider).toHaveValue('0');const max=Number(await slider.getAttribute('max')),box=await slider.boundingBox();if(!box||!Number.isFinite(max)||max<3.3)throw Error('Timeline not ready');await slider.click({position:{x:8+(box.width-16)*3.3/max,y:box.height/2}});await expect.poll(async()=>Number(await slider.inputValue())).toBeGreaterThanOrEqual(3.1);for(let i=0;i<5;i++){const value=Number(await slider.inputValue());if(Math.abs(value-3.3)<.05)break;const step=value<3.3?.1:-.1;await slider.press(step>0?'ArrowRight':'ArrowLeft');await expect.poll(async()=>Number(await slider.inputValue())).toBeCloseTo(value+step,1);}await expect.poll(async()=>Number(await slider.inputValue())).toBeCloseTo(3.3,1);
 await page.getByRole('button',{name:'Поделиться песней',exact:true}).click();const sheet=page.getByRole('dialog',{name:'Поделиться песней'}),time=sheet.getByRole('checkbox',{name:/Передать таймкод песни/}),settings=sheet.getByRole('checkbox',{name:/Передать настройки воспроизведения/}),link=sheet.getByRole('textbox',{name:'Ссылка для отправки'});
 await expect(time).not.toBeChecked();await expect(settings).not.toBeChecked();await expect(sheet.getByText('Начать воспроизведение с 0:03')).toBeVisible();await expect(link).toHaveValue('https://t.me/anyminusbot?startapp=track_101');
 await time.check();await expect.poll(()=>sharedLinkPath(link)).toBe('/track/101?t=3');await settings.check();await expect.poll(()=>sharedLinkPath(link)).toMatch(/music=\d+&.*&t=3$/);await time.uncheck();await expect.poll(()=>sharedLinkPath(link)).not.toMatch(/[?&]t=/);await settings.uncheck();await expect(link).toHaveValue('https://t.me/anyminusbot?startapp=track_101');
 await sheet.getByRole('button',{name:'Закрыть',exact:true}).click();
 await page.evaluate(()=>{location.hash='#/track/101?t=5'});await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect.poll(async()=>Number(await slider.inputValue())).toBeGreaterThanOrEqual(4.9);
 await page.getByRole('button',{name:'Пауза',exact:true}).click();expect(Number(await slider.inputValue())).toBeLessThan(8);
 await page.evaluate(()=>{location.hash='#/track/101?t=900'});await expect(page.getByRole('heading',{name:'Выбрать другую песню исполнителя'})).toBeVisible();await expect(page.getByRole('button',{name:'Воспроизвести',exact:true})).toBeVisible();
});

test('cold shared link shows only loading feedback and falls back from stalled exact catalog',async({page})=>{
 const api=await mockApi(page);let release!:()=>void;const wait=new Promise<void>(resolve=>{release=resolve});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,async route=>{await wait;await route.fulfill({json:{items:[],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}).catch(()=>{})});
 await page.goto('/#/track/101');
 try{
 const card=page.getByRole('region',{name:'Информация о песне'});await expect(card).toBeVisible();await expect(card.getByText('ID: 101')).toHaveCount(0);await expect(card.locator('.artwork')).toHaveCount(0);await expect(card.getByRole('status')).toContainText('Загрузка песни');await expect(page.getByRole('button',{name:'Создать караоке'})).toHaveCount(0);
 await expect(page.getByRole('heading',{name:'Test song one',exact:true})).toBeVisible({timeout:15000});await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});expect(api.enqueued).toBe(0);
 }finally{release()}
});
test('missing metadata keeps a usable card and retries without inventing title or readiness',async({page})=>{
 const api=await mockApi(page);let attempts=0;
 const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,OPTIONS'};
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>r.fulfill({json:{items:[],nextCursor:null},headers}));
 await page.route(/^https:\/\/[^/]+\/demo\/track-metadata\/36016832$/,r=>{if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});attempts++;return attempts===1?r.fulfill({status:404,json:{},headers}):r.fulfill({json:{providerTrackId:'36016832',title:'Recovered title',artist:'Recovered artist',durationMs:8000,lyricsSyncAvailable:true},headers})});
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers}):r.fulfill({json:{state:'none'},headers}));
 await page.goto('/#/track/36016832');const card=page.getByRole('region',{name:'Информация о песне'});await expect(card.getByRole('alert')).toBeVisible();await expect(card.getByText('ID: 36016832')).toHaveCount(0);await expect(card.getByRole('button',{name:/Скопировать Track ID/})).toHaveCount(0);await expect(card.locator('.artwork')).toBeVisible();await expect(page.getByRole('button',{name:'Создать караоке'})).toHaveCount(0);await card.getByRole('button',{name:'Повторить',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Recovered title',exact:true})).toBeVisible();await expect(card).toHaveCount(0);expect(attempts).toBe(2);expect(api.enqueued).toBe(0);
});

test('slow provider metadata cannot block a verified ready track',async({page})=>{
 const api=await mockApi(page);let release!:()=>void;const wait=new Promise<void>(resolve=>{release=resolve});
 const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,OPTIONS'};
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>r.fulfill({json:{items:[],nextCursor:null},headers}));
 await page.route(/^https:\/\/[^/]+\/demo\/track-metadata\/101$/,async r=>{if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});await wait;await r.fulfill({status:502,json:{},headers}).catch(()=>{})});
 try{
  await page.goto('/#/track/101');
  await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:20000});
  expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
 }finally{release()}
});

test('cold shared link downloads both stems without relying on browser cookies',async({page})=>{
 const api=await mockApi(page);
 const ticket='v1.abcdefghijklmnop.testOpaqueTicket';
 let playback=0;const requested:string[]=[];
 const cors=(origin:string)=>({'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'content-type,authorization,x-anyminus-media-ticket,range,x-anyminus-media-protocol','Access-Control-Allow-Methods':'GET,POST,OPTIONS'});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/playback$/,async route=>{
  const req=route.request(),headers=cors(req.headers().origin||'http://127.0.0.1:4173');
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  playback++;const body=req.postDataJSON();expect(body.mediaTicket).toBe(true);expect(req.headers()['x-anyminus-media-protocol']).toBe('2');
  const pair=body.pairOperationId;
  await route.fulfill({headers,json:{pairOperationId:pair,durationSeconds:8,instrumental:'/demo/catalog/media/'+pair+'/instrumental',vocals:'/demo/catalog/media/'+pair+'/vocals',mediaTicket:ticket,mediaTicketExpiresIn:300}});
 });
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/(instrumental|vocals)$/,async route=>{
  const req=route.request(),headers=cors(req.headers().origin||'http://127.0.0.1:4173');
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  expect(req.headers()['x-anyminus-media-ticket']).toBe(ticket);
  expect(req.headers()['x-anyminus-media-protocol']).toBe('2');
  requested.push(req.url().split('/').at(-1)!);
  return route.fallback();
 });
 await page.goto('/#/track/101');
 await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:20000});
 expect(playback).toBe(1);expect(requested.sort()).toEqual(['instrumental','vocals']);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});

test('build channel marker and manifest match package',async({page,request})=>{await mockApi(page);await page.goto('/#/home');await expect(page.locator('.app')).toHaveAttribute('data-channel',pkg.anyminusChannel);const marker=page.locator('.experimental-label');if(pkg.anyminusChannel==='experimental')await expect(marker).toHaveText('EXP');else await expect(marker).toHaveCount(0);const manifest=await (await request.get('/version.json')).json();expect(manifest.channel).toBe(pkg.anyminusChannel);expect(manifest.version).toBe(appVersion)});


test('Mini App shares Telegram deep links and opens public tracks from startapp',async({page})=>{
 await mockApi(page,'accepted');
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.goto('/?tgWebAppStartParam=track_101');
 await expect(page.getByRole('region',{name:'Плеер караоке'})).toBeVisible();
 await page.getByRole('button',{name:'Поделиться песней',exact:true}).click();
 const sheet=page.getByRole('dialog',{name:'Поделиться песней'});
 await expect(sheet.locator('[data-share-template=spotlight]')).toContainText('Test song one');
 const link=sheet.getByRole('textbox',{name:'Ссылка для отправки'});
 await expect(link).toHaveValue('https://t.me/anyminusbot?startapp=track_101');
 await sheet.getByRole('checkbox',{name:/Передать настройки воспроизведения/}).check();
 const encoded=new URL(await link.inputValue()).searchParams.get('startapp')!;
 expect(encoded).toMatch(/^am1_[A-Za-z0-9_-]+$/);
 await page.goto('/?tgWebAppStartParam='+encoded);
 await expect(page.getByRole('region',{name:'Плеер караоке'})).toBeVisible();
 await expect(page).toHaveURL(/#\/track\/101\?music=/);
});


test('global notices clear Telegram native fullscreen controls but browser offset is unchanged',async({page})=>{
 await mockApi(page);await page.route(/\/version\.json(?:\?|$)/,r=>r.fulfill({json:{schemaVersion:1,version:'999.1.0',highlights:[]}}));
 await page.addInitScript(()=>{if(!location.search.includes('miniTest=1'))return;Object.defineProperty(window,'Telegram',{configurable:true,value:{WebApp:{initData:'test-only',platform:'ios',isFullscreen:true,safeAreaInset:{top:48},contentSafeAreaInset:{top:44},ready:()=>{},expand:()=>{},isVersionAtLeast:()=>true}}})});
 await page.goto('/?miniTest=1#/home');await expect(page.locator('html')).toHaveAttribute('data-telegram-fullscreen','');await expect(page.locator('.global-notices')).toHaveCSS('top','102px');
 await page.goto('/#/home');await expect(page.locator('html')).not.toHaveAttribute('data-telegram-fullscreen','');await expect(page.locator('.global-notices')).toHaveCSS('top','10px');
});

test('shared share sheet traps tab focus and closes with Escape',async({page})=>{
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 const trigger=page.getByRole('button',{name:'Поделиться песней',exact:true});await expect(trigger).toBeVisible();await trigger.click();
 const sheet=page.getByRole('dialog',{name:'Поделиться песней'});await expect(sheet).toBeVisible();await expect(sheet).toHaveClass(/ds-bottom-sheet/);
 const first=sheet.getByRole('button',{name:'Закрыть',exact:true}),last=sheet.getByRole('button',{name:'Отправить…',exact:true});
 await last.focus();await page.keyboard.press('Tab');await expect(first).toBeFocused();await page.keyboard.press('Shift+Tab');await expect(last).toBeFocused();
 await page.keyboard.press('Escape');await expect(sheet).toHaveCount(0);await expect(trigger).toBeFocused();
});

test('shared empty favorites state offers the existing search action',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:320,height:664});await page.goto('/#/favorites');
 const empty=page.locator('.ds-empty');await expect(empty.getByRole('heading',{name:'Твои любимые песни'})).toBeVisible();await empty.getByRole('button',{name:'Найти песни'}).click();await expect(page).toHaveURL(/#\/search$/);
 await expect(page.getByRole('textbox',{name:'Поиск песни'})).toBeVisible();
});


test('guest can see support but must sign in before opening chat',async({page})=>{
 await mockApi(page);await page.goto('/#/profile');
 const support=page.getByRole('button',{name:'Написать в поддержку',exact:true});await expect(support).toBeVisible();await support.click();
 const sheet=page.getByRole('dialog',{name:'Необходима авторизация'});await expect(sheet).toBeVisible();await expect(sheet).toContainText('Для обращения в поддержку войдите через Telegram.');await expect(sheet.getByRole('button',{name:'Войти через Telegram',exact:true})).toBeVisible();await sheet.getByRole('button',{name:'Отмена',exact:true}).click();await expect(support).toBeVisible();await expect(page).toHaveURL(/#\/profile$/);
});
test('verified account can open the public support bot link',async({page})=>{
 await mockApi(page,'accepted');await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.evaluate(()=>{const app=(window as unknown as {Telegram:{WebApp:{openTelegramLink?:(url:string)=>void;close?:()=>void}}}).Telegram.WebApp;const calls:string[]=[];Reflect.set(window,'__supportCalls',calls);app.openTelegramLink=(url:string)=>{calls.push(url)};app.close=()=>{calls.push('close')}});
 await page.getByRole('button',{name:'Написать в поддержку',exact:true}).click();await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__supportCalls'))).toEqual(['https://t.me/anyminusbot?start=support','close']);
});


test('verified admin Mini App architecture link opens natively without closing the app',async({page})=>{
 await mockApi(page,'accepted');await mockFullAdminAccess(page);await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.evaluate(()=>{const app=(window as unknown as {Telegram:{WebApp:{openLink?:(url:string)=>void;close?:()=>void}}}).Telegram.WebApp;const calls:string[]=[];Reflect.set(window,'__externalCalls',calls);app.openLink=url=>calls.push(url);app.close=()=>calls.push('close')});
 const link=page.getByRole('link',{name:'Архитектура проекта',exact:true});await link.click();
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__externalCalls'))).toEqual(['https://anyminus.github.io/app/architecture/']);
 await expect(page).toHaveURL(/#\/profile$/);await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
});


test('guest Mini App shares direct links for songs and artists',async({page})=>{
 await mockApi(page,'rejected');
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async(value:string)=>{Reflect.set(window,'__linkCopied',value)}}});
  Object.defineProperty(navigator,'share',{configurable:true,value:async(value:ShareData)=>{Reflect.set(window,'__linkSent',value.url)}});
 });
 await page.goto('/#/track/101');await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled();
 const share=page.getByRole('button',{name:'Поделиться песней',exact:true});await share.click();
 const link=page.getByRole('textbox',{name:'Ссылка для отправки'});await expect(link).toHaveValue('https://t.me/anyminusbot?startapp=track_101');
 await page.getByRole('checkbox',{name:/Передать настройки воспроизведения/}).check();
 await page.getByRole('checkbox',{name:/Передать таймкод песни/}).check();
 await expect(link).toHaveValue(/^https:\/\/t\.me\/anyminusbot\?startapp=am1_/);
 const withOptions=await link.inputValue();await page.getByRole('button',{name:'Копировать ссылку',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__linkCopied'))).toBe(withOptions);
 await share.click();const plain=await link.inputValue();await page.getByRole('button',{name:/^(Отправить…|Отправить в Telegram)$/}).click();
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__linkSent'))).toBe(plain);
 await page.goto('/#/artist/Test%20artist');await page.getByRole('button',{name:'Поделиться артистом',exact:true}).click();
 await expect(link).toHaveValue(/^https:\/\/t\.me\/anyminusbot\?startapp=am1_/);
 const artist=await link.inputValue();await page.getByRole('button',{name:'Отправить…',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__linkSent'))).toBe(artist);
});
test('late Telegram SDK context overrides browser mode for share URLs',async({page})=>{
 await mockApi(page);await page.goto('/#/profile');await expect(page.getByRole('button',{name:'Войти через Telegram',exact:true})).toBeVisible();
 await page.evaluate(()=>Object.defineProperty(window,'Telegram',{configurable:true,value:{WebApp:{platform:'ios',initData:''}}}));
 await page.goto('/#/track/101');await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled();
 await page.getByRole('button',{name:'Поделиться песней',exact:true}).click();
 await expect(page.getByRole('textbox',{name:'Ссылка для отправки'})).toHaveValue('https://t.me/anyminusbot?startapp=track_101');
});


test('stale ready playback 404 rechecks catalog and returns to song details without downloading or enqueueing',async({page})=>{
 const api=await mockApi(page);let grants=0,statusChecks=0;
 const headers=(origin:string)=>({'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'content-type, authorization, x-anyminus-media-protocol','Access-Control-Allow-Methods':'GET, POST, OPTIONS'});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/playback$/,async route=>{const req=route.request(),h=headers(req.headers().origin||'http://127.0.0.1:4173');if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:h});grants++;return route.fulfill({status:404,json:{error:'not_found'},headers:h})});
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,async route=>{const req=route.request(),h=headers(req.headers().origin||'http://127.0.0.1:4173');if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:h});statusChecks++;return route.fulfill({json:{state:'none'},headers:h})});
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect.poll(()=>statusChecks).toBeGreaterThan(0);await expect(page.getByRole('region',{name:'Плеер караоке'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:/^(Создать караоке|Войти через Telegram)$/})).toBeVisible();
 await expect(page.getByText('API HTTP 404',{exact:true})).toHaveCount(0);expect(grants).toBe(1);expect(api.media).toBe(0);expect(api.enqueued).toBe(0);
});


test('terminal lyric preparation failure stops spinner and manual check is read-only',async({page})=>{
 const api=await mockApi(page);let checks=0;
 const cors=(origin:string)=>({'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'content-type, authorization, x-anyminus-media-protocol, x-anyminus-media-ticket','Access-Control-Allow-Methods':'GET, POST, OPTIONS'});
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,async r=>{const h=cors(r.request().headers().origin||'http://127.0.0.1:4173');return r.fulfill(r.request().method()==='OPTIONS'?{status:204,headers:h}:{json:{state:'ready',pairOperationId:'00000000-0000-4000-8000-000000000001',lyricsFormat:null},headers:h})});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,async r=>{const h=cors(r.request().headers().origin||'http://127.0.0.1:4173');if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:h});checks++;return r.fulfill({status:503,json:{state:'transient_error',format:'LRC',lines:[],preparationState:'failed'},headers:h})});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,async r=>r.fulfill({json:{items:[{providerTrackId:'101',title:'Test song one',artist:'Test artist',durationSeconds:8,pairOperationId:'00000000-0000-4000-8000-000000000001',lyricsFormat:null}],nextCursor:null},headers:cors(r.request().headers().origin||'http://127.0.0.1:4173')}));
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByText('Не удалось подготовить текст',{exact:true})).toBeVisible();
 await expect(page.getByText('Проверяем готовность текста…',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Повторить загрузку текста'})).toHaveCount(0);
 await page.getByRole('button',{name:'Проверить готовность текста'}).click();
 await expect.poll(()=>checks).toBe(2);await expect(page.getByText('Не удалось подготовить текст',{exact:true})).toBeVisible();
 expect(api.enqueued).toBe(0);expect(api.media).toBe(0);
});

test('per-song playback persistence is disabled even for existing opted-in profiles',async({page})=>{
 await mockApi(page);
 const previous={music:48,vocals:67,musicMuted:false,vocalsMuted:false,pitch:0,speed:1};
 await page.addInitScript(saved=>{
  if(sessionStorage.getItem('playback-persistence-fixture'))return;
  sessionStorage.setItem('playback-persistence-fixture','1');
  localStorage.setItem('anyminus:remember-song-playback','true');
  localStorage.setItem('anyminus:song-playback-v1:101',JSON.stringify(saved));
 },previous);
 await page.goto('/#/track/101');
 await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});
 const music=page.getByRole('slider',{name:'Музыка',exact:true}),vocals=page.getByRole('slider',{name:'Голос артиста',exact:true});
 await expect(music).toHaveValue('100');await expect(vocals).toHaveValue('15');
 await music.fill('60');await vocals.fill('35');
 await expect(music).toHaveValue('60');await expect(vocals).toHaveValue('35');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus:song-playback-v1:101')??'null'))).toEqual(previous);
 await page.reload();
 await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});
 await expect(music).toHaveValue('100');await expect(vocals).toHaveValue('15');
 await page.goto('/#/settings');
 await expect(page.getByRole('heading',{name:'Настройки',exact:true})).toBeVisible();
 await expect(page.getByText('Сохранять настройки воспроизведения караоке',{exact:true})).toHaveCount(0);
});

// A valid eight-second WAV with a RIFF padding chunk exercises the old 19 MB boundary without decoding a huge duration.
test('downloads and caches a stem larger than the former 19 MB limit',async({page})=>{
 await mockApi(page);
 const audioBytes=384000,padding=20_000_000;
 const wav=Buffer.alloc(44+audioBytes+8+padding);
 wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(audioBytes,40);wav.write('JUNK',44+audioBytes);wav.writeUInt32LE(padding,48+audioBytes);
 let downloads=0;
 await page.route(/[/]demo[/]catalog[/]media[/][^/]+[/]instrumental$/,async route=>{
  if(route.request().method()==='OPTIONS'){await route.fallback();return}
  downloads++;await route.fulfill({body:wav,contentType:'audio/wav',headers:{'Access-Control-Allow-Origin':route.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true','Access-Control-Expose-Headers':'content-length','Content-Length':String(wav.length)}});
 });
 await page.goto('/#/track/101');await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:30000});expect(downloads).toBe(1);
 await page.reload();await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:30000});expect(downloads).toBe(1);
});
