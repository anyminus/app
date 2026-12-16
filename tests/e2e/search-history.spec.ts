import {test,expect} from '@playwright/test';import {mockApi} from './fixture';
test('recent submitted searches replay, persist, deduplicate and can be removed',async({page})=>{
 await mockApi(page);await page.goto('/#/search');
 const input=page.getByRole('textbox',{name:'Поиск песни'}),history=page.getByRole('region',{name:'История поиска'});
 const search=async(q:string)=>{const request=page.waitForRequest(r=>new URL(r.url()).pathname==='/demo/search'&&new URL(r.url()).searchParams.get('q')===q);await input.fill(q);await request;};
 const clear=()=>page.getByRole('button',{name:'Очистить',exact:true}).click();
 await input.fill('T');await input.fill('Te');await search('Test song');await clear();
 await expect(history.getByRole('button',{name:'Test song',exact:true})).toBeVisible();await expect(history.locator('.search-history-query')).toHaveCount(1);
 await search('Other artist');await clear();
 await expect(history.locator('.search-history-query')).toHaveText(['Other artist','Test song']);
 await page.reload();await expect(history.locator('.search-history-query')).toHaveText(['Other artist','Test song']);
 const request=page.waitForRequest(r=>new URL(r.url()).pathname==='/demo/search'&&new URL(r.url()).searchParams.get('q')==='Test song');await history.getByRole('button',{name:'Test song',exact:true}).click();await request;await expect(input).toHaveValue('Test song');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();await clear();
 await expect(history.locator('.search-history-query')).toHaveText(['Test song','Other artist']);
 await history.getByRole('button',{name:'Удалить запрос: Test song',exact:true}).click();await expect(history.locator('.search-history-query')).toHaveText(['Other artist']);
 await history.getByRole('button',{name:'Очистить историю поиска'}).click();await expect(history).toHaveCount(0);await expect(page.getByText('Введите минимум 2 символа')).toBeVisible();await page.reload();await expect(history).toHaveCount(0);
});

test('home find song focuses the search field in the originating click',async({page})=>{
 await mockApi(page);await page.goto('/');
 await page.evaluate(()=>{document.addEventListener('click',event=>{if(event.target instanceof Element&&event.target.closest('button')?.textContent?.trim()==='Найти песню'){document.documentElement.dataset.searchFocusedInClick=String(document.activeElement instanceof HTMLInputElement&&document.activeElement.getAttribute('aria-label')==='Поиск песни')}}, {once:true})});
 await page.getByRole('button',{name:'Найти песню',exact:true}).click();const input=page.getByRole('textbox',{name:'Поиск песни'});
 await expect(page).toHaveURL(/#\/search$/);await expect(input).toBeFocused();await expect(page.locator('html')).toHaveAttribute('data-search-focused-in-click','true');await page.keyboard.type('Test song');await expect(input).toHaveValue('Test song');
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
});

test('search focuses on direct entry, reload, bottom tab and returning from another page',async({page})=>{
 await mockApi(page);await page.goto('/?utm_source=chatgpt.com#/search');const input=page.getByRole('textbox',{name:'Поиск песни'}),nav=page.getByRole('navigation');
 await expect(input).toBeFocused();await page.reload();await expect(input).toBeFocused();
 await nav.getByRole('button',{name:'Главная',exact:true}).click();await expect(page.getByRole('button',{name:'Найти песню',exact:true})).toBeVisible();
 await page.evaluate(()=>{document.addEventListener('click',e=>{if(e.target instanceof Element&&e.target.closest('button')?.textContent?.trim()==='Поиск')document.documentElement.dataset.searchTabFocused=String(document.activeElement instanceof HTMLInputElement&&document.activeElement.getAttribute('aria-label')==='Поиск песни')},{once:true})});
 await nav.getByRole('button',{name:'Поиск',exact:true}).click();await expect(input).toBeFocused();await expect(page.locator('html')).toHaveAttribute('data-search-tab-focused','true');
 await input.fill('Test song');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();await input.blur();
 await nav.getByRole('button',{name:'Поиск',exact:true}).click();await expect(input).toBeFocused();await expect(input).toHaveValue('Test song');expect(await input.evaluate((el:HTMLInputElement)=>el.selectionStart)).toBe(9);
 await nav.getByRole('button',{name:'Главная',exact:true}).click();await expect(input).toHaveCount(0);await page.goBack();await expect(input).toBeFocused();await expect(input).toHaveValue('');await expect(page.getByRole('region',{name:'История поиска'}).getByRole('button',{name:'Test song',exact:true})).toBeVisible();
});

test('search requests up to fifteen songs in a single combined response',async({page})=>{
 await mockApi(page);await page.goto('/#/search');const input=page.getByRole('textbox',{name:'Поиск песни'});
 const response=page.waitForResponse(r=>{const u=new URL(r.url());return u.pathname==='/demo/search'&&u.searchParams.get('q')==='Test song'});
 await input.fill('Test song');const result=await response;expect(new URL(result.url()).searchParams.get('limit')).toBe('15');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
});

test('shared search control has an independent clear action and preserves input constraints',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:320,height:664});await page.goto('/#/search');
 const input=page.getByRole('textbox',{name:'Поиск песни'});await expect(input).toBeFocused();await expect(input).toHaveAttribute('maxlength','200');await input.fill('Test song');
 const clear=page.locator('.ds-search-field').getByRole('button',{name:'Очистить',exact:true});await expect(clear).toBeVisible();const box=await clear.boundingBox();expect(box!.width).toBeGreaterThanOrEqual(44);expect(box!.height).toBeGreaterThanOrEqual(44);await clear.click();await expect(input).toHaveValue('');await expect(clear).toHaveCount(0);
});

