import { test, expect, type Page } from '@playwright/test';
import { createMockProfileState, mockApi } from './fixture';

const sourceId = '11000000-0000-4000-8000-000000000001';
const publicId = '22000000-0000-4000-8000-000000000002';
const published = { id: publicId, title: 'Видимый всем', trackIds: ['101'] };
const own = { id: sourceId, name: 'Мой новогодний', trackIds: ['101'] };
const collectionPath = '/#/collection/' + sourceId;

type Status = { revision: number; playlists: (typeof published & { visible?:boolean })[] };
type Mutation = { action: string; revision: number; playlistId?: string; id?: string; ids?:string[] };

async function mockPublication(page: Page, state: Status, admin: boolean, post?: (value: Mutation) => number, adminToken = 'test-telegram-only') {
  let reads = 0;
  let writes = 0;
  await page.route(/\/v1\/playlists\/published$/, async route => {
    const req = route.request();
    const headers = { 'Access-Control-Allow-Origin': req.headers().origin || 'http://127.0.0.1:4173',
      'Access-Control-Allow-Headers': 'content-type, authorization', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (req.method() === 'GET') reads++;
    if (req.method() === 'POST') writes++;
    expect(req.headers().authorization).toBe('Bearer ' + adminToken);
    const status = admin ? (req.method() === 'POST' ? (post?.(req.postDataJSON()) ?? 500) : 200) : 403;
    return route.fulfill({ status, headers, json: status === 200 ? state : { error: 'playlist_revision_conflict' } });
  });
  await page.route(/\/demo\/playlists\/public$/, route => {
    expect(route.request().headers().authorization).toBeUndefined();
    return route.fulfill({ json: { playlists: state.playlists.filter(row=>row.visible!==false) }, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  return { reads: () => reads, writes: () => writes };
}

test('guest home and direct public ID are read-only; heart saves only a reference', async ({ page }) => {
  await mockApi(page);
  const state = { revision: 1, playlists: [published] };
  const counts = await mockPublication(page, state, false);
  await page.addInitScript(() => Object.defineProperty(navigator, 'share', { configurable: true, value: (data: {url:string}) => {
    sessionStorage.setItem('test:shared-published-playlist', data.url);
    return Promise.resolve();
  }}));
  await page.goto('/');
  const rail = page.getByRole('region', { name: 'Подборки', exact: true });
  await rail.getByRole('button', { name: published.title, exact:true }).click();
  await expect(page).toHaveURL(new RegExp('#/public-playlist/' + publicId + '$'));
  await expect(page.getByText('Test song one', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('anyminus:real-favorite-playlists') || '[]'))).toEqual([]);
  await page.getByRole('button', { name: 'Добавить плейлист в любимое: ' + published.title }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('anyminus:real-favorite-playlists') || '[]'))).toEqual(['public-' + publicId]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('anyminus:real-playlists') || '[]'))).toEqual([]);
  const share = page.getByRole('button', { name: 'Поделиться подборкой', exact: true });
  await expect(share).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('test:shared-published-playlist'))).toBeNull();
  await share.click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('test:shared-published-playlist'))).toBe('https://anyminus.pages.dev/#/public-playlist/' + publicId);
  state.playlists = [];
  await page.reload();
  await expect(page.getByText('Подборка недоступна.', { exact: true })).toBeVisible();
  await expect(page.getByText('Test song one', { exact: true })).toHaveCount(0);
  expect(counts.reads() + counts.writes()).toBe(0);
});

