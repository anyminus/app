import {test,expect} from '@playwright/test';import {mockApi} from './fixture';
test('catalog, artist, sharing and favorite persistence with real IDs',async({page})=>{await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await page.getByRole('button',{name:'В любимое',exact:true}).click();await page.getByRole('button',{name:'Поделиться песней',exact:true}).click();await expect(page.getByRole('textbox',{name:'Ссылка для отправки'})).toHaveValue(/#\/track\/101$/);await page.getByRole('button',{name:'Закрыть',exact:true}).click();await page.getByRole('button',{name:'Test artist',exact:true}).click();await expect(page.getByRole('heading',{name:'Test artist',exact:true})).toBeVisible();await page.getByRole('button',{name:'Готовые караоке',exact:true}).click();await page.getByRole('button',{name:'Test song one',exact:true}).waitFor();await page.getByRole('navigation').getByRole('button',{name:'Любимое'}).click();await page.reload();await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible()});
test('shared track link loads both stems from API without local cache',async({page})=>{const api=await mockApi(page);await page.goto('/#/track/101');await expect(page.getByRole('heading',{name:'Test song one'})).toBeVisible();await expect.poll(()=>api.media).toBe(2);await expect(page.getByRole('region',{name:'Плеер караоке'})).toBeVisible();await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:10000});await expect(page.getByRole('button',{name:'Открыть караоке'})).toHaveCount(0);await expect(page.getByRole('button',{name:'Проверить статус'})).toHaveCount(0)});

test('shared ready link survives persistent upstream metadata HTTP 502',async({page})=>{
 const api=await mockApi(page);let attempts=0;let firstCatalog=true;
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,async route=>{if(firstCatalog){firstCatalog=false;await route.fulfill({status:503,json:{},headers:{'Access-Control-Allow-Origin':'*'}})}else await route.fallback()});
 await page.route(/^https:\/\/[^/]+\/demo\/track-metadata\/101$/,async route=>{attempts++;await route.fulfill({status:502,json:{error:{code:'provider_unavailable'}},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.goto('/#/track/101');await expect(page.getByRole('heading',{name:'Test song one'})).toBeVisible({timeout:15000});await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});expect(attempts).toBe(2);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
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

test('shared track beyond first catalog page uses real title and artist without auth or metadata',async({page})=>{
 const api=await mockApi(page);let pages=0,auth=0;
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,async route=>{pages++;const cursor=new URL(route.request().url()).searchParams.get('cursor');await route.fulfill({json:cursor?{items:[{providerTrackId:'330786',title:'Real title from second page',artist:'Real artist',durationSeconds:8,pairOperationId:'00000000-0000-4000-8000-000000000001'}],nextCursor:null}:{items:[],nextCursor:'101'},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.route(/^https:\/\/[^/]+\/demo\/auth$/,async route=>{auth++;await route.fulfill({status:502,json:{},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.goto('/#/track/330786');await expect(page.getByRole('heading',{name:'Real title from second page'})).toBeVisible();await expect(page.getByRole('button',{name:'Real artist',exact:true})).toBeVisible();await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});expect(pages).toBe(2);expect(auth).toBe(0);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});
test('shared link recovers from a transient auth gateway error',async({page})=>{
 const api=await mockApi(page);let attempts=0;
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,route=>route.fulfill({json:{items:[],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.route(/^https:\/\/[^/]+\/demo\/auth$/,async route=>{if(route.request().method()==='OPTIONS'){await route.fallback();return}attempts++;if(attempts===1)await route.fulfill({status:502,json:{},headers:{'Access-Control-Allow-Origin':'*'}});else await route.fallback()});
 await page.goto('/#/track/101');await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});expect(attempts).toBe(2);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});

import {readFileSync} from 'node:fs';
import {buildVersion} from '../../src/build-version.mjs';
const pkg=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8'));
const appVersion=buildVersion(pkg.version,process.env.GITHUB_RUN_NUMBER,process.env.GITHUB_RUN_ATTEMPT);
test('home and profile display the package version',async({page})=>{await mockApi(page);await page.goto('/#/home');await expect(page.locator('.brand-header .app-version')).toHaveText('v'+appVersion);await page.getByRole('navigation').getByRole('button',{name:'Профиль',exact:true}).click();await expect(page.getByText('ANYMINUS '+appVersion,{exact:true})).toBeVisible()});

test('shared socket delivers release notices without version polling or automatic reload',async({page})=>{
 await mockApi(page);let requests=0,connections=0;
 let socket:{send(message:string):void}|undefined;
 await page.route(/\/version\.json(?:\?|$)/,r=>{requests++;return r.fulfill({json:{schemaVersion:1,version:'999.9.9',highlights:[]}})});
 await page.route(/^https:\/\/[^/]+\/demo\/notifications\/ticket$/,async r=>{
  const req=r.request(),headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
  expect(req.postDataJSON()).toEqual({trackIds:[],appUpdates:true});expect(req.headers().authorization).toBeUndefined();
  return r.fulfill({json:{ticket:'test.ticket'},headers});
 });
 await page.routeWebSocket(/^wss:\/\/[^/]+\/demo\/notifications\/ws$/,ws=>{
  socket=ws;connections++;ws.onMessage(message=>{if(message==='ping')ws.send('pong')});ws.send(JSON.stringify({type:'subscribed',v:1}));
 });
 await page.goto('/#/home');const notice=page.getByRole('complementary',{name:'Уведомление об обновлении'});
 if(pkg.anyminusChannel!=='production'||process.env.VITE_APP_UPDATE_NOTICES_ENABLED!=='true'){
  await page.waitForTimeout(1400);expect(connections).toBe(0);expect(requests).toBe(0);await expect(notice).toHaveCount(0);
  await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('online'))});
  await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();expect(requests).toBe(0);expect(connections).toBe(0);return;
 }
 await expect.poll(()=>connections).toBe(1);await expect(notice).toHaveCount(0);
 await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 const publish=(version:string)=>socket!.send(JSON.stringify({type:'app.updated',v:1,version,highlights:['Новый темп','Переход к артисту']}));
 publish('999.1.0');await expect(notice).toContainText('v999.1.0');await expect(notice).toContainText('Новый темп');await expect(notice).toContainText('Переход к артисту');await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect(page).toHaveURL(/#\/track\/101$/);
 await notice.getByRole('button',{name:'Позже'}).click();await expect(notice).toHaveCount(0);
 publish('999.1.0');publish('999.0.0');publish('invalid');
 await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('online'))});
 await page.waitForTimeout(1200);expect(requests).toBe(0);expect(connections).toBe(1);await expect(notice).toHaveCount(0);
 publish('999.2.0');await expect(notice).toContainText('v999.2.0');
 await Promise.all([page.waitForEvent('load'),notice.getByRole('button',{name:'Обновить страницу'}).click()]);await expect(page).toHaveURL(/#\/track\/101$/);await expect(notice).toHaveCount(0);expect(requests).toBe(0);
});
test('one shared socket wakes the subscribed karaoke order without release polling',async({page})=>{
 await mockApi(page);let ready=false,checks=0,connections=0,versionRequests=0;
 let socket:{send(message:string):void}|undefined;
 await page.addInitScript(()=>localStorage.setItem('anyminus:karaoke-notifications',JSON.stringify({'102':{state:'waiting',requestedAt:Date.now(),track:{providerTrackId:'102',title:'Socket test song',artist:'Test artist',durationMs:8000,pairOperationId:null,providerLyricsFormat:'LRC'}}})));
 await page.route(/\/version\.json(?:\?|$)/,r=>{versionRequests++;return r.fulfill({json:{schemaVersion:1,version:'999.9.9'}})});
 const headers=(origin:string|undefined)=>({'Access-Control-Allow-Origin':origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'POST, GET, OPTIONS'});
 await page.route(/^https:\/\/[^/]+\/demo\/notifications\/ticket$/,async r=>{
  const req=r.request(),h=headers(req.headers().origin);
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:h});
  const body=req.postDataJSON();expect(Array.isArray(body.trackIds)).toBe(true);
  if(body.trackIds.length)expect(body.trackIds).toEqual(['102']);
  return r.fulfill({json:{ticket:'test.ticket'},headers:h});
 });
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status\?providerTrackId=102$/,async r=>{
  const req=r.request(),h=headers(req.headers().origin);
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:h});
  checks++;return r.fulfill({json:ready?{state:'ready',pairOperationId:'00000000-0000-4000-8000-000000000001',lyricsFormat:'LRC',durationSeconds:8}:{state:'queued'},headers:h});
 });
 await page.routeWebSocket(/^wss:\/\/[^/]+\/demo\/notifications\/ws$/,ws=>{socket=ws;connections++;ws.onMessage(m=>{if(m==='ping')ws.send('pong')});ws.send(JSON.stringify({type:'subscribed',v:1}))});
 await page.goto('/#/home');const notice=page.getByRole('complementary',{name:'Уведомление о готовом караоке'});
 await expect.poll(()=>connections).toBe(1);await expect.poll(()=>checks).toBeGreaterThan(0);
 await expect(notice).toHaveCount(0);ready=true;
 socket!.send(JSON.stringify({type:'karaoke.changed',v:1,trackId:'102'}));
 await expect(notice).toContainText('Socket test song',{timeout:5000});expect(versionRequests).toBe(0);
});
test('built Pages artifact exposes exactly its packaged version',async({request})=>{const r=await request.get('/version.json');expect(r.ok()).toBeTruthy();const manifest=await r.json();expect(manifest).toMatchObject({schemaVersion:1,version:appVersion});expect(manifest.highlights.length).toBeLessThanOrEqual(2)});


test('optional playback settings travel in the song link without overwriting recipient preferences',async({page})=>{
 await mockApi(page);await page.addInitScript(()=>{if(!sessionStorage.getItem('share-preset-test')){localStorage.setItem('anyminus:music','70');localStorage.setItem('anyminus:vocals','15');sessionStorage.setItem('share-preset-test','1')}});
 await page.goto('/#/track/101?music=85&vocals=23&musicMuted=0&vocalsMuted=1&pitch=-2&speed=1.2');
 await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});await expect(page.getByRole('slider',{name:'Музыка',exact:true})).toHaveValue('85');await expect(page.getByRole('button',{name:'Приглушить: Голос артиста'})).toHaveAttribute('aria-pressed','true');
 await expect(page.getByLabel('Тональность в полутонах')).toHaveText('-2');await expect(page.getByLabel('Скорость воспроизведения')).toHaveText('1.2×');
 await page.getByRole('button',{name:'Поделиться песней',exact:true}).click();const sheet=page.getByRole('dialog',{name:'Поделиться песней'}),checkbox=sheet.getByRole('checkbox',{name:/Передать настройки воспроизведения/}),link=sheet.getByRole('textbox',{name:'Ссылка для отправки'});
 await expect(checkbox).not.toBeChecked();await expect(link).toHaveValue(/#\/track\/101$/);await checkbox.check();await expect(link).toHaveValue(/music=85&vocals=23&musicMuted=0&vocalsMuted=1&pitch=-2&speed=1\.2$/);await checkbox.uncheck();await expect(link).toHaveValue(/#\/track\/101$/);await sheet.getByRole('button',{name:'Закрыть',exact:true}).click();
 expect(await page.evaluate(()=>localStorage.getItem('anyminus:music'))).toBe('70');expect(await page.evaluate(()=>localStorage.getItem('anyminus:vocals'))).toBe('15');
 await page.evaluate(()=>{location.hash='#/track/101'});await expect(page.getByRole('slider',{name:'Музыка',exact:true})).toHaveValue('100');await expect(page.getByRole('slider',{name:'Голос артиста',exact:true})).toHaveValue('15');await expect(page.getByLabel('Тональность в полутонах')).toHaveText('0');await expect(page.getByLabel('Скорость воспроизведения')).toHaveText('1.0×');
});