test('shared favorite button exposes pressed state on catalog rows',async({page})=>{
 await mockApi(page);await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');
 const row=page.locator('.track-row').filter({has:page.getByRole('button',{name:'Test song one',exact:true})});const heart=row.getByRole('button',{name:'В любимое',exact:true});await expect(heart).toHaveAttribute('aria-pressed','false');await heart.click();const liked=row.getByRole('button',{name:'Убрать из любимого',exact:true});await expect(liked).toHaveAttribute('aria-pressed','true');await liked.click();await expect(heart).toHaveAttribute('aria-pressed','false');
});

test('shared compact empty state preserves the search hint',async({page})=>{
 await mockApi(page);await page.goto('/#/search');await expect(page.locator('.ds-empty-inline')).toHaveText('Введите минимум 2 символа');
});

test('leaving search resets the field and results even after scrolling',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:390,height:568});
 const items=Array.from({length:15},(_,i)=>({providerTrackId:String(700+i),title:'Scroll song '+i,artist:'Artist',durationMs:8000,providerLyricsFormat:'LRC'}));
 await page.route(/^https:\/\/[^/]+\/demo\/search\?/,r=>r.fulfill({json:{items,nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.goto('/#/search');const input=page.getByRole('textbox',{name:'Поиск песни'}),nav=page.getByRole('navigation');
 await input.fill('Scroll song');await expect(page.locator('.track-row')).toHaveCount(15);
 await page.evaluate(()=>window.scrollTo(0,400));await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThan(350);
 await nav.getByRole('button',{name:'Профиль',exact:true}).click();await expect(page.getByRole('heading',{name:'Профиль',exact:true})).toBeVisible();await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBe(0);
 await nav.getByRole('button',{name:'Поиск',exact:true}).click();await expect(input).toHaveValue('');await expect(input).toBeFocused();await expect(page.locator('.track-row')).toHaveCount(0);await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBe(0);await expect(page.getByRole('region',{name:'История поиска'}).getByRole('button',{name:'Scroll song',exact:true})).toBeVisible();
});


test('opening a song clears the query but preserves submitted search history',async({page})=>{
 await mockApi(page);await page.goto('/#/search');const input=page.getByRole('textbox',{name:'Поиск песни'});
 await input.fill('Test song');await page.getByRole('button',{name:'Test song two',exact:true}).click();await expect(page).toHaveURL(/#\/track\/102$/);
 await page.getByRole('button',{name:'Назад',exact:true}).click();await expect(input).toHaveValue('');await expect(page.locator('.track-row')).toHaveCount(0);
 await page.getByRole('region',{name:'История поиска'}).getByRole('button',{name:'Test song',exact:true}).click();await expect(input).toHaveValue('Test song');await expect(page.getByRole('button',{name:'Test song two',exact:true})).toBeVisible();
});

test('search displays songs while deferred lyric checks are pending, then updates the same row',async({page})=>{
 await mockApi(page);
 const item={providerTrackId:'901',title:'Deferred song',artist:'Test artist',durationMs:8000};
 let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve});
 await page.route(/^https:\/\/[^/]+\/demo\/search\?/,r=>r.fulfill({json:{items:[item],nextCursor:null,lyricsDeferred:true},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.route(/\/demo\/track-metadata\/901(?:\?|$)/,async r=>{
  const headers={'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET, OPTIONS'};
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
  await gate;await r.fulfill({json:{...item,providerLyricsFormat:'NONE'},headers});
 });
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Deferred song');
 try{
  const row=page.locator('.track-row').filter({has:page.getByRole('button',{name:'Deferred song',exact:true})});
  await expect(row).toBeVisible();
  await expect(row.getByText('Текст отсутствует',{exact:true})).toHaveCount(0);
  release();await expect(row.getByText('Текст отсутствует',{exact:true})).toBeVisible();
  await expect(page.locator('.track-row')).toHaveCount(1);
 }finally{release()}
});

test('search finds current-profile playlists without waiting for songs or public discovery',async({page})=>{
 await mockApi(page);
 await page.setViewportSize({width:320,height:664});
 await page.addInitScript(()=>localStorage.setItem('anyminus:real-playlists',JSON.stringify([{id:'holiday',name:'Новогодняя Ёлка',trackIds:['101']},{id:'other',name:'Summer list',trackIds:['102']}])));
 await page.route(/\/demo\/playlists\/search\?/,route=>route.fulfill({status:404,headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('елка новогодняя');
 const lists=page.getByRole('region',{name:'Плейлисты',exact:true});
 await expect(lists.getByRole('button',{name:/Новогодняя Ёлка.*треков/})).toBeVisible();
 await expect(lists.getByText('Summer list')).toHaveCount(0);
 await lists.getByRole('button',{name:/Новогодняя Ёлка.*треков/}).click();
 await expect(page).toHaveURL(/#\/collection\/holiday$/);
 await expect(page.getByText('Новогодняя Ёлка',{exact:true})).toBeVisible();
});

test('public playlists never block songs and save into the profile only on explicit favorite',async({page})=>{
 await mockApi(page);
 let release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve});
 await page.route(/\/demo\/playlists\/search\?/,async route=>{
  expect(route.request().headers().authorization).toBeUndefined();
  expect(new URL(route.request().url()).searchParams.get('q')).toBe('Test song');
  await gate;
  await route.fulfill({json:{playlists:[
   {id:'ym-77-4',title:'Holiday songs',trackIds:['102','101','102']},
   {id:'ym-77-5',title:'Invalid listing',trackIds:['not-a-track']},
  ]},headers:{'Access-Control-Allow-Origin':'*'}});
 });
 await page.goto('/#/search');
 const input=page.getByRole('textbox',{name:'Поиск песни'}),lists=page.getByRole('region',{name:'Плейлисты',exact:true});
 await input.fill('Test song');
 try{
  await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
  await expect(lists).toHaveCount(0);
  release();
  await expect(lists.getByText('Holiday songs',{exact:true})).toBeVisible();
  await expect(lists.getByText('Invalid listing')).toHaveCount(0);
  await lists.getByRole('button',{name:/Holiday songs.*треков/}).click();
  await expect(page).toHaveURL(/#\/collection\/public-ym-77-4$/);
  await expect(page.getByText('Holiday songs',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus:real-playlists')||'[]'))).toEqual([]);
  await page.getByRole('button',{name:'Добавить плейлист в любимое: Holiday songs'}).click();
  await page.getByRole('navigation').getByRole('button',{name:'Любимое',exact:true}).click();
  await page.getByRole('button',{name:'Плейлисты · 1'}).click();
  await expect(page.getByText('Holiday songs',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus:real-playlists')||'[]')[0]?.trackIds)).toEqual(['102','101']);
 }finally{release()}
});

test('playlist cards scroll on the horizontal axis without changing the song list',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:320,height:664});
 await page.addInitScript(()=>localStorage.setItem('anyminus:real-playlists',JSON.stringify(Array.from({length:5},(_,i)=>({id:'s'+i,name:'Test song playlist '+i,trackIds:['101']})))));
 await page.route(/\/demo\/playlists\/search\?/,route=>route.fulfill({status:404,headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');
 const rail=page.getByRole('group',{name:'Плейлисты',exact:true});
 await expect(rail.locator('.playlist-search-card')).toHaveCount(5);
 expect(await rail.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
 await rail.getByRole('button',{name:/Test song playlist 4.*треков/}).focus();
 await expect.poll(()=>rail.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
});
