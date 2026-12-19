import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

test('guest sees candidates without background checks and opens one without a write',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const state=await mockApi(page);
 const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 const coverUrl='https://avatars.yandex.net/get-music-content/1234/collection/200x200';
 const music={id:'ym-12-34',title:'Новогодние песни',ticket:'test-ticket-music',coverUrl};
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#7533CC"/></svg>';
 await page.route(/\/demo\/playlists\/external\/artwork\/winter\/ym-12-34\.svg$|\/get-music-content\/1234\/collection\/200x200$/,route=>route.fulfill({contentType:'image/svg+xml',body:svg,headers:cors}));
 const spoken={id:'ym-12-35',title:'Праздничные аудиокниги',ticket:'test-ticket-spoken'};
 let requests=0, releaseSearch:()=>void=()=>{};
 const heldSearch=new Promise<void>(resolve=>{releaseSearch=resolve});
 await page.route(/\/demo\/playlists\/external\/search\?/,async route=>{
  expect(route.request().headers().authorization).toBeUndefined();
  await heldSearch;
  const worker=new URL(route.request().url()).origin;
  return route.fulfill({json:{playlists:[{...music,artworkUrl:worker+'/demo/playlists/external/artwork/winter/ym-12-34.svg'},spoken]},headers:cors});
 });
 await page.route(/\/demo\/playlists\/external\/check$/,async route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  expect(route.request().headers().authorization).toBeUndefined();
  const {ticket}=route.request().postDataJSON(); requests++;
  return route.fulfill({json:ticket===music.ticket?{status:'music',musicCount:83}:{status:'not_music'},headers:cors});
 });
 await page.route(/\/demo\/playlists\/external\/resolve$/,route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  expect(route.request().postDataJSON()).toEqual({id:music.id});
  return route.fulfill({json:{...music,status:'music'},headers:cors});
 });
 await page.route(/\/demo\/playlists\/external\/preview$/,route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  expect(route.request().postDataJSON()).toEqual({ticket:music.ticket});
  return route.fulfill({json:{playlist:{id:music.id,title:music.title,trackIds:['101']},musicCount:1},headers:cors});
 });
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Новогодние');
 const rail=page.getByRole('region',{name:'Подборки',exact:true});
 await expect(rail.getByRole('status')).toHaveText('Загрузка…');
 releaseSearch();
 await expect(rail.getByRole('status')).toHaveCount(0);
 await expect(rail.getByText(music.title,{exact:true})).toBeVisible();
 await expect(rail.getByText(spoken.title,{exact:true})).toBeVisible();
 expect(requests).toBe(0);
 const first=rail.locator('.collection-card-open').first();
 await expect(first.locator('.collection-card-generated')).toBeVisible();
 await expect(first.locator('.collection-card-provider-art[data-loaded="true"]')).toHaveAttribute('src',coverUrl);
 await expect(first.locator('.collection-card-cover[data-source="worker"]')).toHaveCount(0);
 const order=await first.evaluate(button=>{const card=button.getBoundingClientRect(),title=button.querySelector('strong')!.getBoundingClientRect(),cover=button.querySelector('.collection-card-cover-slot')!.getBoundingClientRect();return {fullWidth:title.width/card.width,backdrop:Math.abs(cover.width-card.width)<1&&Math.abs(cover.height-card.height)<1};});
 expect(order.fullWidth).toBeGreaterThan(.8);
 expect(order.backdrop).toBe(true);
 await expect(first.locator('.collection-card-generated')).toHaveAttribute('data-artwork-theme','winter');
 await expect(rail.locator('.collection-scroll-meter')).toBeVisible();
 const sizes=await first.evaluate(button=>{
  const card=button.getBoundingClientRect();
  const next=button.closest('article')!.nextElementSibling!.getBoundingClientRect();
  const area=button.closest('.collection-card-rail')!.getBoundingClientRect();
  return {aspect:card.width/card.height,share:card.width/area.width,peek:area.right-next.left};
 });
 expect(sizes.aspect).toBeCloseTo(1.94,1);
 expect(sizes.share).toBeCloseTo(.91,2);
 expect(sizes.peek).toBeGreaterThan(10);
 expect(sizes.peek).toBeLessThan(35);
 expect(requests).toBe(0);
 await expect(rail.getByText(spoken.title,{exact:true})).toBeVisible();
 await rail.getByRole('button',{name:/^Новогодние песни/}).click();
 await expect(page.getByText('Test song one',{exact:true})).toBeVisible();
 expect(requests).toBe(0);
 await expect(page.getByRole('button',{name:'Подготовить к публикации',exact:true})).toHaveCount(0);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus:real-playlists')||'[]'))).toEqual([]);
 expect(state.enqueued).toBe(0);
});