test('share time is separately optional and opens both stems at the captured source position',async({page})=>{
 await mockApi(page);await page.goto('/#/track/101?t=3');const slider=page.getByRole('slider',{name:'Позиция песни'});
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await page.getByRole('button',{name:'Пауза',exact:true}).click();await expect(page.getByRole('button',{name:'Воспроизвести',exact:true})).toBeVisible();await expect(slider).toBeEnabled();await slider.press('Home');await expect(slider).toHaveValue('0');const max=Number(await slider.getAttribute('max')),box=await slider.boundingBox();if(!box||!Number.isFinite(max)||max<3.3)throw Error('Timeline not ready');await slider.click({position:{x:8+(box.width-16)*3.3/max,y:box.height/2}});await expect.poll(async()=>Number(await slider.inputValue())).toBeGreaterThanOrEqual(3.1);for(let i=0;i<5;i++){const value=Number(await slider.inputValue());if(Math.abs(value-3.3)<.05)break;const step=value<3.3?.1:-.1;await slider.press(step>0?'ArrowRight':'ArrowLeft');await expect.poll(async()=>Number(await slider.inputValue())).toBeCloseTo(value+step,1);}await expect.poll(async()=>Number(await slider.inputValue())).toBeCloseTo(3.3,1);
 await page.getByRole('button',{name:'Поделиться песней',exact:true}).click();const sheet=page.getByRole('dialog',{name:'Поделиться песней'}),time=sheet.getByRole('checkbox',{name:/Передать таймкод песни/}),settings=sheet.getByRole('checkbox',{name:/Передать настройки воспроизведения/}),link=sheet.getByRole('textbox',{name:'Ссылка для отправки'});
 await expect(time).not.toBeChecked();await expect(settings).not.toBeChecked();await expect(sheet.getByText('Начать воспроизведение с 0:03')).toBeVisible();await expect(link).toHaveValue(/#\/track\/101$/);
 await time.check();await expect(link).toHaveValue(/#\/track\/101\?t=3$/);await settings.check();await expect(link).toHaveValue(/music=\d+&.*&t=3$/);await time.uncheck();await expect(link).not.toHaveValue(/[?&]t=/);await settings.uncheck();await expect(link).toHaveValue(/#\/track\/101$/);
 await sheet.getByRole('button',{name:'Закрыть',exact:true}).click();
 await page.evaluate(()=>{location.hash='#/track/101?t=5'});await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect.poll(async()=>Number(await slider.inputValue())).toBeGreaterThanOrEqual(4.9);
 await page.getByRole('button',{name:'Пауза',exact:true}).click();expect(Number(await slider.inputValue())).toBeLessThan(8);
 await page.evaluate(()=>{location.hash='#/track/101?t=900'});await expect(page.getByRole('heading',{name:'Выбрать другую песню исполнителя'})).toBeVisible();await expect(page.getByRole('button',{name:'Воспроизвести',exact:true})).toBeVisible();
});

test('cold shared link immediately shows a song card and falls back from stalled catalog',async({page})=>{
 const api=await mockApi(page);let release!:()=>void;const wait=new Promise<void>(resolve=>{release=resolve});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,async route=>{await wait;await route.fulfill({json:{items:[],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}).catch(()=>{})});
 await page.goto('/#/track/101');
 try{
 const card=page.getByRole('region',{name:'Информация о песне'});await expect(card).toBeVisible();await expect(card.getByText('ID: 101')).toBeVisible();await expect(card.locator('.artwork')).toBeVisible();await expect(card.getByRole('status')).toContainText('Загрузка песни');await expect(page.getByRole('button',{name:'Создать караоке'})).toHaveCount(0);
 await expect(page.getByRole('heading',{name:'Test song one',exact:true})).toBeVisible({timeout:15000});await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});expect(api.enqueued).toBe(0);
 }finally{release()}
});
test('missing metadata keeps a usable card and retries without inventing title or readiness',async({page})=>{
 const api=await mockApi(page);let attempts=0;
 const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,OPTIONS'};
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>r.fulfill({json:{items:[],nextCursor:null},headers}));
 await page.route(/^https:\/\/[^/]+\/demo\/track-metadata\/36016832$/,r=>{if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});attempts++;return attempts===1?r.fulfill({status:404,json:{},headers}):r.fulfill({json:{providerTrackId:'36016832',title:'Recovered title',artist:'Recovered artist',durationMs:8000,lyricsSyncAvailable:true},headers})});
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers}):r.fulfill({json:{state:'none'},headers}));
 await page.goto('/#/track/36016832');const card=page.getByRole('region',{name:'Информация о песне'});await expect(card.getByRole('alert')).toBeVisible();await expect(card.getByText('ID: 36016832')).toBeVisible();await expect(card.locator('.artwork')).toBeVisible();await expect(page.getByRole('button',{name:'Создать караоке'})).toHaveCount(0);await card.getByRole('button',{name:'Повторить',exact:true}).click();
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
 const sheet=page.getByRole('dialog',{name:'Поделиться песней'}),link=sheet.getByRole('textbox',{name:'Ссылка для отправки'});
 await expect(link).toHaveValue('https://t.me/anyminusbot?startapp=track_101&mode=fullscreen');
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


