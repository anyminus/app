import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

test('external playlist detail uses the artist hero and ordinary covered rows in source order across pages',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const state=await mockApi(page);
 const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 const item={id:'ym-7-8',title:'Зимняя подборка',ticket:'test-ticket-winter',coverUrl:'https://avatars.yandex.net/get-music-content/19/cover/200x200'};
 const tracks=Array.from({length:83},(_,i)=>({id:String(300+i),title:'Строка '+String(i+1).padStart(2,'0'),artist:'Исполнитель',ready:i===0||i===82,karaokeStatus:i===0||i===82?{state:'ready',pairOperationId:'33000000-0000-4000-8000-000000000003',karaokeAvailable:true}:undefined,providerLyricsFormat:i===2?'NONE':i===1?'TEXT':undefined}));
 const art='<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#7923a3"/></svg>';
 const queries:number[]=[];
 const opens:{id:string;eventId:string}[]=[];
 await page.route(/\/demo\/playlists\/open$/,r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  opens.push(r.request().postDataJSON());return r.fulfill({json:{recorded:true},headers:cors});
 });
 let releasePreview!:()=>void;
 const previewGate=new Promise<void>(resolve=>{releasePreview=resolve});
 await page.route(item.coverUrl,r=>r.fulfill({contentType:'image/svg+xml',body:art,headers:cors}));
 await page.route(/\/demo\/artwork\/\d+(?:\?|$)/,r=>r.fulfill({contentType:'image/svg+xml',body:art,headers:cors}));
 await page.route(/\/demo\/playlists\/external\/search\?/,r=>r.fulfill({json:{playlists:[item]},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/check$/,r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers:cors}):r.fulfill({json:{status:'music',musicCount:83},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/resolve$/,r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers:cors}):r.fulfill({json:{id:item.id,title:item.title,ticket:item.ticket,status:'music'},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/preview$/,async r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  const body=r.request().postDataJSON();expect(body.ticket).toBe(item.ticket);
  await previewGate;
  const number=body.page??0;queries.push(number);
  const rows=number===0?tracks.slice(0,40):tracks.slice(40);
  return r.fulfill({json:{page:number,nextPage:number===0?1:null,playlist:{id:item.id,title:item.title,trackIds:rows.filter(t=>t.ready).map(t=>t.id),tracks:rows}},headers:cors});
 });
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Зимняя подборка');
 const card=page.getByRole('region',{name:'Подборки',exact:true}).getByRole('button',{name:/^Зимняя подборка/});
 const seed=await card.locator('.collection-card-generated').getAttribute('data-artwork-seed');
 const motifs=await card.locator('.collection-card-generated').getAttribute('data-artwork-motifs');
 expect(motifs).toBeTruthy();
 expect(seed).toBeTruthy();
 await card.click();
 const spinner=page.locator('.am-collection-loading-caption');
 try{
  await expect(page.locator('.artist-profile.playlist-profile').getByRole('heading',{name:item.title})).toBeVisible();
  await expect(page.locator('.playlist-profile .collection-card-generated')).toHaveAttribute('data-artwork-seed',seed!);
  await expect(page.locator('.playlist-profile .collection-card-provider-art[data-loaded="true"]')).toHaveAttribute('src',item.coverUrl);
  await expect(spinner).toHaveText('Загрузка…');
  expect(opens).toHaveLength(0);
  await expect(spinner).toHaveCSS('position','fixed');
  await expect(spinner).toHaveCSS('pointer-events','none');
  await expect(page.locator('.playlist-profile-actions').getByRole('button',{name:'В любимое',exact:true})).toBeDisabled();
  await expect(page.getByText('В подборке пока нет песен.',{exact:true})).toHaveCount(0);
 }finally{releasePreview()}
 await expect(spinner).toHaveCount(0);
 await expect(page.locator('.playlist-profile .collection-card-generated')).toHaveAttribute('data-artwork-seed',seed!);
 await expect(page.locator('.playlist-profile .collection-card-generated')).toHaveAttribute('data-artwork-motifs',motifs!);
 await expect(page.locator('.playlist-profile .collection-card-provider-art[data-loaded="true"]')).toHaveAttribute('src',item.coverUrl);
 const actions=page.locator('.playlist-profile-actions');
 const favorite=actions.getByRole('button',{name:'В любимое',exact:true});
 const share=actions.getByRole('button',{name:'Поделиться',exact:true});
 await expect(favorite).toBeEnabled();
 await expect(share).toBeEnabled();
 await expect(favorite).toHaveClass(/\bprimary\b/);
 await expect(share).toHaveClass(/\bsecondary\b/);
 const [favoriteBox,shareBox,heroBox]=await Promise.all([favorite.boundingBox(),share.boundingBox(),page.locator('.playlist-profile').boundingBox()]);
 expect(favoriteBox&&shareBox&&heroBox).toBeTruthy();
 expect(favoriteBox!.height).toBeGreaterThanOrEqual(44);
 expect(shareBox!.height).toBeGreaterThanOrEqual(44);
 expect(Math.abs(favoriteBox!.y-shareBox!.y)).toBeLessThan(2);
 expect(Math.abs(favoriteBox!.width-shareBox!.width)).toBeLessThan(2);
 expect(Math.abs(favoriteBox!.x-heroBox!.x)).toBeLessThan(2);
 expect(Math.abs(shareBox!.x+shareBox!.width-heroBox!.x-heroBox!.width)).toBeLessThan(2);
 const list=page.getByRole('region',{name:'Песни плейлиста'});
 const rows=list.locator('.track-row');
 await expect(rows).toHaveCount(40);
 // The initial list does not wait for missing lyric hints. The background
 // reader may only query songs already in these rows and with unknown status.
 const firstEligible=tracks.slice(0,40).filter(track=>!track.ready&&!track.providerLyricsFormat);
 const initialMetadata=state.requests.filter(path=>path.includes('/track-metadata'));
 expect(initialMetadata.length).toBeLessThanOrEqual(firstEligible.length);
 expect(initialMetadata.every(path=>firstEligible.some(track=>new URL(path,'https://fixture.invalid').pathname.endsWith('/'+track.id)))).toBe(true);
 await expect(rows.nth(0).locator('.cover-button img.cover-image')).toHaveAttribute('src',/\/demo\/artwork\/300$/);
 await expect(rows.nth(0).getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);
 await expect(rows.nth(1).getByRole('button',{name:'Создать караоке',exact:true})).toBeEnabled();
 await expect(rows.nth(1).getByRole('button',{name:'Слушать оригинал: Строка 02',exact:true})).toBeEnabled();
 await expect(rows.nth(2).getByRole('button',{name:'Слушать оригинал: Строка 03',exact:true})).toBeEnabled();
 await expect(rows.nth(2).getByText('Текст отсутствует',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Показать ещё песни'}).click();
 await expect(rows).toHaveCount(83);
 expect(await rows.locator('.track-title').allTextContents()).toEqual(tracks.map(track=>track.title));
 await expect(rows.last().getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Подготовить к публикации'})).toHaveCount(0);
 await expect(page.getByText('Караоке пока не готово',{exact:true})).toHaveCount(0);
 const metadata=state.requests.filter(path=>path.includes('/track-metadata'));
 expect(metadata.length).toBeLessThanOrEqual(tracks.filter(track=>!track.ready&&!track.providerLyricsFormat).length);
 expect(new Set(metadata).size).toBe(metadata.length);
 expect(metadata.every(path=>tracks.some(track=>!track.ready&&!track.providerLyricsFormat&&new URL(path,'https://fixture.invalid').pathname.endsWith('/'+track.id)))).toBe(true);
 expect(queries).toEqual([0,1]);expect(state.enqueued).toBe(0);
 await expect.poll(()=>opens.length).toBe(1);
 expect(opens[0].id).toBe(item.id);expect(opens[0].eventId).toMatch(/^[a-f0-9-]{36}$/);
});

test('direct public playlist link resolves one bounded ID and favorites keep only a reference',async({page})=>{
 const state=await mockApi(page);
 const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 const item={id:'ym-7-8',title:'Зимняя подборка',ticket:'test-ticket-winter',status:'music'};
 let resolves=0,previews=0;
 await page.addInitScript(()=>Object.defineProperty(navigator,'share',{configurable:true,value:(data:{url:string})=>{sessionStorage.setItem('test:shared-public-playlist',data.url);return Promise.resolve()}}));
 await page.route(/\/demo\/playlists\/external\/resolve$/,r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  expect(r.request().headers().authorization).toBeUndefined();
  expect(r.request().postDataJSON()).toEqual({id:item.id});
  resolves++;return r.fulfill({json:item,headers:cors});
 });
 await page.route(/\/demo\/playlists\/external\/preview$/,r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  expect(r.request().postDataJSON()).toEqual({ticket:item.ticket});
  previews++;return r.fulfill({json:{page:0,nextPage:null,musicCount:1,unclassifiedCount:0,playlist:{id:item.id,title:item.title,trackIds:[],tracks:[{id:'307',title:'Песня из источника',artist:'Исполнитель',ready:false}]}},headers:cors});
 });
 await page.goto('/#/collection/external-'+item.id);
 await expect(page.getByRole('heading',{name:item.title})).toBeVisible();
 const actions=page.locator('.playlist-profile-actions');
 await actions.getByRole('button',{name:'В любимое',exact:true}).click();
 await expect(actions.getByRole('button',{name:'Убрать из любимого',exact:true})).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus:external-favorite-playlists')||'[]'))).toEqual([{id:item.id,name:item.title}]);
 await actions.getByRole('button',{name:'Поделиться',exact:true}).click();
 const sheet=page.getByRole('dialog',{name:'Поделиться подборкой'});
 await expect(sheet.locator('[data-share-template="collection-spotlight"]')).toBeVisible();
 await expect(sheet.getByText(item.title,{exact:true})).toBeVisible();
 const expected=new URL('/#/collection/external-'+item.id,page.url()).href;
 await expect(sheet.getByRole('textbox',{name:'Ссылка для отправки'})).toHaveValue(expected);
 await sheet.getByRole('button',{name:'Отправить…'}).click();
 await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem('test:shared-public-playlist'))).toBe(expected);
 expect([resolves,previews]).toEqual([1,1]);
 await page.goto('/#/favorites');
 await page.getByRole('button',{name:/Плейлисты.*1/}).click();
 await expect(page.getByRole('button',{name:item.title,exact:true})).toBeVisible();
 expect(state.enqueued).toBe(0);
});