test('empty playlist result clears the rail, but rate-limited discovery remains retryable',async({page})=>{
 await mockApi(page);
 let release:()=>void=()=>{};
 let hits=0;
 const held=new Promise<void>(resolve=>{release=resolve});
 const headers={'Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'Retry-After'};
 await page.route(/\/demo\/playlists\/external\/search\?/,async route=>{
  const q=new URL(route.request().url()).searchParams.get('q');
  if(q==='русский рок'){
   hits++;
   return route.fulfill({status:503,json:{error:{code:'temporarily_unavailable'}},headers:{...headers,'Retry-After':'90'}});
  }
  await held;return route.fulfill({json:{playlists:[]},headers});
 });
 await page.goto('/#/search');
 const field=page.getByRole('textbox',{name:'Поиск песни'});
 await field.fill('Проверка');
 const rail=page.getByRole('region',{name:'Подборки',exact:true});
 await expect(rail.getByRole('status')).toBeVisible();
 release();
 await expect(rail).toHaveCount(0);
 await field.fill('Русский рок');
 await expect(rail.getByRole('button',{name:'Повторить запрос',exact:true})).toBeVisible();
 expect(hits).toBe(1);
});

test('Russian rock playlist search recovers once after the provider cooldown without hiding the rail',async({page})=>{
 await mockApi(page);
 const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Expose-Headers':'Retry-After'};
 const waits:number[]=[];
 await page.route(/\/demo\/playlists\/external\/search\?/,route=>{
  waits.push(Date.now());
  expect(new URL(route.request().url()).searchParams.get('q')).toBe('русский рок');
  if(waits.length===1)return route.fulfill({status:429,headers:{...headers,'Retry-After':'3'}});
  return route.fulfill({json:{playlists:[{id:'ym-18-49',title:'Лучшие песни русского рока',ticket:'rock-fixture-ticket'}]},headers});
 });
 await page.route(/\/demo\/playlists\/external\/check$/,route=>route.request().method()==='OPTIONS'?route.fulfill({status:204,headers}):route.fulfill({json:{status:'music',musicCount:149},headers}));
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Русский рок');
 const rail=page.getByRole('region',{name:'Подборки',exact:true});
 await expect(rail.getByRole('status')).toBeVisible();
 await expect(rail.getByText('Лучшие песни русского рока',{exact:true})).toBeVisible({timeout:12000});
 expect(waits).toHaveLength(2);expect(waits[1]-waits[0]).toBeGreaterThanOrEqual(2750);
});

for(const status of [429,503]){
 test(`external cards remain visible and never check on search despite a simulated ${status} response`,async({page})=>{
  await mockApi(page);
  const items=Array.from({length:6},(_,i)=>({id:'ym-82-'+String(i+1),title:'Группа '+String(i+1),ticket:'rate-test-ticket-'+String(i+1)}));
  const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
  let attempts=0,previews=0,resolves=0;
  await page.route(/\/demo\/playlists\/external\/search\?/,route=>route.fulfill({json:{playlists:items},headers:cors}));
  await page.route(/\/demo\/playlists\/external\/check$/,route=>{
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
   attempts++;
   return route.fulfill({status,headers:{...cors,'Retry-After':'60','Access-Control-Expose-Headers':'Retry-After'}});
  });
  await page.route(/\/demo\/playlists\/external\/resolve$/,route=>{
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
   resolves++;
   expect(route.request().postDataJSON()).toEqual({id:'ym-82-1'});
   return route.fulfill({status:503,headers:cors});
  });
  await page.route(/\/demo\/playlists\/external\/preview$/,route=>{previews++;return route.abort()});
  await page.goto('/#/search');
  await page.getByRole('textbox',{name:'Поиск песни'}).fill('Группа');
  const rail=page.getByRole('region',{name:'Подборки',exact:true});
  await expect(rail.locator('.external-playlist-card')).toHaveCount(6);
  await expect(rail.getByText('Плейлист',{exact:true})).toHaveCount(6);
  const unconfirmed=rail.getByRole('button',{name:/^Группа 1(?:\s|$)/});
  await expect(unconfirmed).toBeEnabled();
  await expect(rail.getByRole('button',{name:/Опубликовать для всех/})).toHaveCount(0);
  expect(attempts).toBe(0);expect(previews).toBe(0);expect(resolves).toBe(0);
  await expect(page).toHaveURL(/#\/search$/);
  await unconfirmed.click();
  await expect(page).toHaveURL(/#\/collection\/external-ym-82-1$/);
  await expect.poll(()=>resolves).toBe(1);
  expect(previews).toBe(0);
 });
}

test('external playlist covers keep unique local art independent of SDK and Worker images',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await mockApi(page);
 const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 const sdkCover='https://avatars.yandex.net/get-music-content/1234/cover-failure/200x200';
 const artworkRequests:string[]=[];
 await page.route(/\/cover-failure\/200x200$/,route=>route.fulfill({status:404}));
 await page.route(/\/demo\/playlists\/external\/artwork\/winter\//,route=>{
  const id=new URL(route.request().url()).pathname.split('/').at(-1)!;
  artworkRequests.push(id);
  return id==='ym-31-1.svg'?route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#794bab"/></svg>',headers:cors}):route.fulfill({status:404,headers:cors});
 });
 await page.route(/\/demo\/playlists\/external\/search\?/,route=>{
  const origin=new URL(route.request().url()).origin;
  return route.fulfill({json:{playlists:[1,2].map(n=>({id:'ym-31-'+n,title:'Зимняя серия '+n,ticket:'fixture-ticket-'+n,coverUrl:sdkCover,artworkUrl:origin+'/demo/playlists/external/artwork/winter/ym-31-'+n+'.svg'}))},headers:cors});
 });
 await page.route(/\/demo\/playlists\/external\/check$/,route=>route.request().method()==='OPTIONS'?route.fulfill({status:204,headers:cors}):route.fulfill({json:{status:'music',musicCount:2},headers:cors}));
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Зимняя серия');
 const cards=page.getByRole('region',{name:'Подборки',exact:true}).locator('.external-playlist-card');
 await expect(cards.first().locator('.collection-card-generated')).toHaveAttribute('data-artwork-theme','winter');
 await expect(cards.first().locator('img')).toHaveCount(0);
 await expect(cards.first().locator('.collection-card-cover-slot')).toHaveAttribute('data-artwork-source','vector');
 await cards.last().scrollIntoViewIfNeeded();
 await expect(cards.last().locator('img')).toHaveCount(0);
 await expect(cards.last().locator('.collection-card-cover-slot')).toHaveAttribute('data-artwork-source','vector');
 await expect(cards.last().locator('.collection-card-generated')).toBeVisible();
 expect(await cards.first().locator('.collection-card-generated').getAttribute('data-artwork-seed')).not.toBe(await cards.last().locator('.collection-card-generated').getAttribute('data-artwork-seed'));
 expect(artworkRequests).toEqual([]);
});


test('collection can be shared or opened without verification even on reconnect',async({page})=>{
 await mockApi(page);
 const hit={id:'ym-18-49',title:'Русский рок в дорогу',ticket:'rock-reconnect-ticket'};
 const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 let checks=0,resolves=0;
 await page.addInitScript(()=>Object.defineProperty(navigator,'share',{configurable:true,value:(x:{url:string})=>{sessionStorage.setItem('test:rail-share',x.url);return Promise.resolve()}}));
 await page.route(/\/demo\/playlists\/external\/search\?/,r=>r.fulfill({json:{playlists:[hit]},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/check$/,r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  checks++;
  if(checks===1)return r.abort('internetdisconnected');
  return r.fulfill({json:{status:'music',musicCount:6},headers:cors});
 });
 await page.route(/\/demo\/playlists\/external\/resolve$/,r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  resolves++;expect(r.request().postDataJSON()).toEqual({id:hit.id});
  return r.fulfill({json:{...hit,status:'music'},headers:cors});
 });
 await page.route(/\/demo\/playlists\/external\/preview$/,r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  return r.fulfill({json:{playlist:{id:hit.id,title:hit.title,trackIds:[],tracks:[{id:'57',title:'Песня',artist:'Артист',ready:false}]},page:0,nextPage:null,musicCount:1},headers:cors});
 });
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Русский рок');
 const rail=page.getByRole('region',{name:'Подборки',exact:true});
 await expect(rail.getByText(hit.title,{exact:true})).toBeVisible();
 await rail.getByRole('button',{name:'Поделиться подборкой: '+hit.title,exact:true}).click();
 const sheet=page.getByRole('dialog',{name:'Поделиться подборкой'});
 const expected=new URL('/#/collection/external-'+hit.id,page.url()).href;
 await expect(sheet.getByRole('textbox',{name:'Ссылка для отправки'})).toHaveValue(expected);
 await sheet.getByRole('button',{name:'Отправить…'}).click();
 await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem('test:rail-share'))).toBe(expected);
 await expect(sheet).toHaveCount(0);
 expect(resolves).toBe(0);
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await expect(rail.getByText(hit.title,{exact:true})).toBeVisible();
 expect(checks).toBe(0);
 await rail.getByRole('button',{name:/^Русский рок в дорогу/}).click();
 await expect(page.getByRole('heading',{name:hit.title,exact:true})).toBeVisible();
 await expect(page.getByText('Песня',{exact:true})).toBeVisible();
 expect(resolves).toBe(1);
 expect(checks).toBe(0);
});