test('Mini App external architecture link opens natively without closing the app',async({page})=>{
 await mockApi(page,'accepted');await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.evaluate(()=>{const app=(window as unknown as {Telegram:{WebApp:{openLink?:(url:string)=>void;close?:()=>void}}}).Telegram.WebApp;const calls:string[]=[];Reflect.set(window,'__externalCalls',calls);app.openLink=url=>calls.push(url);app.close=()=>calls.push('close')});
 const link=page.getByRole('link',{name:'Архитектура проекта',exact:true});await link.click();
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__externalCalls'))).toEqual(['https://anyminus.github.io/app/architecture/']);
 await expect(page).toHaveURL(/#\/profile$/);await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
});


test('guest Mini App copies and sends only Telegram links, including artist and playback position',async({page})=>{
 await mockApi(page,'rejected');
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async(value:string)=>{Reflect.set(window,'__linkCopied',value)}}});
  Object.defineProperty(navigator,'share',{configurable:true,value:async(value:ShareData)=>{Reflect.set(window,'__linkSent',value.url)}});
 });
 await page.goto('/#/track/101');await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled();
 const share=page.getByRole('button',{name:'Поделиться песней',exact:true});await share.click();
 const link=page.getByRole('textbox',{name:'Ссылка для отправки'});await expect(link).toHaveValue('https://t.me/anyminusbot?startapp=track_101&mode=fullscreen');
 await page.getByRole('checkbox',{name:/Передать настройки воспроизведения/}).check();
 await page.getByRole('checkbox',{name:/Передать таймкод песни/}).check();
 await expect(link).toHaveValue(/^https:\/\/t\.me\/anyminusbot\?startapp=am1_/);
 const withOptions=await link.inputValue();await page.getByRole('button',{name:'Копировать ссылку',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__linkCopied'))).toBe(withOptions);
 await share.click();const plain=await link.inputValue();await page.getByRole('button',{name:'Отправить…',exact:true}).click();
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
 await expect(page.getByRole('textbox',{name:'Ссылка для отправки'})).toHaveValue('https://t.me/anyminusbot?startapp=track_101&mode=fullscreen');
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