test('pending collection opens after SDK cooldown and next page retries independently',async({page})=>{
 const state=await mockApi(page);
 const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 const throttle={...cors,'Retry-After':'3','Access-Control-Expose-Headers':'Retry-After'};
 const item={id:'ym-7-8',title:'Русский рок 2000-х',ticket:'test-ticket-rock'};
 const resolveTimes:number[]=[], nextPageTimes:number[]=[], pages:number[]=[];
 await page.route(/\/demo\/playlists\/external\/search\?/,r=>r.fulfill({json:{playlists:[item]},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/check$/,r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers:cors}):r.fulfill({json:{status:'unconfirmed'},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/resolve$/,r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  expect(r.request().postDataJSON()).toEqual({id:item.id});
  resolveTimes.push(Date.now());
  return resolveTimes.length===1?r.fulfill({status:429,json:{error:'rate_limited'},headers:throttle}):r.fulfill({json:{...item,status:'music'},headers:cors});
 });
 await page.route(/\/demo\/playlists\/external\/preview$/,r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  const body=r.request().postDataJSON();
  expect(body.ticket).toBe(item.ticket);
  const number=body.page??0;
  pages.push(number);
  if(number===1){nextPageTimes.push(Date.now());if(nextPageTimes.length===1)return r.fulfill({status:503,json:{error:'source_unavailable'},headers:throttle});}
  return r.fulfill({json:{page:number,nextPage:number===0?1:null,playlist:{id:item.id,title:item.title,trackIds:[],tracks:[{id:String(300+number),title:'Рок-песня '+number,artist:'Исполнитель',ready:false}]}},headers:cors});
 });
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Русский рок');
 await page.getByRole('region',{name:'Подборки',exact:true}).getByRole('button',{name:/^Русский рок 2000-х(?:$|\s)/}).click();
 await expect(page.getByText('Рок-песня 0',{exact:true})).toBeVisible({timeout:10000});
 await page.getByRole('button',{name:'Показать ещё песни'}).click();
 await expect(page.getByText('Рок-песня 1',{exact:true})).toBeVisible({timeout:10000});
 await expect(page.getByText('Подборка недоступна.',{exact:true})).toHaveCount(0);
 expect(resolveTimes).toHaveLength(2);expect(resolveTimes[1]-resolveTimes[0]).toBeGreaterThanOrEqual(2900);
 expect(pages).toEqual([0,1,1]);expect(nextPageTimes[1]-nextPageTimes[0]).toBeGreaterThanOrEqual(2900);
 expect(state.enqueued).toBe(0);
});