test('streamed collection cards appear before the final frame',async({page})=>{
 await mockApi(page);
 await page.addInitScript(()=>{
  const original=window.fetch.bind(window);
  window.fetch=async(input,init)=>{
   const url=input instanceof Request?input.url:String(input);
   if(!url.includes('/demo/playlists/external/search?'))return original(input,init);
   const encoder=new TextEncoder();
   return new Response(new ReadableStream({
    start(controller){
     const first=JSON.stringify({playlists:[{id:'ym-91-1',title:'Первая подборка',ticket:'fixture-first'}]})+'\n';
     controller.enqueue(encoder.encode(first.slice(0,12)));
     controller.enqueue(encoder.encode(first.slice(12)));
     window.addEventListener('test:finish-playlist-stream',()=>{
      controller.enqueue(encoder.encode(JSON.stringify({playlists:[{id:'ym-91-2',title:'Вторая подборка',ticket:'fixture-second'}]})+'\n'+JSON.stringify({done:true})+'\n'));
      controller.close();
     },{once:true});
    }
   }),{headers:{'content-type':'application/x-ndjson'}});
  };
 });
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Поток подборок');
 const rail=page.getByRole('region',{name:'Подборки',exact:true});
 await expect(rail.getByText('Первая подборка',{exact:true})).toBeVisible();
 await expect(rail.getByText('Вторая подборка',{exact:true})).toHaveCount(0);
 await page.evaluate(()=>window.dispatchEvent(new Event('test:finish-playlist-stream')));
 await expect(rail.getByText('Вторая подборка',{exact:true})).toBeVisible();
 await expect(rail.locator('.external-playlist-card')).toHaveCount(2);
});