test('recording admin flag does not grant publishing when the dedicated server route denies it', async ({ page }) => {
  await mockApi(page, 'accepted', false, undefined, undefined, {
    ...createMockProfileState(), exists: true, revision: 1,
    values: { 'anyminus:real-playlists': JSON.stringify([own]) },
  });
  await page.route(/\/v1\/recording-story\/access$/, route => route.fulfill(route.request().method() === 'OPTIONS'
    ? { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization' } }
    : { json: { admin: true }, headers: { 'Access-Control-Allow-Origin': '*' } }));
  const counts = await mockPublication(page, {revision: 0, playlists: []}, false);
  await page.goto('/#/profile');
  await expect.poll(counts.reads).toBeGreaterThan(0);
  await expect(page.getByText('Подборки на главной', { exact: true })).toHaveCount(0);
  await page.goto(collectionPath);
  await expect(page.getByText(own.name, { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Опубликовать для всех' })).toHaveCount(0);
  await page.goto('/#/public-playlists-admin');
  await expect(page.getByText('У вас больше нет доступа к управлению плейлистами.')).toBeVisible();
  expect(counts.writes()).toBe(0);
});

test('source owner confirms; stale revision is reloaded and another approved admin can remove', async ({ page, browser }) => {
  const state: Status = { revision: 1, playlists: [] };
  const posts: Mutation[] = [];
  await mockApi(page, 'accepted', false, undefined, undefined, {
    ...createMockProfileState(), exists: true, revision: 1,
    values: { 'anyminus:real-playlists': JSON.stringify([own]) },
  });
  await mockPublication(page, state, true, value => {
    posts.push(value);
    if (value.revision !== state.revision) return 409;
    state.revision++;
    state.playlists = [published];
    return 200;
  });
  await page.goto(collectionPath);
  const publish = page.getByRole('button', { name: 'Опубликовать для всех', exact: true });
  await publish.click();
  const confirm = page.getByRole('group', { name: 'Опубликовать для всех' });
  await expect(confirm.getByText(/появится на главной у всех/)).toBeVisible();
  expect(posts).toHaveLength(0);
  state.revision = 2;
  await confirm.getByRole('button', { name: 'Опубликовать для всех' }).click();
  await expect(page.getByText(/Другой администратор обновил список/)).toBeVisible();
  await expect(publish).toBeEnabled();
  expect(posts).toEqual([{ action: 'publish', revision: 1, playlistId: sourceId }]);
  await publish.click();
  await confirm.getByRole('button', { name: 'Опубликовать для всех' }).click();
  await expect(page.getByText('Список обновлён.')).toBeVisible();
  expect(posts[1]).toEqual({ action: 'publish', revision: 2, playlistId: sourceId });

  const otherContext = await browser.newContext({ locale: 'ru-RU' });
  try {
    const another = await otherContext.newPage();
    await mockApi(another, 'accepted');
    await another.route(/\/v1\/auth\/telegram$/, async route => {
      const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
      return route.fulfill(route.request().method() === 'OPTIONS' ? { status: 204, headers }
        : { json: { accessToken: 'test-other-admin', expiresIn: 300, tokenType: 'Bearer' }, headers });
    });
    await another.route(/\/v1\/profile\/account$/, async route => {
      const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      expect(req.headers().authorization).toBe('Bearer test-other-admin');
      return route.fulfill({ json: { exists: true, accountId: '33000000-0000-4000-8000-000000000003',
        revision: 1, values: {}, conflict: false, created: false }, headers });
    });
    await mockPublication(another, state, true, value => {
      expect(value).toEqual({ action: 'delete', revision: 3, id: publicId });
      state.revision++;
      state.playlists = [];
      return 200;
    }, 'test-other-admin');
    await another.goto(new URL('/#/profile', page.url()).href);
    await another.getByText('Подборки на главной', { exact: true }).click();
    await expect(another).toHaveURL(/#\/public-playlists-admin$/);
    await another.getByRole('button', { name: 'Удалить из подборок: ' + published.title }).click();
    await another.getByRole('group', { name: 'Удалить из подборок' })
      .getByRole('button', { name: 'Удалить из подборок' }).click();
    await expect(another.getByText('Нет опубликованных плейлистов')).toBeVisible();
  } finally { await otherContext.close(); }
});


test('public search has a dedicated collections rail and does not turn a collection into a personal playlist', async ({page}) => {
  await mockApi(page);
  const coverUrl='https://avatars.yandex.net/get-music-playlist/1234/cover/200x200';
  const withCover={...published,coverUrl};
  await mockPublication(page, {revision: 1, playlists: [withCover]}, false);
  await page.route(coverUrl, route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#b982d1"/></svg>'}));
  await page.route(/\/demo\/playlists\/search\?/, response => response.fulfill({
    json: {playlists: [withCover]}, headers: {'Access-Control-Allow-Origin': '*'},
  }));
  await page.goto('/#/search');
  await page.getByRole('textbox', {name:'Поиск песни'}).fill('Видимый');
  const collections = page.getByRole('region', {name:'Подборки', exact:true});
  await expect(collections.getByRole('button', {name:'Добавить плейлист в любимое: '+published.title, exact:true})).toBeVisible();
  await expect(collections.getByRole('button', {name: published.title, exact:true})).toBeVisible();
  await expect(collections.locator('.collection-card-generated')).toBeVisible();
  await expect(collections.locator('.collection-card-provider-art[data-loaded="true"]')).toHaveAttribute('src',coverUrl);
  const seed=await collections.locator('.collection-card-generated').getAttribute('data-artwork-seed');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('anyminus:real-playlists') || '[]'))).toEqual([]);
  await collections.getByRole('button', {name: published.title, exact:true}).click();
  await expect(page).toHaveURL(new RegExp('#/public-playlist/' + publicId + '
});


test('mobile collection shelf uses large flat tiles and safe playlist artwork only', async ({page}) => {
  await mockApi(page);
  await page.setViewportSize({width:390,height:844});
  const other = {id:'22000000-0000-4000-8000-000000000003',title:'Следующая подборка',trackIds:['102']};
  await mockPublication(page, {revision: 1, playlists: [published, other]}, false);
  const hits: string[] = [];
  await page.route(/\/demo\/playlists\/artwork\//, route => {hits.push(route.request().url());return route.abort();});
  await page.goto('/');
  const rail = page.getByRole('group',{name:'Подборки',exact:true});
  const first = rail.getByRole('button',{name: published.title,exact:true});
  const next = rail.getByRole('button',{name:other.title,exact:true});
  await first.scrollIntoViewIfNeeded();
  await expect(first.locator('.collection-card-generated')).toBeVisible();
  await expect(first.locator('.collection-card-generated')).toHaveAttribute('aria-hidden','true');
  const layout=await first.evaluate(button=>{const card=button.getBoundingClientRect(),title=button.querySelector('strong')!.getBoundingClientRect(),cover=button.querySelector('.collection-card-cover-slot')!.getBoundingClientRect();return {fullWidth:title.width/card.width,backdrop:Math.abs(cover.width-card.width)<1&&Math.abs(cover.height-card.height)<1};});
  expect(layout.fullWidth).toBeGreaterThan(.8);
  expect(layout.backdrop).toBe(true);
  await expect(next.locator('img')).toHaveCount(0);
  await expect(next.locator('.collection-card-generated')).toBeVisible();
  expect(await next.locator('.collection-card-generated').getAttribute('data-artwork-seed')).not.toBe(await first.locator('.collection-card-generated').getAttribute('data-artwork-seed'));
  expect(hits).toEqual([]);
  const a = (await first.boundingBox())!, b = (await next.boundingBox())!, r = (await rail.boundingBox())!;
  expect(a.width / r.width).toBeGreaterThanOrEqual(.90);
  expect(a.width / r.width).toBeLessThanOrEqual(.92);
  expect(a.width / a.height).toBeCloseTo(1.94,1);
  expect(b.x).toBeLessThan(r.x + r.width);
  expect(b.x+b.width).toBeGreaterThan(r.x + r.width);
  expect(await rail.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
  await expect(rail).toHaveCSS('scroll-snap-type','x mandatory');
  await expect(rail.locator('.collection-card').first()).toHaveCSS('scroll-snap-stop','always');
  const meter = page.locator('.collection-scroll-meter');
  await expect(meter).toBeVisible();
  expect((await meter.boundingBox())!.height).toBe(3);
  const position = () => meter.evaluate(el => parseFloat(getComputedStyle(el, '::after').insetInlineStart));
  await expect.poll(position).toBeLessThan(2);
  await rail.evaluate(el => { el.scrollLeft = el.scrollWidth; });
  await expect.poll(position).toBeGreaterThan(r.width - 66);
  await expect.poll(async()=>Math.abs((await next.boundingBox())!.x-r.x)).toBeLessThan(2);
  await rail.evaluate(el => { el.scrollLeft = 0; });
  await expect.poll(position).toBeLessThan(2);
  const seed=await first.locator('.collection-card-generated').getAttribute('data-artwork-seed');
  expect(seed).toBeTruthy();
  await first.click();
  await expect(page.locator('.playlist-profile .collection-card-generated')).toHaveAttribute('data-artwork-seed',seed!);
  expect(hits).toEqual([]);
});

test('long published collection titles remain fully visible over full-width artwork',async({page})=>{
 await mockApi(page);
 const title='Музыка Санкт-Петербурга: лучшие песни Ленинграда и Сергея Шнурова для всех поколений';
 await mockPublication(page,{revision:1,playlists:[{...published,title}]},false);
 await page.goto('/');
 const card=page.getByRole('group',{name:'Подборки',exact:true}).getByRole('button',{name:title,exact:true});
 await expect(card).toBeVisible();
 for(const width of [320,390,540]){
  await page.setViewportSize({width,height:844});
  const geometry=await card.evaluate(el=>{
   const title=el.querySelector('strong')!,rect=title.getBoundingClientRect(),card=el.getBoundingClientRect(),cover=el.querySelector('.collection-card-cover-slot')!.getBoundingClientRect();
   return {fullTitle:getComputedStyle(title).webkitLineClamp==='none'&&title.scrollHeight<=title.clientHeight+1&&rect.top>=card.top&&rect.bottom<=card.bottom,fullWidth:rect.width/card.width>.8,backdrop:Math.abs(cover.width-card.width)<1&&Math.abs(cover.height-card.height)<1};
  });
  expect(geometry).toEqual({fullTitle:true,fullWidth:true,backdrop:true});
 }
});

test('one visible collection has no horizontal scroll indicator', async ({page}) => {
  await mockApi(page);
  await page.setViewportSize({width:390,height:844});
  await mockPublication(page, {revision: 1, playlists: [published]}, false);
  await page.goto('/');
  await expect(page.getByRole('group',{name:'Подборки',exact:true})).toBeVisible();
  const meter = page.locator('.collection-scroll-meter');
  await expect(meter).toHaveAttribute('hidden','');
  await expect(meter).toBeHidden();
});


test('an exact owner mapping shows one public tile and keeps an unrelated same-title personal playlist', async ({page}) => {
  const title='Переименованная подборка';
  const unrelated={...own,id:'11000000-0000-4000-8000-000000000004',name:title};
  const source={...own,name:title};
  const profile={...createMockProfileState(),exists:true,revision:2,
    values:{'anyminus:real-playlists':JSON.stringify([source,unrelated])}};
  await mockApi(page,'accepted',false,undefined,undefined,profile);
  const state={revision:2,playlists:[{...published,title}],ownPublications:[{playlistId:sourceId,publicId}]};
  const calls=await mockPublication(page,state,true);
  await page.goto('/');
  const featured=page.getByRole('region',{name:'Подборки',exact:true});
  await expect(featured.getByRole('button',{name:title,exact:true})).toHaveCount(1);
  const personal=page.locator('.playlist-list-row').filter({hasText:title}).filter({has:page.locator('.playlist-open')});
  await expect(personal).toHaveCount(1);
  await expect.poll(calls.reads).toBeGreaterThan(0);
  expect(profile.values['anyminus:real-playlists']).toBe(JSON.stringify([source,unrelated]));
  await page.goto(collectionPath);
  await expect(page.getByText('Опубликовано: '+title,{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Скрыть с главной',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:/^(Опубликовать для всех|Обновить публикацию)$/})).toHaveCount(0);
  expect(calls.writes()).toBe(0);
});

test('older servers without an owner mapping leave the personal home playlist intact', async ({page}) => {
  await mockApi(page,'accepted',false,undefined,undefined,{
    ...createMockProfileState(),exists:true,revision:1,values:{'anyminus:real-playlists':JSON.stringify([own])},
  });
  const calls=await mockPublication(page,{revision:1,playlists:[{...published,title:own.name}]},true);
  await page.goto('/');
  await expect(page.getByRole('region',{name:'Подборки',exact:true}).getByRole('button',{name:own.name,exact:true})).toBeVisible();
  await expect(page.locator('.playlist-open').filter({hasText:own.name})).toBeVisible();
  await expect.poll(calls.reads).toBeGreaterThan(0);
  expect(calls.writes()).toBe(0);
});

test('published source keeps all paginated tracks and behaves like search without metadata fan-out',async({page})=>{
 const app=await mockApi(page);
 const playlist={...published,title:'Хиты Нового года',musicCount:83,complete:true};
 const counts=await mockPublication(page,{revision:1,playlists:[playlist]},false);
 const requested:number[]=[];
 const items=Array.from({length:83},(_,i)=>({providerTrackId:String(301+i),title:'Запись '+i,artist:'Исполнитель',durationMs:120000,
  providerLyricsFormat:i===2?'NONE':i===3?'LRC':'TEXT',
  karaokeStatus:i===0||i===82?{state:'ready',pairOperationId:'33000000-0000-4000-8000-000000000003',karaokeAvailable:true}:undefined,
 }));
 await page.route(/\/demo\/playlists\/public\/[^/]+\/tracks\?/,route=>{
  expect(route.request().headers().authorization).toBeUndefined();
  const params=new URL(route.request().url()).searchParams;
  if(params.has('preview'))return route.fulfill({status:404,headers:{'Access-Control-Allow-Origin':'*'}});
  const index=Number(params.get('page'));requested.push(index);
  return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{page:index,nextPage:index===0?1:null,sourceCount:83,readyCount:2,
    items:index===0?items.slice(0,40):items.slice(40)}});
 });
 await page.goto('/#/public-playlist/'+publicId);
 const list=page.getByRole('region',{name:'Песни плейлиста'});
 const rows=list.locator('.track-row');
 await expect(page.getByRole('heading',{name:playlist.title,exact:true})).toBeVisible();
 await expect(page.getByText('Публичные плейлисты',{exact:true})).toHaveCount(0);
 await expect(rows).toHaveCount(40);
 await expect(rows.nth(0).getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);
 await expect(rows.nth(1).getByRole('button',{name:'Создать караоке',exact:true})).toBeEnabled();
 await expect(rows.nth(1).getByRole('button',{name:'Слушать оригинал: Запись 1',exact:true})).toBeEnabled();
 await expect(rows.nth(2).getByRole('button',{name:'Слушать оригинал: Запись 2',exact:true})).toBeEnabled();
 await expect(rows.nth(2).getByText('Текст отсутствует',{exact:true})).toBeVisible();
 await expect(rows.nth(3).getByRole('button',{name:'Создать караоке',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Показать ещё песни'}).click();
 await expect(rows).toHaveCount(83);
 expect(await rows.locator('.track-title').allTextContents()).toEqual(items.map(row=>row.title));
 expect(requested).toEqual([0,1]);
 expect([counts.writes(),app.enqueued]).toEqual([0,0]);
 expect(app.requests.filter(path=>path.includes('/track-metadata'))).toEqual([]);
});

test('mobile admin collection title never overlaps eye or trash; only delete asks confirmation',async({page})=>{
 await mockApi(page,'accepted');
 await page.setViewportSize({width:320,height:680});
 const title='Очень длинное название подборки — проверяем, что действия остаются справа и не перекрывают заголовок';
 const row={...published,title,visible:true};
 const state={revision:1,playlists:[row]};
 const requests:Array<Mutation & {visible?:boolean}>=[];
 await mockPublication(page,state,true,value=>{
  requests.push(value);
  state.revision++;
  if(value.action==='delete')state.playlists=[];
  else state.playlists=[{...row,visible:(value as Mutation & {visible:boolean}).visible}];
  return 200;
 });
 await page.goto('/#/public-playlists-admin');
 const item=page.locator('.am-managed-collection');
 const titleBox=()=>item.locator('.am-managed-collection-name').boundingBox();
 const actionsBox=()=>item.locator('.am-managed-collection-actions').boundingBox();
 await expect(item.getByText(title,{exact:true})).toBeVisible();
 const a=(await titleBox())!,b=(await actionsBox())!;
 expect(a.x+a.width).toBeLessThanOrEqual(b.x);
 const hide=item.getByRole('button',{name:'Скрыть с главной: '+title});
 await hide.click();
 await expect(item.getByText('Скрыта с главной',{exact:true})).toBeVisible();
 expect(requests).toEqual([{action:'set-visibility',revision:1,id:publicId,visible:false}]);
 await item.getByRole('button',{name:'Вернуть на главную: '+title}).click();
 await expect(item.getByText('На главной',{exact:true})).toBeVisible();
 expect(requests[1]).toEqual({action:'set-visibility',revision:2,id:publicId,visible:true});
 const remove=item.getByRole('button',{name:'Удалить из подборок: '+title});
 await remove.click();
 expect(requests).toHaveLength(2);
 const confirm=page.getByRole('group',{name:'Удалить из подборок',exact:true});
 await expect(confirm.getByText(/ссылка перестанет открываться/)).toBeVisible();
 await confirm.getByRole('button',{name:'Отмена',exact:true}).click();
 await expect(item).toBeVisible();
 expect(requests).toHaveLength(2);
 await remove.click();
 await confirm.getByRole('button',{name:'Удалить из подборок',exact:true}).click();
 await expect(item).toHaveCount(0);
 expect(requests[2]).toEqual({action:'delete',revision:3,id:publicId});
});


test('a hidden collection has its own public detail even when missing from home',async({page})=>{
 await mockApi(page);
 const playlist={...published,title:'Скрытая подборка',musicCount:1,complete:true};
 const counts=await mockPublication(page,{revision:6,playlists:[]},false);
 await page.route(/\/demo\/playlists\/public\/[^/]+\/tracks\?/,route=>route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{
  playlist,page:0,nextPage:null,sourceCount:1,readyCount:0,items:[{providerTrackId:'809',title:'Песня по прямой ссылке',artist:'Артист',providerLyricsFormat:'TEXT'}]
 }}));
 await page.goto('/#/public-playlist/'+publicId);
 await expect(page.getByRole('heading',{name:playlist.title,exact:true})).toBeVisible();
 await expect(page.getByText('Песня по прямой ссылке',{exact:true})).toBeVisible();
 expect(counts.writes()).toBe(0);
});


test('published collection shows stored songs before the shelf or readiness finishes',async({page})=>{
 await mockApi(page);
 const playlist={...published,title:'Быстрая подборка',musicCount:1,complete:true};
 const headers={'Access-Control-Allow-Origin':'*'};
 let releaseShelf!:()=>void,releaseDetail!:()=>void;
 const shelf=new Promise<void>(resolve=>{releaseShelf=resolve});
 const detail=new Promise<void>(resolve=>{releaseDetail=resolve});
 await page.route(/\/demo\/playlists\/public$/,async route=>{await shelf;return route.fulfill({headers,json:{playlists:[playlist]}})});
 await page.route(/\/demo\/playlists\/public\/[^/]+\/tracks\?/,async route=>{
  expect(route.request().headers().authorization).toBeUndefined();
  const preview=new URL(route.request().url()).searchParams.get('preview')==='1';
  if(!preview)await detail;
  return route.fulfill({headers,json:{playlist,page:0,nextPage:null,sourceCount:1,readyCount:0,...(preview?{preview:true}:{}),items:[{providerTrackId:'801',title:'Песня из подборки',artist:'Артист',...(!preview?{providerLyricsFormat:'TEXT'}:{})}]}});
 });
 try{
  await page.goto('/#/public-playlist/'+publicId);
  const list=page.getByRole('region',{name:'Песни плейлиста'});
  await expect(page.getByRole('heading',{name:playlist.title,exact:true})).toBeVisible();
  const track=list.locator('.track-row');
  await expect(track.getByRole('button',{name:'Песня из подборки',exact:true})).toBeVisible();
  await expect(track.getByRole('link',{name:'Артист',exact:true})).toBeVisible();
  await expect(track.locator('.cover-slot[data-cover-state="loaded"] img')).toBeVisible();
  await expect(track.getByRole('button',{name:'В любимое',exact:true})).toBeEnabled();
  await expect(track.getByRole('button',{name:'Поделиться Песня из подборки',exact:true})).toBeEnabled();
  await expect(track.getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);
  await expect(track.getByText('Текст отсутствует',{exact:true})).toHaveCount(0);
  const originalRow=await track.elementHandle();
  releaseDetail();
  await expect(track.getByRole('button',{name:'Создать караоке',exact:true})).toBeEnabled();
  await expect(track).toHaveCount(1);
  expect(await track.evaluate((element,original)=>element===original,originalRow)).toBe(true);
  await expect(track.locator('.cover-slot[data-cover-state="loaded"] img')).toBeVisible();
 }finally{releaseShelf();releaseDetail()}
});

test('published collection resolves unknown lyrics and creates directly without opening the song',async({page})=>{
 const app=await mockApi(page,'accepted');
 const playlist={...published,trackIds:['102','999'],musicCount:2,complete:true};
 await mockPublication(page,{revision:1,playlists:[playlist]},false);
 await page.route(/\/demo\/playlists\/public\/[^/]+\/tracks\?/,route=>route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{
  page:0,nextPage:null,sourceCount:2,readyCount:0,items:[
   {providerTrackId:'102',title:'Available song',artist:'Artist',durationMs:8000},
   {providerTrackId:'999',title:'Missing song',artist:'Artist',durationMs:8000}
  ]
 }}));
 await page.route(/\/demo\/track-metadata\/999(?:\?.*)?$/,route=>route.fulfill({headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,OPTIONS'},json:{providerTrackId:'999',title:'Missing song',artist:'Artist',durationMs:8000,providerLyricsFormat:'NONE',externalLyricsEligible:false}}));
 await page.goto('/#/public-playlist/'+publicId);
 const rows=page.getByRole('region',{name:'Песни плейлиста'}).locator('.track-row');
 await expect(rows).toHaveCount(2);
 await expect(rows.nth(1).getByText('Текст отсутствует',{exact:true})).toBeVisible();
 await expect(rows.nth(1).getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);
 await rows.nth(0).getByRole('button',{name:'Создать караоке',exact:true}).click();
 await expect.poll(()=>app.enqueued).toBe(1);
 await expect(page).toHaveURL(new RegExp('#/public-playlist/'+publicId+'$'));
});

test('admin reorders home collections, keeps hidden rows, and refreshes conflicts without retrying', async ({page}) => {
  await mockApi(page, 'accepted');
  await page.setViewportSize({width:320,height:790});
  const hidden = {...published,id:'22000000-0000-4000-8000-000000000004',title:'Скрытая подборка',visible:false};
  const next = {...published,id:'22000000-0000-4000-8000-000000000005',title:'Вторая подборка'};
  const state: Status = {revision:1, playlists:[published,hidden,next]};
  const posts: Mutation[] = [];
  const counts = await mockPublication(page,state,true,value=>{
    posts.push(value);
    if (value.revision!==state.revision) return 409;
    const byId = new Map(state.playlists.map(row=>[row.id,row]));
    state.playlists = value.ids!.map(id=>byId.get(id)!);
    state.revision++;
    return 200;
  });
  await page.goto('/#/profile');
  await page.getByText('Подборки на главной',{exact:true}).click();
  const edit = page.getByRole('button',{name:'Изменить порядок',exact:true});
  const nextUp = page.getByRole('button',{name:'Переместить выше: '+next.title,exact:true});
  const save = page.getByRole('button',{name:'Сохранить порядок',exact:true});
  const titles = page.locator('.am-managed-collection-title');
  await edit.click();
  await expect(save).toBeDisabled();
  await nextUp.click();
  await expect(titles).toHaveText([published.title,next.title,hidden.title]);
  await page.getByRole('button',{name:'Отмена',exact:true}).click();
  await expect(titles).toHaveText([published.title,hidden.title,next.title]);
  expect(counts.writes()).toBe(0);
  await edit.click();
  await nextUp.click();
  await nextUp.click();
  state.revision++;
  await save.click();
  await expect(page.getByText(/Другой администратор обновил список/)).toBeVisible();
  await expect(titles).toHaveText([published.title,hidden.title,next.title]);
  expect(posts).toEqual([{action:'reorder',revision:1,ids:[next.id,published.id,hidden.id]}]);
  await edit.click();
  await nextUp.click();
  await nextUp.click();
  await save.click();
  await expect(page.getByText('Список обновлён.',{exact:true})).toBeVisible();
  await expect(titles).toHaveText([next.title,published.title,hidden.title]);
  await expect(page.getByRole('button',{name:'Вернуть на главную: '+hidden.title})).toBeVisible();
  expect(posts[1]).toEqual({action:'reorder',revision:2,ids:[next.id,published.id,hidden.id]});
  expect(counts.writes()).toBe(2);

  await page.goto('/');
  const rail = page.getByRole('region',{name:'Подборки',exact:true});
  await expect(rail.locator('.collection-card strong')).toHaveText([next.title,published.title]);
  await expect(rail.getByRole('button',{name:hidden.title,exact:true})).toHaveCount(0);
});
));
  await expect(page.locator('.playlist-profile .collection-card-provider-art[data-loaded="true"]')).toHaveAttribute('src',coverUrl);
  await expect(page.locator('.playlist-profile .collection-card-generated')).toHaveAttribute('data-artwork-seed',seed!);
});


test('mobile collection shelf uses large flat tiles and safe playlist artwork only', async ({page}) => {
  await mockApi(page);
  await page.setViewportSize({width:390,height:844});
  const other = {id:'22000000-0000-4000-8000-000000000003',title:'Следующая подборка',trackIds:['102']};
  await mockPublication(page, {revision: 1, playlists: [published, other]}, false);
  const hits: string[] = [];
  await page.route(/\/demo\/playlists\/artwork\//, route => {hits.push(route.request().url());return route.abort();});
  await page.goto('/');
  const rail = page.getByRole('group',{name:'Подборки',exact:true});
  const first = rail.getByRole('button',{name: published.title,exact:true});
  const next = rail.getByRole('button',{name:other.title,exact:true});
  await first.scrollIntoViewIfNeeded();
  await expect(first.locator('.collection-card-generated')).toBeVisible();
  await expect(first.locator('.collection-card-generated')).toHaveAttribute('aria-hidden','true');
  const layout=await first.evaluate(button=>{const card=button.getBoundingClientRect(),title=button.querySelector('strong')!.getBoundingClientRect(),cover=button.querySelector('.collection-card-cover-slot')!.getBoundingClientRect();return {fullWidth:title.width/card.width,backdrop:Math.abs(cover.width-card.width)<1&&Math.abs(cover.height-card.height)<1};});
  expect(layout.fullWidth).toBeGreaterThan(.8);
  expect(layout.backdrop).toBe(true);
  await expect(next.locator('img')).toHaveCount(0);
  await expect(next.locator('.collection-card-generated')).toBeVisible();
  expect(await next.locator('.collection-card-generated').getAttribute('data-artwork-seed')).not.toBe(await first.locator('.collection-card-generated').getAttribute('data-artwork-seed'));
  expect(hits).toEqual([]);
  const a = (await first.boundingBox())!, b = (await next.boundingBox())!, r = (await rail.boundingBox())!;
  expect(a.width / r.width).toBeGreaterThanOrEqual(.90);
  expect(a.width / r.width).toBeLessThanOrEqual(.92);
  expect(a.width / a.height).toBeCloseTo(1.94,1);
  expect(b.x).toBeLessThan(r.x + r.width);
  expect(b.x+b.width).toBeGreaterThan(r.x + r.width);
  expect(await rail.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
  await expect(rail).toHaveCSS('scroll-snap-type','x mandatory');
  await expect(rail.locator('.collection-card').first()).toHaveCSS('scroll-snap-stop','always');
  const meter = page.locator('.collection-scroll-meter');
  await expect(meter).toBeVisible();
  expect((await meter.boundingBox())!.height).toBe(3);
  const position = () => meter.evaluate(el => parseFloat(getComputedStyle(el, '::after').insetInlineStart));
  await expect.poll(position).toBeLessThan(2);
  await rail.evaluate(el => { el.scrollLeft = el.scrollWidth; });
  await expect.poll(position).toBeGreaterThan(r.width - 66);
  await expect.poll(async()=>Math.abs((await next.boundingBox())!.x-r.x)).toBeLessThan(2);
  await rail.evaluate(el => { el.scrollLeft = 0; });
  await expect.poll(position).toBeLessThan(2);
  const seed=await first.locator('.collection-card-generated').getAttribute('data-artwork-seed');
  expect(seed).toBeTruthy();
  await first.click();
  await expect(page.locator('.playlist-profile .collection-card-generated')).toHaveAttribute('data-artwork-seed',seed!);
  expect(hits).toEqual([]);
});

test('long published collection titles remain fully visible over full-width artwork',async({page})=>{
 await mockApi(page);
 const title='Музыка Санкт-Петербурга: лучшие песни Ленинграда и Сергея Шнурова для всех поколений';
 await mockPublication(page,{revision:1,playlists:[{...published,title}]},false);
 await page.goto('/');
 const card=page.getByRole('group',{name:'Подборки',exact:true}).getByRole('button',{name:title,exact:true});
 await expect(card).toBeVisible();
 for(const width of [320,390,540]){
  await page.setViewportSize({width,height:844});
  const geometry=await card.evaluate(el=>{
   const title=el.querySelector('strong')!,rect=title.getBoundingClientRect(),card=el.getBoundingClientRect(),cover=el.querySelector('.collection-card-cover-slot')!.getBoundingClientRect();
   return {fullTitle:getComputedStyle(title).webkitLineClamp==='none'&&title.scrollHeight<=title.clientHeight+1&&rect.top>=card.top&&rect.bottom<=card.bottom,fullWidth:rect.width/card.width>.8,backdrop:Math.abs(cover.width-card.width)<1&&Math.abs(cover.height-card.height)<1};
  });
  expect(geometry).toEqual({fullTitle:true,fullWidth:true,backdrop:true});
 }
});

test('one visible collection has no horizontal scroll indicator', async ({page}) => {
  await mockApi(page);
  await page.setViewportSize({width:390,height:844});
  await mockPublication(page, {revision: 1, playlists: [published]}, false);
  await page.goto('/');
  await expect(page.getByRole('group',{name:'Подборки',exact:true})).toBeVisible();
  const meter = page.locator('.collection-scroll-meter');
  await expect(meter).toHaveAttribute('hidden','');
  await expect(meter).toBeHidden();
});


test('an exact owner mapping shows one public tile and keeps an unrelated same-title personal playlist', async ({page}) => {
  const title='Переименованная подборка';
  const unrelated={...own,id:'11000000-0000-4000-8000-000000000004',name:title};
  const source={...own,name:title};
  const profile={...createMockProfileState(),exists:true,revision:2,
    values:{'anyminus:real-playlists':JSON.stringify([source,unrelated])}};
  await mockApi(page,'accepted',false,undefined,undefined,profile);
  const state={revision:2,playlists:[{...published,title}],ownPublications:[{playlistId:sourceId,publicId}]};
  const calls=await mockPublication(page,state,true);
  await page.goto('/');
  const featured=page.getByRole('region',{name:'Подборки',exact:true});
  await expect(featured.getByRole('button',{name:title,exact:true})).toHaveCount(1);
  const personal=page.locator('.playlist-list-row').filter({hasText:title}).filter({has:page.locator('.playlist-open')});
  await expect(personal).toHaveCount(1);
  await expect.poll(calls.reads).toBeGreaterThan(0);
  expect(profile.values['anyminus:real-playlists']).toBe(JSON.stringify([source,unrelated]));
  await page.goto(collectionPath);
  await expect(page.getByText('Опубликовано: '+title,{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Скрыть с главной',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:/^(Опубликовать для всех|Обновить публикацию)$/})).toHaveCount(0);
  expect(calls.writes()).toBe(0);
});

test('older servers without an owner mapping leave the personal home playlist intact', async ({page}) => {
  await mockApi(page,'accepted',false,undefined,undefined,{
    ...createMockProfileState(),exists:true,revision:1,values:{'anyminus:real-playlists':JSON.stringify([own])},
  });
  const calls=await mockPublication(page,{revision:1,playlists:[{...published,title:own.name}]},true);
  await page.goto('/');
  await expect(page.getByRole('region',{name:'Подборки',exact:true}).getByRole('button',{name:own.name,exact:true})).toBeVisible();
  await expect(page.locator('.playlist-open').filter({hasText:own.name})).toBeVisible();
  await expect.poll(calls.reads).toBeGreaterThan(0);
  expect(calls.writes()).toBe(0);
});

test('published source keeps all paginated tracks and behaves like search without metadata fan-out',async({page})=>{
 const app=await mockApi(page);
 const playlist={...published,title:'Хиты Нового года',musicCount:83,complete:true};
 const counts=await mockPublication(page,{revision:1,playlists:[playlist]},false);
 const requested:number[]=[];
 const items=Array.from({length:83},(_,i)=>({providerTrackId:String(301+i),title:'Запись '+i,artist:'Исполнитель',durationMs:120000,
  providerLyricsFormat:i===2?'NONE':i===3?'LRC':'TEXT',
  karaokeStatus:i===0||i===82?{state:'ready',pairOperationId:'33000000-0000-4000-8000-000000000003',karaokeAvailable:true}:undefined,
 }));
 await page.route(/\/demo\/playlists\/public\/[^/]+\/tracks\?/,route=>{
  expect(route.request().headers().authorization).toBeUndefined();
  const params=new URL(route.request().url()).searchParams;
  if(params.has('preview'))return route.fulfill({status:404,headers:{'Access-Control-Allow-Origin':'*'}});
  const index=Number(params.get('page'));requested.push(index);
  return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{page:index,nextPage:index===0?1:null,sourceCount:83,readyCount:2,
    items:index===0?items.slice(0,40):items.slice(40)}});
 });
 await page.goto('/#/public-playlist/'+publicId);
 const list=page.getByRole('region',{name:'Песни плейлиста'});
 const rows=list.locator('.track-row');
 await expect(page.getByRole('heading',{name:playlist.title,exact:true})).toBeVisible();
 await expect(page.getByText('Публичные плейлисты',{exact:true})).toHaveCount(0);
 await expect(rows).toHaveCount(40);
 await expect(rows.nth(0).getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);
 await expect(rows.nth(1).getByRole('button',{name:'Создать караоке',exact:true})).toBeEnabled();
 await expect(rows.nth(1).getByRole('button',{name:'Слушать оригинал: Запись 1',exact:true})).toBeEnabled();
 await expect(rows.nth(2).getByRole('button',{name:'Слушать оригинал: Запись 2',exact:true})).toBeEnabled();
 await expect(rows.nth(2).getByText('Текст отсутствует',{exact:true})).toBeVisible();
 await expect(rows.nth(3).getByRole('button',{name:'Создать караоке',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Показать ещё песни'}).click();
 await expect(rows).toHaveCount(83);
 expect(await rows.locator('.track-title').allTextContents()).toEqual(items.map(row=>row.title));
 expect(requested).toEqual([0,1]);
 expect([counts.writes(),app.enqueued]).toEqual([0,0]);
 expect(app.requests.filter(path=>path.includes('/track-metadata'))).toEqual([]);
});

test('mobile admin collection title never overlaps eye or trash; only delete asks confirmation',async({page})=>{
 await mockApi(page,'accepted');
 await page.setViewportSize({width:320,height:680});
 const title='Очень длинное название подборки — проверяем, что действия остаются справа и не перекрывают заголовок';
 const row={...published,title,visible:true};
 const state={revision:1,playlists:[row]};
 const requests:Array<Mutation & {visible?:boolean}>=[];
 await mockPublication(page,state,true,value=>{
  requests.push(value);
  state.revision++;
  if(value.action==='delete')state.playlists=[];
  else state.playlists=[{...row,visible:(value as Mutation & {visible:boolean}).visible}];
  return 200;
 });
 await page.goto('/#/public-playlists-admin');
 const item=page.locator('.am-managed-collection');
 const titleBox=()=>item.locator('.am-managed-collection-name').boundingBox();
 const actionsBox=()=>item.locator('.am-managed-collection-actions').boundingBox();
 await expect(item.getByText(title,{exact:true})).toBeVisible();
 const a=(await titleBox())!,b=(await actionsBox())!;
 expect(a.x+a.width).toBeLessThanOrEqual(b.x);
 const hide=item.getByRole('button',{name:'Скрыть с главной: '+title});
 await hide.click();
 await expect(item.getByText('Скрыта с главной',{exact:true})).toBeVisible();
 expect(requests).toEqual([{action:'set-visibility',revision:1,id:publicId,visible:false}]);
 await item.getByRole('button',{name:'Вернуть на главную: '+title}).click();
 await expect(item.getByText('На главной',{exact:true})).toBeVisible();
 expect(requests[1]).toEqual({action:'set-visibility',revision:2,id:publicId,visible:true});
 const remove=item.getByRole('button',{name:'Удалить из подборок: '+title});
 await remove.click();
 expect(requests).toHaveLength(2);
 const confirm=page.getByRole('group',{name:'Удалить из подборок',exact:true});
 await expect(confirm.getByText(/ссылка перестанет открываться/)).toBeVisible();
 await confirm.getByRole('button',{name:'Отмена',exact:true}).click();
 await expect(item).toBeVisible();
 expect(requests).toHaveLength(2);
 await remove.click();
 await confirm.getByRole('button',{name:'Удалить из подборок',exact:true}).click();
 await expect(item).toHaveCount(0);
 expect(requests[2]).toEqual({action:'delete',revision:3,id:publicId});
});


test('a hidden collection has its own public detail even when missing from home',async({page})=>{
 await mockApi(page);
 const playlist={...published,title:'Скрытая подборка',musicCount:1,complete:true};
 const counts=await mockPublication(page,{revision:6,playlists:[]},false);
 await page.route(/\/demo\/playlists\/public\/[^/]+\/tracks\?/,route=>route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{
  playlist,page:0,nextPage:null,sourceCount:1,readyCount:0,items:[{providerTrackId:'809',title:'Песня по прямой ссылке',artist:'Артист',providerLyricsFormat:'TEXT'}]
 }}));
 await page.goto('/#/public-playlist/'+publicId);
 await expect(page.getByRole('heading',{name:playlist.title,exact:true})).toBeVisible();
 await expect(page.getByText('Песня по прямой ссылке',{exact:true})).toBeVisible();
 expect(counts.writes()).toBe(0);
});


test('published collection shows stored songs before the shelf or readiness finishes',async({page})=>{
 await mockApi(page);
 const playlist={...published,title:'Быстрая подборка',musicCount:1,complete:true};
 const headers={'Access-Control-Allow-Origin':'*'};
 let releaseShelf!:()=>void,releaseDetail!:()=>void;
 const shelf=new Promise<void>(resolve=>{releaseShelf=resolve});
 const detail=new Promise<void>(resolve=>{releaseDetail=resolve});
 await page.route(/\/demo\/playlists\/public$/,async route=>{await shelf;return route.fulfill({headers,json:{playlists:[playlist]}})});
 await page.route(/\/demo\/playlists\/public\/[^/]+\/tracks\?/,async route=>{
  expect(route.request().headers().authorization).toBeUndefined();
  const preview=new URL(route.request().url()).searchParams.get('preview')==='1';
  if(!preview)await detail;
  return route.fulfill({headers,json:{playlist,page:0,nextPage:null,sourceCount:1,readyCount:0,...(preview?{preview:true}:{}),items:[{providerTrackId:'801',title:'Песня из подборки',artist:'Артист',...(!preview?{providerLyricsFormat:'TEXT'}:{})}]}});
 });
 try{
  await page.goto('/#/public-playlist/'+publicId);
  const list=page.getByRole('region',{name:'Песни плейлиста'});
  await expect(page.getByRole('heading',{name:playlist.title,exact:true})).toBeVisible();
  const track=list.locator('.track-row');
  await expect(track.getByRole('button',{name:'Песня из подборки',exact:true})).toBeVisible();
  await expect(track.getByRole('link',{name:'Артист',exact:true})).toBeVisible();
  await expect(track.locator('.cover-slot[data-cover-state="loaded"] img')).toBeVisible();
  await expect(track.getByRole('button',{name:'В любимое',exact:true})).toBeEnabled();
  await expect(track.getByRole('button',{name:'Поделиться Песня из подборки',exact:true})).toBeEnabled();
  await expect(track.getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);
  await expect(track.getByText('Текст отсутствует',{exact:true})).toHaveCount(0);
  const originalRow=await track.elementHandle();
  releaseDetail();
  await expect(track.getByRole('button',{name:'Создать караоке',exact:true})).toBeEnabled();
  await expect(track).toHaveCount(1);
  expect(await track.evaluate((element,original)=>element===original,originalRow)).toBe(true);
  await expect(track.locator('.cover-slot[data-cover-state="loaded"] img')).toBeVisible();
 }finally{releaseShelf();releaseDetail()}
});

test('published collection resolves unknown lyrics and creates directly without opening the song',async({page})=>{
 const app=await mockApi(page,'accepted');
 const playlist={...published,trackIds:['102','999'],musicCount:2,complete:true};
 await mockPublication(page,{revision:1,playlists:[playlist]},false);
 await page.route(/\/demo\/playlists\/public\/[^/]+\/tracks\?/,route=>route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{
  page:0,nextPage:null,sourceCount:2,readyCount:0,items:[
   {providerTrackId:'102',title:'Available song',artist:'Artist',durationMs:8000},
   {providerTrackId:'999',title:'Missing song',artist:'Artist',durationMs:8000}
  ]
 }}));
 await page.route(/\/demo\/track-metadata\/999(?:\?.*)?$/,route=>route.fulfill({headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,OPTIONS'},json:{providerTrackId:'999',title:'Missing song',artist:'Artist',durationMs:8000,providerLyricsFormat:'NONE',externalLyricsEligible:false}}));
 await page.goto('/#/public-playlist/'+publicId);
 const rows=page.getByRole('region',{name:'Песни плейлиста'}).locator('.track-row');
 await expect(rows).toHaveCount(2);
 await expect(rows.nth(1).getByText('Текст отсутствует',{exact:true})).toBeVisible();
 await expect(rows.nth(1).getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);
 await rows.nth(0).getByRole('button',{name:'Создать караоке',exact:true}).click();
 await expect.poll(()=>app.enqueued).toBe(1);
 await expect(page).toHaveURL(new RegExp('#/public-playlist/'+publicId+'$'));
});

test('admin reorders home collections, keeps hidden rows, and refreshes conflicts without retrying', async ({page}) => {
  await mockApi(page, 'accepted');
  await page.setViewportSize({width:320,height:790});
  const hidden = {...published,id:'22000000-0000-4000-8000-000000000004',title:'Скрытая подборка',visible:false};
  const next = {...published,id:'22000000-0000-4000-8000-000000000005',title:'Вторая подборка'};
  const state: Status = {revision:1, playlists:[published,hidden,next]};
  const posts: Mutation[] = [];
  const counts = await mockPublication(page,state,true,value=>{
    posts.push(value);
    if (value.revision!==state.revision) return 409;
    const byId = new Map(state.playlists.map(row=>[row.id,row]));
    state.playlists = value.ids!.map(id=>byId.get(id)!);
    state.revision++;
    return 200;
  });
  await page.goto('/#/profile');
  await page.getByText('Подборки на главной',{exact:true}).click();
  const edit = page.getByRole('button',{name:'Изменить порядок',exact:true});
  const nextUp = page.getByRole('button',{name:'Переместить выше: '+next.title,exact:true});
  const save = page.getByRole('button',{name:'Сохранить порядок',exact:true});
  const titles = page.locator('.am-managed-collection-title');
  await edit.click();
  await expect(save).toBeDisabled();
  await nextUp.click();
  await expect(titles).toHaveText([published.title,next.title,hidden.title]);
  await page.getByRole('button',{name:'Отмена',exact:true}).click();
  await expect(titles).toHaveText([published.title,hidden.title,next.title]);
  expect(counts.writes()).toBe(0);
  await edit.click();
  await nextUp.click();
  await nextUp.click();
  state.revision++;
  await save.click();
  await expect(page.getByText(/Другой администратор обновил список/)).toBeVisible();
  await expect(titles).toHaveText([published.title,hidden.title,next.title]);
  expect(posts).toEqual([{action:'reorder',revision:1,ids:[next.id,published.id,hidden.id]}]);
  await edit.click();
  await nextUp.click();
  await nextUp.click();
  await save.click();
  await expect(page.getByText('Список обновлён.',{exact:true})).toBeVisible();
  await expect(titles).toHaveText([next.title,published.title,hidden.title]);
  await expect(page.getByRole('button',{name:'Вернуть на главную: '+hidden.title})).toBeVisible();
  expect(posts[1]).toEqual({action:'reorder',revision:2,ids:[next.id,published.id,hidden.id]});
  expect(counts.writes()).toBe(2);

  await page.goto('/');
  const rail = page.getByRole('region',{name:'Подборки',exact:true});
  await expect(rail.locator('.collection-card strong')).toHaveText([next.title,published.title]);
  await expect(rail.getByRole('button',{name:hidden.title,exact:true})).toHaveCount(0);
});