test('a later visit counts again, but a failed delivery retries the same event',async({page})=>{
 await mockApi(page);
 const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 const item={id:'ym-7-8',title:'Зимняя подборка',ticket:'test-ticket-winter',status:'music'};
 const events:{id:string;eventId:string}[]=[];
 await page.route(/\/demo\/playlists\/external\/resolve$/,r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers:cors}):r.fulfill({json:item,headers:cors}));
 await page.route(/\/demo\/playlists\/external\/preview$/,r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers:cors}):r.fulfill({json:{page:0,nextPage:null,playlist:{id:item.id,title:item.title,trackIds:[],tracks:[{id:'307',title:'Песня из источника',artist:'Исполнитель',ready:false}]}},headers:cors}));
 await page.route(/\/demo\/playlists\/open$/,r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  events.push(r.request().postDataJSON());
  return r.fulfill({status:events.length===1?503:200,json:{recorded:events.length>1},headers:cors});
 });
 await page.goto('/#/collection/external-'+item.id);
 await expect(page.getByText('Песня из источника',{exact:true})).toBeVisible();
 await expect.poll(()=>events.length).toBe(2);
 expect(events[0]).toEqual(events[1]);
 await page.goto('/#/search');
 await expect(page.getByRole('textbox',{name:'Поиск песни'})).toBeVisible();
 await page.goto('/#/collection/external-'+item.id);
 await expect(page.getByText('Песня из источника',{exact:true})).toBeVisible();
 await expect.poll(()=>events.length).toBe(3);
 expect(events[2].id).toBe(item.id);expect(events[2].eventId).not.toBe(events[0].eventId);
});
