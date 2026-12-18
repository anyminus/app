import {test,expect,type Locator} from '@playwright/test';import {mockApi} from './fixture';
// A ready row opens karaoke instead of previewing the original; no redundant ready label is rendered.
async function expectCompactReadyRow(row:Locator,title:string,timeout=5000){await expect(row.getByRole('button',{name:'Открыть '+title,exact:true})).toBeVisible({timeout});await expect(row.locator('.track-database-status')).toHaveCount(0);await expect(row.getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);await expect(row.getByText('Караоке в базе',{exact:true})).toHaveCount(0);await expect(row.getByText('Караоке готово',{exact:true})).toHaveCount(0);}
test('real catalog, search, explicit creation and status',async({page})=>{const api=await mockApi(page,'accepted');await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();const input=page.getByRole('textbox',{name:'Поиск песни'});await input.fill('a');await expect(page.getByText('Введите минимум 2 символа')).toBeVisible();expect(api.requests).toEqual([]);await input.fill('Test song');await page.getByRole('button',{name:'Test song two',exact:true}).click();expect(api.enqueued).toBe(0);await expect(page.getByText('Караоке ещё не создано')).toBeVisible();await expect(page.getByRole('button',{name:'Проверить статус'})).toHaveCount(0);await page.getByRole('button',{name:'Создать караоке'}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible({timeout:10000});await expect(page.getByRole('button',{name:'Открыть караоке'})).toHaveCount(0);expect(api.enqueued).toBe(1);expect(api.media).toBe(2)});
test('ready playback retries lyrics without reloading audio or creating jobs',async({page})=>{const api=await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect(page.getByText('Не удалось проверить наличие текста (HTTP 503)',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Повторить загрузку текста'}).click();await expect(page.getByRole('button',{name:'Synthetic test line'})).toBeVisible();expect(api.media).toBe(2);expect(api.enqueued).toBe(0)});
test('obsolete data is not shown and API failures never fall back to demo tracks',async({page})=>{const api=await mockApi(page);await page.goto('/#/search');const input=page.getByRole('textbox',{name:'Поиск песни'});await input.fill('Test');await input.fill('Other artist');await expect(page.getByRole('button',{name:'Test song three',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Test song one',exact:true})).toHaveCount(0);await page.route(/^https:\/\/[^/]+\/demo\/search/,r=>r.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*'},json:{}}));await input.fill('another');await expect(page.getByRole('alert')).toContainText('503');await expect(page.locator('.track-row')).toHaveCount(0);expect(api.enqueued).toBe(0)});

test('ready search result starts automatically without enqueuing',async({page})=>{const api=await mockApi(page);await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Other artist');await page.getByRole('button',{name:'Test song three',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();expect(api.requests.filter(p=>p==='/demo/catalog/playback')).toHaveLength(1);expect(api.media).toBe(2);expect(api.enqueued).toBe(0)});

test('unknown readiness never offers creation until a successful status response',async({page})=>{
 const api=await mockApi(page);
 let release!:()=>void;const blocked=new Promise<void>(resolve=>{release=resolve});
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,async route=>{await blocked;await route.fulfill({status:503,json:{},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');await page.getByRole('button',{name:'Test song two',exact:true}).click();
 try{await expect(page.getByText('Проверяем наличие караоке…')).toBeVisible();await expect(page.getByRole('button',{name:'Создать караоке'})).toHaveCount(0);await expect(page.getByRole('button',{name:'Проверить статус'})).toHaveCount(0)}finally{release()}
 await expect(page.getByRole('alert')).toBeVisible();await expect(page.getByRole('button',{name:'Повторить загрузку'})).toBeVisible();await expect(page.getByRole('button',{name:'Создать караоке'})).toHaveCount(0);expect(api.enqueued).toBe(0);
});
test('search shows compact confirmed ready tracks and opens them without a status roundtrip',async({page})=>{
 const api=await mockApi(page);
 await page.route(/^https:\/\/[^/]+\/demo\/search(?:\?|$)/,r=>r.fulfill({json:{items:[{providerTrackId:'103',title:'Test song three',artist:'Other artist',durationMs:8000,lyricsFormat:'LRC',karaokeStatus:{state:'ready',pairOperationId:'00000000-0000-4000-8000-000000000001'}}],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));await page.goto('/');await expect(page.locator('.track-row').first()).toBeVisible();await expect(page.getByText('Текст с таймкодами',{exact:true})).toHaveCount(0);
 await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();await page.getByRole('textbox',{name:'Поиск песни'}).fill('Other artist');const row=page.locator('.track-row').filter({has:page.getByRole('button',{name:'Test song three',exact:true})});await expectCompactReadyRow(row,'Test song three');await expect(row.getByText('Текст с таймкодами',{exact:true})).toHaveCount(0);
 await row.getByRole('button',{name:'Test song three',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();expect(api.requests.filter(p=>p==='/demo/karaoke/status')).toHaveLength(0);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});

test('fresh search distinguishes ready tracks before selection and plays without auth, status or creation',async({page})=>{
 const api=await mockApi(page);const pair='00000000-0000-4000-8000-000000000001';let playbackBody:unknown;
 await page.route(/^https:\/\/[^/]+\/demo\/search(?:\?|$)/,route=>route.fulfill({json:{items:[
 {providerTrackId:'101',title:'Ready from search',artist:'Artist',durationMs:8000,lyricsFormat:'LRC',karaokeStatus:{state:'ready',pairOperationId:pair}},
 {providerTrackId:'102',title:'Unknown result',artist:'Artist',durationMs:8000,karaokeStatus:{state:'unknown',pairOperationId:pair}},
 {providerTrackId:'103',title:'Invalid pair',artist:'Artist',durationMs:8000,karaokeStatus:{state:'ready',pairOperationId:'invalid'}},
 {providerTrackId:'104',title:'Legacy result',artist:'Artist',durationMs:8000}
 ],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/playback$/,async route=>{if(route.request().method()==='POST')playbackBody=route.request().postDataJSON();await route.fallback()});
 await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Ready');
 const rows=page.locator('.track-row');await expect(rows).toHaveCount(4);
 await expectCompactReadyRow(rows.nth(0),'Ready from search');await expect(rows.nth(0).getByText('Текст с таймкодами',{exact:true})).toHaveCount(0);
 for(let i=1;i<4;i++){await expect(rows.nth(i).locator('.original-cover-button')).toBeVisible();await expect(rows.nth(i).getByText('Караоке в базе',{exact:true})).toHaveCount(0);}
 expect(api.requests.filter(p=>p.includes('/karaoke/status')||p==='/demo/auth')).toEqual([]);
 await rows.nth(0).getByRole('button',{name:'Ready from search',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 expect(playbackBody).toEqual({pairOperationId:pair,providerTrackId:'101',mediaTicket:true});expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
 expect(api.requests.filter(p=>p.includes('/karaoke/status')||p==='/demo/auth')).toEqual([]);
});
test('unknown search readiness retains status check on selection and does not create automatically',async({page})=>{
 const api=await mockApi(page,'accepted');
 await page.route(/^https:\/\/[^/]+\/demo\/search(?:\?|$)/,async route=>{
  const headers={'Access-Control-Allow-Origin':route.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization, content-type','Access-Control-Allow-Methods':'GET, OPTIONS'};
  if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers});return}
  await route.fulfill({json:{items:[{providerTrackId:'102',title:'Unknown song',artist:'Artist',durationMs:8000,karaokeStatus:{state:'unknown'}}]},headers});
 });
 // This case tests authenticated readiness, not the separate login/hydration race.
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.getByRole('button',{name:'Поиск',exact:true}).click();
 const input=page.getByRole('textbox',{name:'Поиск песни'});await input.fill('Unknown');await expect(input).toHaveValue('Unknown');await expect(page.getByRole('button',{name:'Unknown song',exact:true})).toBeVisible();
 await expect(page.getByText('Текст с таймкодами',{exact:true})).toHaveCount(0);expect(api.enqueued).toBe(0);
 await page.getByRole('button',{name:'Unknown song',exact:true}).click();await expect(page.getByRole('button',{name:'Создать караоке'})).toBeVisible();expect(api.requests.filter(p=>p==='/demo/karaoke/status')).toHaveLength(1);expect(api.enqueued).toBe(0);
});

test('artist pages find ready songs beyond the first catalog page and include collaborations',async({page})=>{
 const api=await mockApi(page);const pair='00000000-0000-4000-8000-000000000001';const cursors:string[]=[];
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>{const c=new URL(r.request().url()).searchParams.get('cursor');cursors.push(c??'first');return r.fulfill({json:{items:c?[{providerTrackId:'102',title:'Solo',artist:'ДЕЛЬФИН',durationSeconds:8,pairOperationId:pair,lyricsFormat:'LRC'},{providerTrackId:'103',title:'Collaboration',artist:'Другой, Дельфин',durationSeconds:8,pairOperationId:pair,lyricsFormat:'LRC'},{providerTrackId:'104',title:'Wrong artist',artist:'Дельфинчик',durationSeconds:8,pairOperationId:pair}]:[{providerTrackId:'101',title:'Unrelated',artist:'Other artist',durationSeconds:8,pairOperationId:pair}],nextCursor:c?null:'101'},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.goto('/#/artist/'+encodeURIComponent('Дельфин'));await page.getByRole('button',{name:'Готовые караоке',exact:true}).click();await expect(page.locator('.track-row')).toHaveCount(2);await expect(page.getByRole('button',{name:'Solo',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Collaboration',exact:true})).toBeVisible();for(const title of ['Solo','Collaboration'])await expectCompactReadyRow(page.locator('.track-row').filter({has:page.getByRole('button',{name:title,exact:true})}),title);await expect(page.getByText('Текст с таймкодами',{exact:true})).toHaveCount(0);expect(cursors).toEqual(['first','101']);
 await page.getByRole('button',{name:'Collaboration',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();expect(api.media).toBe(2);expect(api.enqueued).toBe(0);expect(api.requests).not.toContain('/demo/karaoke/status');
});

test('artist tabs separate ready database tracks and SDK popularity order',async({page})=>{
 const api=await mockApi(page);const pair='00000000-0000-4000-8000-000000000001';let popularCalls=0;
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>r.fulfill({json:{items:[{providerTrackId:'101',title:'Ready song',artist:'Дельфин',durationSeconds:8,pairOperationId:pair}],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.route(/^https:\/\/[^/]+\/demo\/artists\/popular(?:\?|$)/,r=>{popularCalls++;expect(new URL(r.request().url()).searchParams.get('name')).toBe('Дельфин');return r.fulfill({json:{artistId:'42',name:'Дельфин',nextCursor:null,items:[{providerTrackId:'102',title:'Most popular',artist:'Дельфин',durationMs:8000,karaokeStatus:{state:'unknown'}},{providerTrackId:'101',title:'Ready song',artist:'Дельфин',durationMs:8000,karaokeStatus:{state:'ready',pairOperationId:pair}},{providerTrackId:'103',title:'Popular only',artist:'Дельфин',durationMs:8000,karaokeStatus:{state:'ready',pairOperationId:pair}}]},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.goto('/#/artist/'+encodeURIComponent('Дельфин'));await expect(page.getByRole('button',{name:'Популярные песни',exact:true})).toHaveAttribute('aria-pressed','true');await expect(page.getByRole('button',{name:'Обзор',exact:true})).toHaveCount(0);await expect(page.locator('.track-row')).toHaveCount(3);
 await expect(page.locator('.track-row').nth(0).getByRole('button',{name:'Most popular',exact:true})).toBeVisible();await expect(page.locator('.track-row').nth(1).getByRole('button',{name:'Ready song',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Готовые караоке',exact:true}).click();await expect(page.locator('.track-row')).toHaveCount(1);await expect(page.getByRole('button',{name:'Popular only',exact:true})).toHaveCount(0);
 expect(api.requests).not.toContain('/demo/search');expect(popularCalls).toBe(1);
 await page.getByRole('button',{name:'Спеть',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});

test('unreleased popularity API shows a clear error, not search results',async({page})=>{
 const api=await mockApi(page);await page.route(/^https:\/\/[^/]+\/demo\/artists\/popular(?:\?|$)/,r=>r.fulfill({status:404,json:{},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.goto('/#/artist/'+encodeURIComponent('Test artist'));await expect(page.getByRole('button',{name:'Популярные песни',exact:true})).toHaveAttribute('aria-pressed','true');await expect(page.getByRole('alert')).toContainText('требуется обновление API');await expect(page.locator('.track-row')).toHaveCount(0);await page.getByRole('button',{name:'Готовые караоке',exact:true}).click();await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();expect(api.requests).not.toContain('/demo/search');
});

test('artist automatically loads every catalog page and displays all songs in overview',async({page})=>{
 const api=await mockApi(page);const pair='00000000-0000-4000-8000-000000000001';const cursors:string[]=[];
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>{
  const c=new URL(r.request().url()).searchParams.get('cursor');cursors.push(c??'first');const i=c?Number(c)-1000:0;
  return r.fulfill({json:{items:[{providerTrackId:String(2000+i),title:'Artist song '+i,artist:'Дельфин',durationSeconds:8,pairOperationId:pair}],nextCursor:i<11?String(1001+i):null},headers:{'Access-Control-Allow-Origin':'*'}});
 });
 await page.route(/^https:\/\/[^/]+\/demo\/search(?:\?|$)/,r=>r.fulfill({json:{items:[],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.goto('/#/artist/'+encodeURIComponent('Дельфин'));await page.getByRole('button',{name:'Готовые караоке',exact:true}).click();
 await expect(page.locator('.track-row')).toHaveCount(12);
 await expect(page.getByRole('button',{name:'Artist song 11',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Загрузить ещё',exact:true})).toHaveCount(0);
 expect(cursors).toHaveLength(12);expect(api.enqueued).toBe(0);expect(api.requests).not.toContain('/demo/karaoke/status');
 await expect(page.getByRole('button',{name:'Готовые караоке',exact:true})).toHaveAttribute('aria-pressed','true');
 expect(cursors).toHaveLength(12);
});

test('missing lyrics request is stored without background polling or automatic alerts',async({page})=>{
 const api=await mockApi(page,'accepted');let available=false,checks=0;
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>{checks++;return r.fulfill({json:available?{state:'available',format:'LRC',timing:'line',lines:[{text:'Ready line',startMs:100,endMs:900,startOrigin:'source'}]}:{state:'absent',format:'LRC',timing:'none',lines:[]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}})});
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');await page.goto('/#/track/101');
 await expect(page.getByText('Текст отсутствует в базе',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Запросить текст',exact:true}).click();await expect(page.getByText('Заявка сохранена',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Отменить заявку',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Запросить текст',exact:true})).toHaveCount(0);
 await expect.poll(()=>api.profileValues['anyminus:lyrics-subscriptions']).toContain('101');
 available=true;await page.getByRole('button',{name:'Все заявки на тексты — в профиле',exact:true}).click();await expect(page).toHaveURL(/#\/lyrics-notifications$/);await expect(page.getByText('Заявка сохранена',{exact:true})).toBeVisible();
 const baseline=checks;await page.clock.install();await page.clock.fastForward(310000);await page.clock.runFor(1000);expect(checks).toBe(baseline);await expect(page.getByRole('button',{name:'Текст готов: Test song one',exact:true})).toHaveCount(0);expect(api.enqueued).toBe(0);
 await page.getByRole('button',{name:'Отменить заявку'}).click();await expect(page.getByText('Пока пусто.',{exact:true})).toBeVisible();
});
test('pending 503 is not a confirmed missing-lyrics request',async({page})=>{
 await mockApi(page);await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({status:503,json:{state:'transient_error',format:'LRC',timing:'none',lines:[]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true','Access-Control-Expose-Headers':'X-AnyMinus-Lyrics-Provenance','X-AnyMinus-Lyrics-Provenance':'pending'}}));
 await page.goto('/#/track/101');await expect(page.getByText('Текст пока не готов',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Запросить текст'})).toHaveCount(0);
});
test('guest cannot create karaoke and is offered browser sign-in',async({page})=>{
 const api=await mockApi(page);await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song two');await page.getByRole('button',{name:'Test song two',exact:true}).click();await expect(page.getByRole('button',{name:'Войти через Telegram'})).toBeVisible();await expect(page.getByRole('button',{name:'Создать караоке'})).toHaveCount(0);expect(api.enqueued).toBe(0);
});
test('rejected Telegram initData blocks creation without auto-enqueue',async({page})=>{
 const api=await mockApi(page,'rejected');await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song two');await page.getByRole('button',{name:'Test song two',exact:true}).click();await expect(page.getByRole('button',{name:'Создать караоке'})).toHaveCount(0);expect(api.enqueued).toBe(0);
});
test('verified Telegram session displays profile and logout blocks creation',async({page})=>{
 const api=await mockApi(page,'accepted');await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-mini-session-v1')||'null')?.session?.name)).toBe('Test Telegram');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');await page.getByRole('button',{name:'Выйти из аккаунта',exact:true}).click();await page.getByRole('dialog',{name:'Выйти из аккаунта'}).getByRole('button',{name:'Выйти',exact:true}).click();await expect(page.getByRole('button',{name:'Войти через Telegram'})).toHaveCount(0);await expect(page.getByRole('button',{name:'Повторить',exact:true})).toBeVisible();await page.getByRole('navigation').getByRole('button',{name:'Поиск'}).click();await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song two');await page.getByRole('button',{name:'Test song two',exact:true}).click();await expect(page.getByRole('button',{name:'Создать караоке'})).toHaveCount(0);expect(api.enqueued).toBe(0);
});
test('browser OIDC callback validates stored state and restores profile',async({page})=>{
 const api=await mockApi(page);let exchanged=0;
 await page.route('https://cdn4.telesco.pe/file/avatar.jpg',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="purple"/></svg>'}));
 await page.addInitScript(()=>{if(location.search.includes('code=fixture'))sessionStorage.setItem('anyminus:telegram-oidc-pending',JSON.stringify({state:'fixture-state',verifier:'v'.repeat(43),returnHash:'#/profile',expires:Date.now()+60000}))});
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram\/exchange$/,async r=>{
  const headers={'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(r.request().method()==='OPTIONS'){await r.fulfill({status:204,headers});return}
  exchanged++;expect(r.request().postDataJSON()).toEqual({code:'fixture',state:'fixture-state',verifier:'v'.repeat(43)});
  await r.fulfill({json:{accessToken:'test-telegram-only',tokenType:'Bearer',expiresIn:1800,name:'Browser Telegram',photoUrl:'https://cdn4.telesco.pe/file/avatar.jpg'},headers});
 });
 await page.goto('/?code=fixture&state=fixture-state');await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-browser-session-v1')||'null')?.name)).toBe('Browser Telegram');await expect(page.locator('.profile-avatar-photo')).toHaveAttribute('src','https://cdn4.telesco.pe/file/avatar.jpg');expect(exchanged).toBe(1);expect(new URL(page.url()).search).toBe('');expect(await page.evaluate(()=>sessionStorage.getItem('anyminus:telegram-oidc-pending'))).toBeNull();expect(api.enqueued).toBe(0);await page.reload();await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-browser-session-v1')||'null')?.name)).toBe('Browser Telegram');await expect(page.locator('.profile-avatar-photo')).toBeVisible();expect(exchanged).toBe(1);await page.getByRole('button',{name:'Выйти из аккаунта',exact:true}).click();await page.getByRole('dialog',{name:'Выйти из аккаунта'}).getByRole('button',{name:'Выйти',exact:true}).click();await expect(page.getByRole('button',{name:'Войти через Telegram'})).toBeVisible();await expect(page.locator('.profile-avatar-photo')).toHaveCount(0);await page.reload();await expect(page.getByRole('button',{name:'Войти через Telegram'})).toBeVisible();
});
test('browser OIDC callback without matching pending state never exchanges',async({page})=>{
 await mockApi(page);let calls=0;await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram\/exchange$/,r=>{calls++;return r.abort()});
 await page.goto('/?code=fixture&state=untrusted');await expect(page.getByRole('button',{name:'Войти через Telegram'})).toBeVisible();await expect(page.getByText('Не удалось подтвердить вход через Telegram. Попробуйте ещё раз.')).toBeVisible();expect(calls).toBe(0);
});

test('home omits redundant ready label but retains exceptional lyrics statuses',async({page})=>{await mockApi(page);const pair='00000000-0000-4000-8000-000000000001';await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>r.fulfill({json:{items:[{providerTrackId:'101',title:'Plain song',artist:'Artist',durationSeconds:8,pairOperationId:pair,lyricsFormat:'TEXT'},{providerTrackId:'102',title:'Timed song',artist:'Artist',durationSeconds:8,pairOperationId:pair,lyricsFormat:'LRC'},{providerTrackId:'103',title:'Unknown song',artist:'Artist',durationSeconds:8,pairOperationId:pair},{providerTrackId:'104',title:'Missing song',artist:'Artist',durationSeconds:8,pairOperationId:pair,lyricsFormat:'NONE'},{providerTrackId:'105',title:'Not ready',artist:'Artist',durationSeconds:8,lyricsFormat:'LRC'}],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));await page.goto('/');const plain=page.locator('.track-row').filter({hasText:'Plain song'});await expect(plain.getByText('Текст доступен',{exact:true})).toBeVisible();await expect(plain.getByText('Текст с таймкодами',{exact:true})).toHaveCount(0);await expect(plain.locator('.track-database-status')).toHaveClass(/database-unverified/);await expect(page.locator('.track-row')).toHaveCount(4);await expect(page.getByRole('button',{name:'Not ready',exact:true})).toHaveCount(0);await expect(page.locator('.track-row .track-database-status')).toHaveCount(2);await expect(page.locator('.track-row').filter({hasText:'Timed song'}).locator('.track-database-status')).toHaveCount(0);await expect(page.getByText('Караоке в базе',{exact:true})).toHaveCount(0);await expect(page.locator('.track-row').filter({hasText:'Unknown song'}).locator('.track-database-status')).toHaveCount(0);for(const [title,label] of [['Missing song','Караоке без текста']])await expect(page.locator('.track-row').filter({hasText:title}).getByText(label,{exact:true})).toBeVisible();for(const label of ['Текст с таймкодами','Текст отсутствует','Формат текста уточняется','Создать караоке'])await expect(page.getByText(label,{exact:true})).toHaveCount(0);});

for(const [format,label,style] of [['LRC','Текст с таймкодами','track-ready'],['TEXT','Синхронизация текста','track-ready-unverified']] as const){test('create karaoke preserves '+format+' status without a header label',async({page})=>{const api=await mockApi(page,'accepted');const pair='00000000-0000-4000-8000-000000000001';await page.route(/\/demo\/track-metadata\/102\?lyricsPreflight=1$/,r=>r.request().method()==='OPTIONS'?r.fallback():r.fulfill({json:{providerTrackId:'102',title:'Test song two',artist:'Test artist',durationMs:8000,providerLyricsFormat:format},headers:{'Access-Control-Allow-Origin':'*'}}));await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.fulfill({json:api.enqueued?{state:'ready',pairOperationId:pair,lyricsFormat:format}:{state:'none'},headers:{'Access-Control-Allow-Origin':'*'}}));await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({status:503,json:{state:'transient_error'},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');await page.getByRole('button',{name:'Test song two',exact:true}).click();await page.getByRole('button',{name:'Создать караоке'}).click();await expect(page.getByText('Формат текста уточняется…')).toHaveCount(0);if(format==='TEXT'){await expect(page.getByText('Проверяем готовность текста…',{exact:true})).toBeVisible({timeout:10000});await expect(page.getByRole('region',{name:'Плеер караоке'})).toHaveCount(0);expect(api.media).toBe(0)}else{await expect(page.getByRole('region',{name:'Плеер караоке'})).toBeVisible({timeout:10000});await expect(page.locator('.karaoke-heading .song-lyrics-status')).toHaveCount(0)}expect(api.enqueued).toBe(1)});}

test('artist popular uncreated tracks warn before any creation and preserve unknown',async({page})=>{const api=await mockApi(page);const headers={'Access-Control-Allow-Origin':'*'};await page.route(/^https:\/\/[^/]+\/demo\/artists\/popular(?:\?|$)/,r=>r.fulfill({json:{artistId:'42',name:'Test',items:[{providerTrackId:'102',title:'Plain preview',artist:'Test',durationMs:8000,providerLyricsFormat:'TEXT'},{providerTrackId:'106',title:'Missing preview',artist:'Test',durationMs:8000,providerLyricsFormat:'NONE'},{providerTrackId:'107',title:'Unknown preview',artist:'Test',durationMs:8000}],nextCursor:null},headers}));await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.fulfill({json:{state:'none'},headers}));await page.route(/\/demo\/track-metadata\/106\?lyricsPreflight=1$/,r=>r.request().method()==='OPTIONS'?r.fallback():r.fulfill({json:{providerTrackId:'106',title:'Missing preview',artist:'Test',durationMs:8000,providerLyricsFormat:'NONE',externalLyricsPreflight:'not_found',externalLyricsEligible:false},headers}));await page.goto('/#/artist/Test?author_id=42');await page.getByRole('button',{name:'Популярные песни'}).click();await expect(page.locator('.track-row').filter({hasText:'Plain preview'}).getByRole('button',{name:'Создать караоке'})).toBeVisible();await expect(page.locator('.track-row').filter({hasText:'Missing preview'}).getByText('Текст отсутствует')).toBeVisible();await expect(page.locator('.track-row').filter({hasText:'Unknown preview'}).getByText('Проверить текст')).toHaveCount(0);await page.getByRole('button',{name:'Missing preview',exact:true}).click();await expect(page.locator('.song-lyrics-preview').getByText('Текст отсутствует',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Создать караоке'})).toHaveCount(0);await expect(page.getByText('В подключённых каталогах не найден текст этой версии песни.',{exact:true})).toBeVisible();await page.getByRole("button",{name:"Запросить текст",exact:true}).click();await expect(page.getByRole("dialog",{name:"Необходима авторизация"})).toContainText("Для подачи заявки на текст войдите через Telegram.");expect(api.enqueued).toBe(0)});

test('all search results show provider or stored lyric availability before create',async({page})=>{const api=await mockApi(page);const pair='00000000-0000-4000-8000-000000000001';await page.route(/^https:\/\/[^/]+\/demo\/search(?:\?|$)/,r=>r.fulfill({json:{items:[{providerTrackId:'101',title:'Search timed',artist:'Artist',durationMs:8000,providerLyricsFormat:'LRC'},{providerTrackId:'102',title:'Search plain',artist:'Artist',durationMs:8000,providerLyricsFormat:'TEXT'},{providerTrackId:'103',title:'Search absent',artist:'Artist',durationMs:8000,providerLyricsFormat:'NONE'},{providerTrackId:'104',title:'Search unknown',artist:'Artist',durationMs:8000},{providerTrackId:'105',title:'Search ready',artist:'Artist',durationMs:8000,providerLyricsFormat:'NONE',lyricsFormat:'LRC',karaokeStatus:{state:'ready',pairOperationId:pair}},{providerTrackId:'106',title:'Search ready without lyrics',artist:'Artist',durationMs:8000,providerLyricsFormat:'NONE',lyricsFormat:'NONE',karaokeStatus:{state:'ready',pairOperationId:pair}}],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Search');for(const [name,label] of [['Search timed','Создать караоке'],['Search plain','Создать караоке'],['Search absent','Текст отсутствует'],['Search unknown','Создать караоке']])await expect(page.locator('.track-row').filter({has:page.getByRole('button',{name,exact:true})}).getByText(label,{exact:true})).toBeVisible();const timedReady=page.locator('.track-row').filter({has:page.getByRole('button',{name:'Search ready',exact:true})});await expectCompactReadyRow(timedReady,'Search ready');await expect(timedReady.getByText('Текст с таймкодами',{exact:true})).toHaveCount(0);await expect(timedReady.getByText('Создать караоке',{exact:true})).toHaveCount(0);await expect(timedReady.locator('.track-database-status')).toHaveCount(0);await expect(timedReady.locator('.track-ready')).toHaveCount(0);const missingReady=page.locator('.track-row').filter({has:page.getByRole('button',{name:'Search ready without lyrics',exact:true})});await expect(missingReady.getByText('Караоке без текста',{exact:true})).toBeVisible();await expect(missingReady.getByText('Текст отсутствует',{exact:true})).toHaveCount(0);await expect(missingReady.locator('.track-ready')).toHaveCount(0);expect(api.enqueued).toBe(0)});

test('home shuffles the whole catalog server-side on reload and keeps one seed for pagination',async({page})=>{
 await mockApi(page);const pair='00000000-0000-4000-8000-000000000001';const calls:{seed:string|null;cursor:string|null}[]=[];
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>{const url=new URL(r.request().url());const seed=url.searchParams.get('seed'),cursor=url.searchParams.get('cursor');calls.push({seed,cursor});const ids=cursor?['1','901']:['999','7'];return r.fulfill({json:{items:ids.map(id=>({providerTrackId:id,title:'Shuffle '+id,artist:'Artist',durationSeconds:8,pairOperationId:pair})),nextCursor:cursor?null:'7'},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.goto('/#/home');await expect(page.getByRole('button',{name:'Shuffle 999',exact:true})).toBeVisible();expect(calls[0].seed).toMatch(/^[a-zA-Z0-9_-]{1,64}$/);await expect(page.getByRole('button',{name:'Shuffle 901',exact:true})).toBeVisible();expect(calls[1]).toEqual({seed:calls[0].seed,cursor:'7'});await expect(page.locator('.track-row')).toHaveCount(4);await page.reload();await expect(page.getByRole('button',{name:'Shuffle 999',exact:true})).toBeVisible();expect(calls[2].cursor).toBeNull();expect(calls[2].seed).not.toBe(calls[0].seed);
});

test('karaoke completion notice follows navigation, opens the ready track and never enqueues twice',async({page})=>{
 const api=await mockApi(page,'accepted');let ready=false;const pair='00000000-0000-4000-8000-000000000001';
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>{if(r.request().method()==='OPTIONS'||new URL(r.request().url()).searchParams.get('providerTrackId')!=='102')return r.fallback();return r.fulfill({json:ready?{state:'ready',pairOperationId:pair,lyricsFormat:'LRC'}:{state:api.enqueued?'running':'none'},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');await page.getByRole('button',{name:'Test song two',exact:true}).click();await page.getByRole('button',{name:'Создать караоке'}).click();await expect(page.getByText('Ожидает начала обработки',{exact:true})).toBeVisible();await expect(page.getByText('Не обязательно ждать здесь',{exact:true})).toBeVisible();await expect(page.getByText('Вы можете выбрать другую песню. Когда караоке будет готово, мы пришлём уведомление в открытом приложении.',{exact:true})).toBeVisible();expect(api.enqueued).toBe(1);
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();await page.getByRole('navigation').getByRole('button',{name:'Профиль',exact:true}).click();await expect(page.getByRole('button',{name:'Мои заказы',exact:true})).toBeVisible();await expect(page.locator('.ds-profile .lyric-notice-row')).toHaveCount(0);
 ready=true;const notice=page.getByRole('complementary',{name:'Уведомление о готовом караоке'});await expect(notice).toBeVisible({timeout:20000});await expect(notice.getByText('Test song two',{exact:true})).toBeVisible();expect(api.media).toBe(0);
 await notice.getByRole('button',{name:/Открыть караоке/}).click();await expect(page).toHaveURL(/#\/track\/102$/);await expect(notice).toHaveCount(0);await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:10000});expect(api.enqueued).toBe(1);expect(api.media).toBe(2);
});

test('ready WebSocket hint immediately confirms only subscribed track and opens notification',async({page})=>{
 const api=await mockApi(page,'accepted');let ready=false;let statusChecks=0;const pair='00000000-0000-4000-8000-000000000001';const subscriptions:string[][]=[];
 await page.addInitScript(()=>{class MockSocket extends EventTarget{onopen:((e:Event)=>void)|null=null;onmessage:((e:MessageEvent)=>void)|null=null;onerror:((e:Event)=>void)|null=null;onclose:((e:Event)=>void)|null=null;constructor(_url:string,protocols:string[]){super();Reflect.set(window,'__readySocket',this);Reflect.set(window,'__readyProtocols',protocols);window.setTimeout(()=>{this.onopen?.(new Event('open'));this.onmessage?.(new MessageEvent('message',{data:JSON.stringify({type:'subscribed',v:1})}))},10)}send(message:string){if(message==='ping')this.onmessage?.(new MessageEvent('message',{data:'pong'}))}close(){}}Object.defineProperty(window,'WebSocket',{configurable:true,value:MockSocket});});
 await page.route(/^https:\/\/[^/]+\/demo\/notifications\/ticket$/,r=>{const req=r.request();if(req.method()==='OPTIONS')return r.fallback();const ids=req.postDataJSON().trackIds;subscriptions.push(ids);return r.fulfill({json:{ticket:ids.length?'track.signature':'public.signature',expiresIn:60},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>{if(r.request().method()==='OPTIONS'||new URL(r.request().url()).searchParams.get('providerTrackId')!=='102')return r.fallback();statusChecks++;return r.fulfill({json:ready?{state:'ready',pairOperationId:pair,lyricsFormat:'LRC'}:{state:api.enqueued?'running':'none'},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');await page.getByRole('button',{name:'Test song two',exact:true}).click();await page.getByRole('button',{name:'Создать караоке'}).click();await expect(page.getByText('Ожидает начала обработки',{exact:true})).toBeVisible();await expect(page.getByText('Не обязательно ждать здесь',{exact:true})).toBeVisible();await expect(page.getByText('Вы можете выбрать другую песню. Когда караоке будет готово, мы пришлём уведомление в открытом приложении.',{exact:true})).toBeVisible();
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();await expect.poll(()=>subscriptions.filter(ids=>ids.length)).toEqual([['102']]);await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__readyProtocols'))).toEqual(['anyminus.ready.v1','track.signature']);
 await page.waitForTimeout(500);const before=statusChecks;
 await page.evaluate(()=>Reflect.get(window,'__readySocket').onmessage(new MessageEvent('message',{data:JSON.stringify({type:'karaoke.ready',v:1,trackId:'999'})})));await page.waitForTimeout(200);expect(statusChecks).toBe(before);
 ready=true;await page.evaluate(()=>Reflect.get(window,'__readySocket').onmessage(new MessageEvent('message',{data:JSON.stringify({type:'karaoke.ready',v:1,trackId:'102'})})));
 const notice=page.getByRole('complementary',{name:'Уведомление о готовом караоке'});await expect(notice).toBeVisible({timeout:3000});expect(api.enqueued).toBe(1);expect(api.media).toBe(0);
 await notice.getByRole('button',{name:/Открыть караоке/}).click();await expect(page).toHaveURL(/#\/track\/102$/);await expect(notice).toHaveCount(0);
});


test('authoritative unknown format clears stale cached status and never claims timed lyrics',async({page})=>{await mockApi(page);const pair='00000000-0000-4000-8000-000000000001';await page.addInitScript(({pair})=>{localStorage.setItem('anyminus:real-track-cache',JSON.stringify({'101':{providerTrackId:'101',title:'Previously cached',artist:'Artist',durationMs:8000,pairOperationId:pair,lyricsFormat:'NONE'}}))},{pair});await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>r.fulfill({json:{items:[{providerTrackId:'101',title:'Previously cached',artist:'Artist',durationSeconds:8,pairOperationId:pair,lyricsFormat:null}],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));await page.goto('/');const row=page.locator('.track-row').filter({hasText:'Previously cached'});await expect(row.getByRole('button',{name:'Previously cached',exact:true})).toBeVisible();await expect(row.locator('.track-database-status')).toHaveCount(0);await expect(row.getByText('Формат текста уточняется',{exact:true})).toHaveCount(0);await expect(row.locator('.track-ready')).toHaveCount(0);await expect(row.getByText('Текст отсутствует',{exact:true})).toHaveCount(0);await expect(row.getByText('Текст с таймкодами',{exact:true})).toHaveCount(0)});

test('fresh popular and search results cannot resurrect a deleted cached karaoke pair',async({page})=>{
 await mockApi(page);const pair='00000000-0000-4000-8000-000000000001';
 await page.addInitScript(({pair})=>{localStorage.setItem('anyminus:real-track-cache',JSON.stringify({'999':{providerTrackId:'999',title:'Deleted karaoke',artist:'Test',durationMs:8000,pairOperationId:pair,lyricsFormat:null}}));localStorage.setItem('anyminus:real-favorites',JSON.stringify(['999']))},{pair});
 const result={providerTrackId:'999',title:'Deleted karaoke',artist:'Test',durationMs:8000,providerLyricsFormat:'NONE',karaokeStatus:{state:'unknown'}};
 const headers={'Access-Control-Allow-Origin':'*'};
 await page.route(/^https:\/\/[^/]+\/demo\/artists\/popular(?:\?|$)/,r=>r.fulfill({json:{artistId:'42',name:'Test',items:[result],nextCursor:null},headers}));
 await page.route(/^https:\/\/[^/]+\/demo\/search(?:\?|$)/,r=>r.fulfill({json:{items:[result],nextCursor:null},headers}));
 await page.goto('/#/artist/Test?author_id=42');await page.getByRole('button',{name:'Популярные песни'}).click();
 const row=page.locator('.track-row').filter({hasText:'Deleted karaoke'});await expect(row.getByText('Текст отсутствует',{exact:true})).toBeVisible();await expect(row.getByText('Формат текста уточняется',{exact:true})).toHaveCount(0);await expect(row.getByRole('button',{name:'Слушать оригинал: Deleted karaoke'})).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus:real-track-cache')!)['999'].pairOperationId)).toBeNull();
 await expect(row.getByRole('button',{name:'Убрать из любимого'})).toBeVisible();
 await page.getByRole('navigation').getByRole('button',{name:'Поиск'}).click();await page.getByRole('textbox',{name:'Поиск песни'}).fill('Deleted karaoke');await expect(row.getByText('Текст отсутствует',{exact:true})).toBeVisible();await expect(row.getByRole('button',{name:'Слушать оригинал: Deleted karaoke'})).toBeVisible();
});

test('artist tab order and last selected tab survive track navigation and reload',async({page})=>{
 await mockApi(page);const headers={'Access-Control-Allow-Origin':'*'};
 await page.route(/^https:\/\/[^/]+\/demo\/artists\/popular(?:\?|$)/,r=>r.fulfill({json:{artistId:'42',name:'Test',items:[{providerTrackId:'102',title:'Popular song',artist:'Test',durationMs:8000,providerLyricsFormat:'NONE'}],nextCursor:null},headers}));
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.fulfill({json:{state:'none'},headers}));
 await page.goto('/#/artist/Test?author_id=42');
 const tabs=page.locator('.artist-tabs button');await expect(tabs.nth(0)).toHaveText('Популярные песни');await expect(tabs.nth(1)).toHaveText('Готовые караоке');
 await expect(tabs.nth(0)).toHaveAttribute('aria-pressed','true');await page.getByRole('button',{name:'Popular song',exact:true}).click();await expect(page.getByText('Караоке ещё не создано')).toBeVisible();await page.getByRole('button',{name:'Назад',exact:true}).click();
 await expect(tabs.nth(0)).toHaveAttribute('aria-pressed','true');await expect(page.getByRole('button',{name:'Popular song',exact:true})).toBeVisible();await tabs.nth(1).click();await expect(tabs.nth(1)).toHaveAttribute('aria-pressed','true');await page.reload();await expect(tabs.nth(1)).toHaveAttribute('aria-pressed','true');await page.goto('/#/artist/Other?author_id=43');await expect(tabs.nth(0)).toHaveAttribute('aria-pressed','true');
});

test('one tap on create in artist list enqueues once and updates to stored karaoke without navigating',async({page})=>{
 const mock=await mockApi(page,'accepted');const headers={'Access-Control-Allow-Origin':'*'};let completed=false;
 await page.route(/^https:\/\/[^/]+\/demo\/artists\/popular(?:\?|$)/,r=>r.fulfill({json:{artistId:'42',name:'Test',items:[{providerTrackId:'102',title:'Queue song',artist:'Test',durationMs:8000,providerLyricsFormat:'LRC'},{providerTrackId:'106',title:'Missing song',artist:'Test',durationMs:8000,providerLyricsFormat:'NONE'}],nextCursor:null},headers}));
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.fulfill({json:completed?{state:'ready',pairOperationId:'00000000-0000-4000-8000-000000000001',lyricsFormat:'LRC'}:{state:mock.enqueued?'queued':'none'},headers}));
 // Wait for the authenticated profile gate before entering the artist route.
 // Derive the mocked status from the accepted POST counter, not a second flag
 // assigned after the response has already been delivered to the browser.
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');
 await page.evaluate(()=>{location.hash='#/artist/Test?author_id=42'});const row=page.locator('.track-row').filter({hasText:'Queue song'});
 await expect(page.locator('.track-row').filter({hasText:'Missing song'}).getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);
 await row.getByRole('button',{name:'Создать караоке',exact:true}).click();await expect(row.getByText('Добавлено в очередь',{exact:true})).toBeVisible();await expect(row.getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);expect(mock.enqueued).toBe(1);expect(mock.media).toBe(0);await expect(page).toHaveURL(/#\/artist\/Test/);
 await expect.poll(()=>{try{return JSON.parse(mock.profileValues['anyminus:karaoke-notifications']||'{}')['102']?.state}catch{return null}}).toBe('waiting');
 await page.reload();await expect(row.getByText('Добавлено в очередь',{exact:true})).toBeVisible();expect(mock.enqueued).toBe(1);
 completed=true;await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expectCompactReadyRow(row,'Queue song',20000);await expect.poll(()=>page.evaluate(()=>{const t=JSON.parse(localStorage.getItem('anyminus:real-track-cache')||'{}')['102'];return [t?.pairOperationId,t?.lyricsFormat]})).toEqual(['00000000-0000-4000-8000-000000000001','LRC']);await expect(row.getByText('Текст с таймкодами',{exact:true})).toHaveCount(0);await expect(row.locator('.track-database-status')).toHaveCount(0);await expect(row.getByText('Добавлено в очередь',{exact:true})).toHaveCount(0);expect(mock.enqueued).toBe(1);await expect(page).toHaveURL(/#\/artist\/Test/);
});
test('row enqueue outage never confirms a job and permits retry only after cooldown',async({page})=>{
 await page.clock.install();
 const mock=await mockApi(page,'accepted');const headers={'Access-Control-Allow-Origin':'*'};
 await page.route(/^https:\/\/[^/]+\/demo\/artists\/popular(?:\?|$)/,r=>r.fulfill({json:{artistId:'42',name:'Test',items:[{providerTrackId:'102',title:'Retry song',artist:'Test',durationMs:8000,providerLyricsFormat:'LRC'}],nextCursor:null},headers}));
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke$/,r=>r.request().method()==='OPTIONS'?r.fallback():r.fulfill({status:503,json:{},headers}));
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');await page.evaluate(()=>{location.hash='#/artist/Test?author_id=42'});const row=page.locator('.track-row').filter({hasText:'Retry song'});await row.getByRole('button',{name:'Создать караоке',exact:true}).click();await expect(row.getByRole('button',{name:'Временно недоступно',exact:true})).toBeDisabled();await expect(row.getByText('Добавлено в очередь')).toHaveCount(0);expect(mock.enqueued).toBe(0);await page.clock.fastForward(120001);await expect(row.getByRole('button',{name:'Создать караоке',exact:true})).toBeEnabled();expect(mock.enqueued).toBe(0);
});

 test('song list clamps long clickable artist credits to two lines at mobile widths',async({page})=>{
 await mockApi(page);const names=['Muse','Matthew Bellamy','Dominic Howard','Chris Wolstenholme','Additional Artist With A Long Name'];const credits=names.map((name,i)=>({author_id:String(40+i),name}));await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>r.fulfill({json:{items:[{providerTrackId:'101',title:'Collaboration layout',artist:names.join(', '),artistCredits:credits,durationSeconds:8,pairOperationId:'00000000-0000-4000-8000-000000000001',lyricsFormat:'TEXT'}],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));await page.goto('/');const row=page.locator('.track-row').filter({has:page.getByRole('button',{name:'Collaboration layout',exact:true})}),artists=row.locator('.track-artist-lines');await expect(artists).toBeVisible();await expect(artists).toHaveAttribute('title',names.join(', '));await expect(artists).toHaveText(names.join(', '));await expect(artists.locator('button')).toHaveCount(0);await expect(artists.locator('a')).toHaveCount(names.length);await expect(row.getByText('Текст доступен',{exact:true})).toBeVisible();
 for(const width of [320,390,540]){await page.setViewportSize({width,height:700});const geometry=await artists.evaluate(el=>({height:el.getBoundingClientRect().height,line:parseFloat(getComputedStyle(el).lineHeight),clamp:getComputedStyle(el).webkitLineClamp}));expect(geometry.height).toBeGreaterThan(geometry.line+1);expect(geometry.height).toBeLessThanOrEqual(geometry.line*2+1);expect(geometry.clamp).toBe('2');const bounds=await artists.evaluate(el=>({width:el.clientWidth,parentWidth:el.parentElement!.clientWidth,links:[...el.querySelectorAll('a')].map(a=>({display:getComputedStyle(a).display,overflow:getComputedStyle(a).textOverflow}))}));expect(bounds.width).toBe(bounds.parentWidth);expect(bounds.links.every(a=>a.display==='inline'&&a.overflow==='clip')).toBe(true);await expect(artists).toHaveCSS('max-height','34px');await expect(artists).toHaveCSS('line-height','17px');await expect(row.locator('.track-database-status')).toHaveCount(1)}
 await artists.getByRole('link',{name:'Muse',exact:true}).click();await expect(page).toHaveURL(/#\/artist\/Muse\?author_id=40$/);
 });

test('unknown lyrics can be verified on track open and the verified capability is reused',async({page})=>{
 await mockApi(page);const headers={'Access-Control-Allow-Origin':'*'};let checked=0;
 await page.route(/^https:\/\/[^/]+\/demo\/search(?:\?|$)/,r=>r.fulfill({json:{items:[{providerTrackId:'107',title:'Verify lyrics',artist:'Artist',durationMs:8000}],nextCursor:null},headers}));
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.fulfill({json:{state:'none'},headers}));
 await page.route(/^https:\/\/[^/]+\/demo\/track-metadata\/107\?lyricsPreflight=1$/,r=>{if(r.request().method()==='OPTIONS')return r.fallback();checked++;return r.fulfill({json:{providerTrackId:'107',title:'Verify lyrics',artist:'Artist',durationMs:8000,providerLyricsFormat:'TEXT'},headers})});
 await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Verify');await expect(page.getByRole('button',{name:'Проверить текст',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Verify lyrics',exact:true}).click();
 await expect(page.locator('.song-lyrics-preview').getByText('Текст доступен',{exact:true})).toBeVisible();expect(checked).toBe(1);
 await page.getByRole('button',{name:'Назад',exact:true}).click();const input=page.getByRole('textbox',{name:'Поиск песни'});await expect(input).toHaveValue('');await input.fill('Verify');await expect(page.locator('.track-row').getByText('Создать караоке',{exact:true})).toBeVisible();
});

test('ready artist row retains confirmed timed lyrics after a partial catalog response and after playback',async({page})=>{
 await mockApi(page);const pair='00000000-0000-4000-8000-000000000001',headers={'Access-Control-Allow-Origin':'*'};
 const song={providerTrackId:'101',title:'Verified song',artist:'Test',durationMs:8000,karaokeStatus:{state:'ready',pairOperationId:pair},lyricsFormat:null};
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>r.fulfill({json:{items:[{providerTrackId:'101',title:'Verified song',artist:'Test',durationSeconds:8,pairOperationId:pair,lyricsFormat:null}],nextCursor:null},headers}));
 await page.route(/^https:\/\/[^/]+\/demo\/artists\/popular(?:\?|$)/,r=>r.fulfill({json:{artistId:'42',name:'Test',items:[song],nextCursor:null},headers}));
 await page.route(/\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'Synthetic test line',startMs:100,endMs:900,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.goto('/#/artist/Test?author_id=42');const row=page.locator('.track-row').filter({has:page.getByRole('button',{name:'Verified song',exact:true})});
 await expectCompactReadyRow(row,'Verified song');
 await row.getByRole('button',{name:'Verified song',exact:true}).click();await expect(page.getByRole('button',{name:'Synthetic test line',exact:true})).toBeVisible({timeout:15000});
 const cachedLyrics=()=>page.evaluate(()=>{const t=JSON.parse(localStorage.getItem('anyminus:real-track-cache')||'{}')['101'];return [t?.pairOperationId,t?.lyricsFormat]});await expect.poll(cachedLyrics).toEqual([pair,'LRC']);
 await page.getByRole('button',{name:'Назад',exact:true}).click();await expect(page).toHaveURL(/#\/artist\/Test\?author_id=42$/);await expectCompactReadyRow(row,'Verified song');await expect.poll(cachedLyrics).toEqual([pair,'LRC']);await page.reload();await expectCompactReadyRow(row,'Verified song');await expect.poll(cachedLyrics).toEqual([pair,'LRC']);
});

test('unknown lyric capability opens the detail and verifies before any enqueue',async({page})=>{
 const mock=await mockApi(page,'accepted');const headers={'Access-Control-Allow-Origin':'*'};
 await page.route(/^https:\/\/[^/]+\/demo\/artists\/popular(?:\?|$)/,r=>r.fulfill({json:{artistId:'42',name:'Test',items:[{providerTrackId:'107',title:'Unknown capability song',artist:'Test',durationMs:8000},{providerTrackId:'106',title:'Confirmed absent song',artist:'Test',durationMs:8000,providerLyricsFormat:'NONE'}],nextCursor:null},headers}));
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>{const cors={'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization, content-type','Access-Control-Allow-Methods':'GET, OPTIONS'};return r.request().method()==='OPTIONS'?r.fulfill({status:204,headers:cors}):r.fulfill({json:{state:mock.enqueued?'queued':'none'},headers:cors})});
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');
 await page.evaluate(()=>{location.hash='#/artist/Test?author_id=42'});
 const row=page.locator('.track-row').filter({hasText:'Unknown capability song'}),action=row.getByRole('button',{name:'Создать караоке',exact:true});
 await expect(action).toBeVisible();await expect(row.getByText('Проверить текст',{exact:true})).toHaveCount(0);
 await expect(page.locator('.track-row').filter({hasText:'Confirmed absent song'}).getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);
 expect(mock.enqueued).toBe(0);await action.click();await expect(page).toHaveURL(/#\/track\/107$/);await expect(page.getByRole('button',{name:'Создать караоке',exact:true})).toBeDisabled();expect(mock.enqueued).toBe(0);
});

test('Mini App rejected initData offers a fresh launch, never browser OAuth button',async({page})=>{await mockApi(page,'rejected');await page.goto('/#/profile');await expect(page.getByRole('alert').filter({hasText:'Telegram не подтвердил вход'})).toBeVisible();await expect(page.getByRole('button',{name:'Войти через Telegram'})).toHaveCount(0);await expect(page.getByRole('button',{name:'Открыть мини-приложение заново',exact:true})).toBeVisible();expect(await page.evaluate(()=>sessionStorage.getItem('anyminus:telegram-browser-session-v1'))).toBeNull()});
test('Mini App restores verified tab session on reload even when launch data disappears',async({page})=>{
 await mockApi(page,'accepted');let exchanges=0;
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram$/,r=>{if(r.request().method()==='POST')exchanges++;return r.fallback()});
 await page.addInitScript(()=>{if(sessionStorage.getItem('fixture-mini-reload')){Object.defineProperty(window,'Telegram',{value:{WebApp:{initData:'',platform:'ios',ready:()=>{}}},configurable:true})}});
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-mini-session-v1')||'null')?.session?.name)).toBe('Test Telegram');expect(exchanges).toBe(1);
 await page.evaluate(()=>sessionStorage.setItem('fixture-mini-reload','1'));await page.reload();
 await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-mini-session-v1')||'null')?.session?.name)).toBe('Test Telegram');expect(exchanges).toBe(1);
 expect(await page.evaluate(()=>sessionStorage.getItem('anyminus:telegram-browser-session-v1'))).toBeNull();
 expect(await page.evaluate(()=>Object.keys(localStorage).some(k=>localStorage.getItem(k)?.includes('test-telegram-only')))).toBe(false);
 await page.getByRole('button',{name:'Выйти из аккаунта',exact:true}).click();await page.getByRole('dialog',{name:'Выйти из аккаунта'}).getByRole('button',{name:'Выйти',exact:true}).click();expect(await page.evaluate(()=>sessionStorage.getItem('anyminus:telegram-mini-session-v1'))).toBeNull();
});
test('Mini App does not restore a session for a different launch signature',async({page})=>{
 await mockApi(page,'accepted');let exchanges=0;
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram$/,r=>{if(r.request().method()==='POST')exchanges++;return r.fallback()});
 await page.addInitScript(()=>{if(sessionStorage.getItem('fixture-new-launch'))Object.defineProperty(window,'Telegram',{value:{WebApp:{initData:'user='+encodeURIComponent(JSON.stringify({id:43,first_name:'Second Telegram'}))+'&hash=new-launch',ready:()=>{}}},configurable:true})});
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-mini-session-v1')||'null')?.session?.name)).toBe('Test Telegram');
 await page.evaluate(()=>sessionStorage.setItem('fixture-new-launch','1'));await page.reload();await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-mini-session-v1')||'null')?.session?.name)).toBe('Second Telegram');expect(exchanges).toBe(2);
});


test('Mini App native chrome follows app theme',async({page})=>{
 await mockApi(page,'accepted');
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__chromeColors') as string[])).toContain('header:#101019');
 await page.getByRole('button',{name:'Настройки',exact:true}).click();await page.getByRole('button',{name:'Сменить тему'}).click();
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__chromeColors') as string[])).toContain('header:#f8f7fc');
});


test('Telegram menu launch requests fullscreen and clears native top controls; normal browser stays unchanged',async({page})=>{
 await mockApi(page);
 await page.addInitScript(()=>{
  if(!location.search.includes('miniTest=1'))return;
  const app={initData:'test-only',platform:'ios',isFullscreen:false,safeAreaInset:{top:48},contentSafeAreaInset:{top:44},ready:()=>{},expand:()=>Reflect.set(window,'__expanded',true),isVersionAtLeast:()=>true,requestFullscreen:()=>{app.isFullscreen=true;Reflect.set(window,'__fullscreenRequested',true)}};
  Object.defineProperty(window,'Telegram',{value:{WebApp:app},configurable:true});
 });
 await page.goto('/?miniTest=1#/home');
 await expect(page.locator('html')).toHaveAttribute('data-telegram-fullscreen','');
 expect(await page.evaluate(()=>Reflect.get(window,'__expanded'))).toBe(true);
 expect(await page.evaluate(()=>Reflect.get(window,'__fullscreenRequested'))).toBe(true);
 await expect(page.locator('.app>.content')).toHaveCSS('padding-top','110px');
 await page.goto('/#/home');
 await expect(page.locator('html')).not.toHaveAttribute('data-telegram-fullscreen','');
 await expect(page.locator('.app>.content')).toHaveCSS('padding-top','18px');
});


test('guest creation from artist list prompts for profile sign-in without enqueue',async({page})=>{
 const mock=await mockApi(page);const headers={'Access-Control-Allow-Origin':'*'};
 await page.route(/^https:\/\/[^/]+\/demo\/artists\/popular(?:\?|$)/,r=>r.fulfill({json:{artistId:'42',name:'Test',items:[{providerTrackId:'102',title:'Guest queue song',artist:'Test',durationMs:8000,providerLyricsFormat:'LRC'}],nextCursor:null},headers}));
 await page.goto('/#/artist/Test?author_id=42');await page.locator('.track-row').filter({hasText:'Guest queue song'}).getByRole('button',{name:'Создать караоке',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Необходима авторизация'});await expect(dialog).toBeVisible();await expect(dialog.getByText('Для создания караоке войдите через Telegram.')).toBeVisible();await expect(dialog.getByRole('button',{name:'Войти через Telegram'})).toBeVisible();expect(mock.enqueued).toBe(0);expect(mock.requests).not.toContain('/demo/karaoke');
 await dialog.getByRole('button',{name:'Перейти в профиль'}).click();await expect(page).toHaveURL(/#\/profile$/);await expect(dialog).toHaveCount(0);expect(mock.enqueued).toBe(0);
});


test('guest creation dialog requests a fresh native Telegram launch without submitting karaoke',async({page})=>{
 const mock=await mockApi(page,'rejected');const headers={'Access-Control-Allow-Origin':'*'};let attempts=0;
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram$/,r=>{if(r.request().method()==='OPTIONS')return r.fallback();attempts++;return r.fallback()});
 await page.route(/^https:\/\/[^/]+\/demo\/artists\/popular(?:\?|$)/,r=>r.fulfill({json:{artistId:'42',name:'Test',items:[{providerTrackId:'102',title:'Guest queue song',artist:'Test',durationMs:8000,providerLyricsFormat:'LRC'}],nextCursor:null},headers}));
 await page.goto('/#/artist/Test?author_id=42');await expect.poll(()=>attempts).toBeGreaterThan(0);
 await page.locator('.track-row').filter({hasText:'Guest queue song'}).getByRole('button',{name:'Создать караоке',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Необходима авторизация'});await expect(dialog.getByRole('alert')).toBeVisible();const before=attempts;
 await page.evaluate(()=>{const app=Reflect.get(window,'Telegram').WebApp;app.openTelegramLink=(url:string)=>Reflect.set(window,'__creationFreshLink',url)});
 const reopen=dialog.getByRole('button',{name:'Открыть мини-приложение заново',exact:true});
 await reopen.click();expect(await page.evaluate(()=>Reflect.get(window,'__creationFreshLink'))).toBe('https://t.me/anyminusbot?startapp=track_102');
 expect(attempts).toBe(before);
 await page.evaluate(()=>{const app=Reflect.get(window,'Telegram').WebApp;app.initData=app.initData.replace('hash=test-only','hash=fresh-creation-launch')});
 await reopen.click();await expect.poll(()=>attempts).toBeGreaterThan(before);
 await expect(dialog.getByRole('alert')).toBeVisible();expect(mock.enqueued).toBe(0);expect(mock.requests).not.toContain('/demo/karaoke');
});


test('first authenticated profile imports guest once and returning login does not import unrelated local data',async({page})=>{
 const mock=await mockApi(page,'accepted');
 await page.addInitScript(()=>{if(!sessionStorage.getItem('profileSeeded')){localStorage.setItem('anyminus:real-favorites','["101"]');localStorage.setItem('anyminus:real-history','["101","101"]');localStorage.setItem('anyminus:search-history-v1','["Test song"]');localStorage.setItem('anyminus:song-playback-v1:101','{"music":0,"vocals":15,"musicMuted":false,"vocalsMuted":false,"pitch":0,"speed":1}');sessionStorage.setItem('profileSeeded','1')}});
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');expect(mock.profileBootstraps).toBe(1);expect(mock.profileValues['anyminus:real-history']).toBe('["101","101"]');expect(mock.profileValues['anyminus:song-playback-v1:101']).toContain('"music":0');
 await page.evaluate(()=>{localStorage.setItem('anyminus:real-favorites','["103"]');localStorage.setItem('anyminus:search-history-v1','["Unrelated guest"]')});
 await page.reload();await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');expect(mock.profileBootstraps).toBe(1);expect(mock.profileValues['anyminus:real-favorites']).toBe('["101"]');
 await page.getByRole('navigation').getByRole('button',{name:'Любимое'}).click();await expect(page.getByText('Песни · 1')).toBeVisible();
 await page.getByRole('navigation').getByRole('button',{name:'Профиль'}).click();await page.getByRole('button',{name:'Выйти из аккаунта',exact:true}).click();await page.getByRole('dialog',{name:'Выйти из аккаунта'}).getByRole('button',{name:'Выйти',exact:true}).click();expect(await page.evaluate(()=>localStorage.getItem('anyminus:real-favorites'))).toBe('["103"]');
});


test('search typed during Mini App sign-in survives account hydration',async({page})=>{
 await mockApi(page,'accepted');
 let release!:()=>void;const blocked=new Promise<void>(resolve=>{release=resolve});
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram$/,async route=>{if(route.request().method()==='POST')await blocked;await route.fallback()});
 try{
  await page.goto('/#/search');
  await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');
  release();
  await expect(page.getByRole('button',{name:'Test song two',exact:true})).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Поиск песни'})).toHaveValue('Test song');
  await page.getByRole('button',{name:'Профиль',exact:true}).click();
  await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 }finally{release()}
});


test('browser OAuth callback can recover a matching pending transaction in a new Safari tab',async({page})=>{
 await mockApi(page);let exchanged=0;
 await page.addInitScript(()=>{if(location.search.includes('code=newtab')){sessionStorage.removeItem('anyminus:telegram-oidc-pending');localStorage.setItem('anyminus:telegram-oidc-pending:newtab-state',JSON.stringify({state:'newtab-state',verifier:'v'.repeat(43),returnHash:'#/profile',expires:Date.now()+60000}))}});
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram\/exchange$/,async r=>{
  const headers={'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(r.request().method()==='OPTIONS'){await r.fulfill({status:204,headers});return}
  exchanged++;expect(r.request().postDataJSON()).toEqual({code:'newtab',state:'newtab-state',verifier:'v'.repeat(43)});
  await r.fulfill({json:{accessToken:'test-telegram-only',tokenType:'Bearer',expiresIn:1800,name:'Browser Telegram'},headers});
 });
 await page.goto('/?code=newtab&state=newtab-state');
 await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-browser-session-v1')||'null')?.name)).toBe('Browser Telegram');
 expect(exchanged).toBe(1);expect(await page.evaluate(()=>localStorage.getItem('anyminus:telegram-oidc-pending:newtab-state'))).toBeNull();
});
test('browser OAuth exchange exposes safe server error code without leaking credentials',async({page})=>{
 await mockApi(page);await page.addInitScript(()=>{if(location.search.includes('code=fixture'))sessionStorage.setItem('anyminus:telegram-oidc-pending',JSON.stringify({state:'fixture-state',verifier:'v'.repeat(43),returnHash:'#/profile',expires:Date.now()+60000}))});
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram\/exchange$/,async r=>{
 const headers={'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
 if(r.request().method()==='OPTIONS'){await r.fulfill({status:204,headers});return}
 await r.fulfill({status:401,json:{error:{code:'telegram_code_rejected'}},headers});
 });
 await page.goto('/?code=fixture&state=fixture-state');await expect(page.getByText('[telegram_code_rejected]',{exact:false})).toBeVisible();
 await expect(page.getByRole('button',{name:'Войти через Telegram'})).toBeVisible();
});

test('Mini App fetches authenticated avatar when initData has no photo',async({page})=>{await mockApi(page,'accepted');let requests=0;await page.route(/^https:\/\/[^/]+\/v1\/profile\/avatar$/,async r=>{const headers={'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization','Access-Control-Allow-Methods':'GET, OPTIONS'};if(r.request().method()==='OPTIONS'){await r.fulfill({status:204,headers});return}requests++;expect(r.request().headers().authorization).toBe('Bearer test-telegram-only');await r.fulfill({json:{photo:'data:image/jpeg;base64,/9j/4P/Z'},headers})});await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-mini-session-v1')||'null')?.session?.name)).toBe('Test Telegram');await expect.poll(()=>requests).toBeGreaterThan(0);});

test('authenticated profile stays mounted after unrelated API 401',async({page})=>{
 await mockApi(page,'accepted');await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-mini-session-v1')||'null')?.session?.name)).toBe('Test Telegram');
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.fulfill({status:401,headers:{'Access-Control-Allow-Origin':'*'},json:{error:{code:'authentication_required'}}}));
 await page.goto('/#/track/102');await page.waitForTimeout(500);await page.goto('/#/profile');
 await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-mini-session-v1')||'null')?.session?.name)).toBe('Test Telegram');
});

test('old failed karaoke notices resume monitoring and announce verified automatic recovery without creating jobs',async({page})=>{
 const api=await mockApi(page);
 const pair='00000000-0000-4000-8000-000000000001';let state='failed';let checks=0;
 await page.addInitScript(()=>{
  localStorage.setItem('anyminus:karaoke-notifications',JSON.stringify({'102':{track:{providerTrackId:'102',title:'Retried song',artist:'Test artist',durationMs:8000,pairOperationId:null},state:'failed',requestedAt:Date.now()-2*86400000}}));
  class MockSocket extends EventTarget{
   onopen:((e:Event)=>void)|null=null;onmessage:((e:MessageEvent)=>void)|null=null;onclose:((e:Event)=>void)|null=null;onerror:((e:Event)=>void)|null=null;
   constructor(){super();Reflect.set(window,'__retrySocket',this);window.setTimeout(()=>{this.onopen?.(new Event('open'));this.onmessage?.(new MessageEvent('message',{data:JSON.stringify({type:'subscribed',v:1})}))},10)}
   send(message:string){if(message==='ping')this.onmessage?.(new MessageEvent('message',{data:'pong'}))}close(){}
  }
  Object.defineProperty(window,'WebSocket',{configurable:true,value:MockSocket});
 });
 await page.route(/^https:\/\/[^/]+\/demo\/notifications\/ticket$/,r=>r.request().method()==='OPTIONS'?r.fallback():r.fulfill({json:{ticket:'payload.signature',expiresIn:60},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>{
  if(r.request().method()==='OPTIONS'||new URL(r.request().url()).searchParams.get('providerTrackId')!=='102')return r.fallback();
  checks++;return r.fulfill({json:state==='ready'?{state,pairOperationId:pair,lyricsFormat:'LRC'}:{state},headers:{'Access-Control-Allow-Origin':'*'}});
 });
 await page.goto('/#/profile');
 const pendingLink=page.getByRole('button',{name:'Мои заказы',exact:true});await expect(pendingLink).toHaveAttribute('aria-description','1');await pendingLink.click();await expect(page).toHaveURL(/#\/karaoke-notifications$/);await expect(page.getByText('Не удалось подтвердить готовность',{exact:true})).toBeVisible();
 await expect.poll(()=>checks).toBeGreaterThan(0);
 await expect.poll(()=>page.evaluate(()=>!!Reflect.get(window,'__retrySocket'))).toBe(true);
 state='running';
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await expect(page.getByText('Ожидает начала обработки',{exact:true})).toBeVisible({timeout:12000});
 state='ready';
 await page.evaluate(()=>Reflect.get(window,'__retrySocket').onmessage(new MessageEvent('message',{data:JSON.stringify({type:'karaoke.ready',v:1,trackId:'102'})})));
 const notice=page.getByRole('complementary',{name:'Уведомление о готовом караоке'});await expect(notice).toBeVisible();
 await expect(notice.getByText('Retried song',{exact:true})).toBeVisible();
 await expect(page.locator('.ds-notification-list .lyric-notice-row')).toHaveCount(0);await expect(page.getByText('Пока пусто.',{exact:true})).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus:karaoke-notifications')||'{}')['102']?.state)).toBe('ready');
 await notice.getByRole('button',{name:'Закрыть уведомление о караоке'}).click();await expect(notice).toHaveCount(0);await page.getByRole('button',{name:'Назад',exact:true}).click();await expect(page).toHaveURL(/#\/profile$/);await expect(pendingLink).toHaveCount(0);
 expect(api.enqueued).toBe(0);expect(api.media).toBe(0);
});


test('profile separates pending requests and retains completed songs after individual push dismissal',async({page})=>{
 const api=await mockApi(page);
 await page.addInitScript(()=>{
  const track=(id:string,title:string)=>({providerTrackId:id,title,artist:'Test artist',durationMs:8000,pairOperationId:'00000000-0000-4000-8000-000000000001'});
  const now=Date.now();
  localStorage.setItem('anyminus:karaoke-notifications',JSON.stringify({
   '101':{track:track('101','Completed one'),state:'ready',requestedAt:now-3000},
   '102':{track:track('102','Completed two'),state:'ready',requestedAt:now-2000},
   '103':{track:{...track('103','Pending song'),pairOperationId:null},state:'failed',requestedAt:now-1000}
  }));
 });
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.request().method()==='OPTIONS'?r.fallback():r.fulfill({json:{state:'failed'},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.goto('/#/profile');
 const notice=page.getByRole('complementary',{name:'Уведомление о готовом караоке'});
 await expect(notice.getByText('Completed one',{exact:true})).toBeVisible();
 await expect(notice.getByText('Караоке в базе · ещё 1',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Мои заказы',exact:true})).toHaveAttribute('aria-description','1');await page.getByRole('button',{name:'Мои заказы',exact:true}).click();await expect(page).toHaveURL(/#\/karaoke-notifications$/);const rows=page.locator('.ds-notification-list .lyric-notice-row');
 await expect(rows.filter({hasText:'Pending song'})).toHaveCount(1);
 await expect(rows.filter({hasText:'Completed one'})).toHaveCount(0);
 await expect(rows.filter({hasText:'Completed two'})).toHaveCount(0);
 await notice.getByRole('button',{name:'Закрыть уведомление о караоке'}).click();
 await expect(notice.getByText('Completed two',{exact:true})).toBeVisible();
 await notice.getByRole('button',{name:'Закрыть уведомление о караоке'}).click();
 await expect(notice).toHaveCount(0);
 await expect(rows.filter({hasText:'Pending song'})).toHaveCount(1);
 await expect.poll(()=>page.evaluate(()=>{const n=JSON.parse(localStorage.getItem('anyminus:karaoke-notifications')||'{}');return [n['101']?.state,n['101']?.seen,n['102']?.state,n['102']?.seen,n['103']?.state]})).toEqual(['ready',true,'ready',true,'failed']);
 await page.getByRole('button',{name:'Назад',exact:true}).click();await expect(page).toHaveURL(/#\/profile$/);
 await page.getByRole('button',{name:'Новые караоке',exact:true}).click();await expect(page).toHaveURL(/#\/karaoke-ready$/);
 await expect(page.locator('.ds-notification-list .track-title')).toHaveText(['Completed two','Completed one']);
 await expect(notice).toHaveCount(0);
 expect(api.enqueued).toBe(0);expect(api.media).toBe(0);
});


test('new same-origin browser tab restores a device session after another tab completes enrollment',async({page,context})=>{
 const token='fixture.'+Buffer.from(JSON.stringify({aud:'anyminus-telegram-session',sub:'42'})).toString('base64url')+'.signature';
 const renewed='fixture.'+Buffer.from(JSON.stringify({aud:'anyminus-telegram-session',sub:'42',renewed:true})).toString('base64url')+'.renewed';
 await mockApi(page);
 await page.addInitScript(({token})=>sessionStorage.setItem('anyminus:telegram-browser-session-v1',JSON.stringify({token,expires:Date.now()+1200000,name:'Browser Telegram'})),{token});
 let releaseEnrollment!:()=>void;const enrollmentGate=new Promise<void>(resolve=>{releaseEnrollment=resolve});let enrollment=0,renewals=0;
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram\/device$/,async r=>{
  const headers={'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
  enrollment++;expect(r.request().postDataJSON().publicKey).toMatch(/^[A-Za-z0-9_-]{87}$/);await enrollmentGate;await r.fulfill({json:{renewalToken:'fixture-device-credential',expiresIn:2592000},headers});
 });
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-browser-session-v1')||'null')?.name)).toBe('Browser Telegram');await expect.poll(()=>enrollment).toBe(1);
 const other=await context.newPage();await mockApi(other);
 await other.route(/^https:\/\/[^/]+\/v1\/auth\/telegram\/renew$/,async r=>{
  const headers={'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
  renewals++;const proof=r.request().postDataJSON();expect(proof.renewalToken).toBe('fixture-device-credential');expect(proof.proof).toMatch(/^[A-Za-z0-9_-]{86}$/);await r.fulfill({json:{accessToken:renewed,expiresIn:1800,tokenType:'Bearer'},headers});
 });
 try{
  await other.goto('/#/track/102');await expect.poll(()=>other.evaluate(()=>sessionStorage.getItem('anyminus:telegram-browser-session-v1'))).toBeNull();
  releaseEnrollment();
  await expect.poll(()=>other.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-browser-session-v1')||'null')?.name),{timeout:15000}).toBe('Browser Telegram');
  await expect(other).toHaveURL(/#\/track\/102$/);expect(renewals).toBe(1);
  expect(await other.evaluate(()=>JSON.stringify(localStorage))).not.toContain('fixture-device-credential');expect(await other.evaluate(()=>JSON.stringify(localStorage))).not.toContain('fixture.');
  // The full-screen track player hides bottom navigation. Open the public profile route in the same tab, without reloading or bypassing auth.
  await other.evaluate(()=>{location.hash='#/profile'});await expect(other).toHaveURL(/#\/profile$/);await expect(other.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');await expect.poll(()=>other.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-browser-session-v1')||'null')?.name)).toBe('Browser Telegram');expect(renewals).toBe(1);
 }finally{releaseEnrollment();await other.close()}
});


test('account profile name saves to server and logout confirmation can be cancelled',async({page})=>{
 const api=await mockApi(page,'accepted');await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.getByRole('button',{name:'Редактировать профиль'}).click();await page.getByRole('textbox',{name:'Имя',exact:true}).fill('My stage name');await page.getByRole('button',{name:'Сохранить',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Редактировать профиль'})).toHaveCount(0);await expect(page.locator('.profile-card h2')).toHaveText('My stage name');await expect(page.locator('.profile-card .ds-profile-username')).toHaveCount(0);await expect.poll(()=>api.profileValues['anyminus:name']).toBe(JSON.stringify('My stage name'));
 await page.reload();await expect(page.getByText('Профиль сохранён в облаке',{exact:true})).toHaveClass('ds-visually-hidden');await expect(page.locator('.profile-card h2')).toHaveText('My stage name');await expect(page.locator('.profile-card .ds-profile-username')).toHaveCount(0);await page.getByRole('button',{name:'Редактировать профиль',exact:true}).click();await expect(page.getByRole('textbox',{name:'Имя',exact:true})).toHaveValue('My stage name');await page.getByRole('dialog',{name:'Редактировать профиль'}).getByRole('button',{name:'Отмена',exact:true}).click();await page.getByRole('button',{name:'Выйти из аккаунта',exact:true}).click();await page.getByRole('dialog',{name:'Выйти из аккаунта'}).getByRole('button',{name:'Отмена',exact:true}).click();await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
});


test('cached favorites upgrade pending alignment only after verified LRC for the same pair',async({page})=>{
 await mockApi(page);const pair='00000000-0000-4000-8000-000000000001';
 await page.addInitScript(pair=>{localStorage.setItem('anyminus:real-track-cache',JSON.stringify({'999':{providerTrackId:'999',title:'Archived karaoke',artist:'Test',durationMs:8000,pairOperationId:pair,lyricsFormat:'TEXT'}}));localStorage.setItem('anyminus:real-favorites',JSON.stringify(['999']))},pair);
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.fulfill({json:{state:'ready',pairOperationId:pair,lyricsFormat:'LRC',durationSeconds:8},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.goto('/#/favorites');
 const row=page.locator('.track-row').filter({hasText:'Archived karaoke'});
 await expectCompactReadyRow(row,'Archived karaoke');
 await expect(row.getByText('Синхронизация текста',{exact:true})).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus:real-track-cache')!)['999'].lyricsFormat)).toBe('LRC');
});

test('search trusts exact nested LRC over source TEXT without another status request',async({page})=>{
 const api=await mockApi(page);const pair='00000000-0000-4000-8000-000000000001';let statusReads=0,playbackReads=0;
 const cors=(o:string|undefined)=>({'Access-Control-Allow-Origin':o||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'});
 const s={providerTrackId:'101',title:'Ready source TEXT',artist:'Test artist',providerLyricsFormat:'TEXT',lyricsFormat:'TEXT',durationMs:8000};
 await page.route(/\/demo\/search(?:\?|$)/,r=>r.fulfill({json:{items:[{...s,karaokeStatus:{state:'ready',pairOperationId:pair,lyricsFormat:'LRC',karaokeAvailable:true,qualityEditorRevisionId:'00000000-0000-4000-8000-000000000022'}},{...s,providerTrackId:'102',title:'Waiting for alignment',karaokeStatus:{state:'ready',pairOperationId:pair,lyricsFormat:'TEXT',karaokeAvailable:false,karaokeUnavailableReason:'lyrics_generation_pending'}}],nextCursor:null},headers:cors(r.request().headers().origin)}));
 await page.route(/\/demo\/karaoke\/status(?:\?|$)/,r=>{if(r.request().method()==='GET')statusReads++;return r.fallback()});
 await page.route(/\/demo\/catalog\/playback(?:\?|$)/,r=>{if(r.request().method()==='POST')playbackReads++;return r.fallback()});
 await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Ready source');
 const rows=page.locator('.track-row'),ok=rows.filter({hasText:'Ready source TEXT'}),wait=rows.filter({hasText:'Waiting for alignment'});
 await expect(ok.getByText('Синхронизация текста',{exact:true})).toHaveCount(0);await expect(wait.getByText('Синхронизация текста',{exact:true})).toBeVisible();await expect(wait.getByRole('button',{name:'Создать караоке',exact:true})).toBeEnabled();
 await ok.getByRole('button',{name:'Ready source TEXT',exact:true}).click();
 await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});
 expect(statusReads).toBe(0);expect(playbackReads).toBe(1);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});

for(const mode of ['published revision','ordinary','denied revision','blocked without revision'] as const)test(`same-pair LRC status: ${mode}`,async({page})=>{
 const api=await mockApi(page);const pair='00000000-0000-4000-8000-000000000001';let playbackReads=0,statusReads=0;
 const denied=mode==='denied revision'||mode==='blocked without revision';const qid='00000000-0000-4000-8000-000000000022';
 const quality=mode==='published revision'?{karaokeAvailable:true,qualityEditorRevisionId:qid}:mode==='denied revision'?{karaokeAvailable:false,karaokeUnavailableReason:'lyrics_quality_review',qualityEditorRevisionId:qid}:mode==='blocked without revision'?{karaokeUnavailableReason:'lyrics_quality_blocked'}:{};
 await page.route(/\/demo\/catalog(?:\?|$)/,r=>r.fulfill({json:{items:[{providerTrackId:'101',title:'Ready after stale TEXT',artist:'Test artist',durationSeconds:8,pairOperationId:pair,lyricsFormat:'TEXT'}],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.route(/\/demo\/karaoke\/status(?:\?|$)/,r=>{if(r.request().method()==='OPTIONS')return r.fallback();statusReads++;return r.fulfill({json:{state:'ready',pairOperationId:pair,lyricsFormat:'LRC',...quality},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.route(/\/demo\/catalog\/playback(?:\?|$)/,r=>{if(r.request().method()==='POST')playbackReads++;return r.fallback()});
 await page.goto('/');await page.getByRole('button',{name:'Ready after stale TEXT',exact:true}).click();
 if(denied){await expect.poll(()=>statusReads).toBe(1);await expect(page.getByText('Текст на проверке',{exact:false})).toBeVisible();expect(playbackReads).toBe(0);expect(api.media).toBe(0);return;}
 await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});
 expect(playbackReads).toBe(1);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});

test('known plain track waits for actual aligned LRC before downloading stems',async({page})=>{
 test.setTimeout(65000);
 const api=await mockApi(page,'accepted');const pair='00000000-0000-4000-8000-000000000001';let format:'TEXT'|'LRC'='TEXT',valid=false,reads=0;
 const headers=(origin:string|undefined)=>({'Access-Control-Allow-Origin':origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'GET, POST, OPTIONS'});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>r.fulfill({json:{items:[{providerTrackId:'101',title:'Plain waiting',artist:'Artist',durationSeconds:8,pairOperationId:pair,lyricsFormat:'TEXT'}],nextCursor:null},headers:headers(r.request().headers().origin)}));
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.fulfill(r.request().method()==='OPTIONS'?{status:204,headers:headers(r.request().headers().origin)}:{json:{state:'ready',pairOperationId:pair,lyricsFormat:format,lyricsPreparationState:'pending'},headers:headers(r.request().headers().origin)}));
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>{if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:headers(r.request().headers().origin)});reads++;return r.fulfill({json:valid?{state:'available',format:'LRC',timing:'line',timingOrigin:'aligned',source:'yandex',reviewRequired:true,modelRevision:'a'.repeat(40),sourceBaseHash:'b'.repeat(64),text:'Aligned test line',lines:[{text:'Aligned test line',startMs:100,endMs:null,startOrigin:'aligned'}]}:{state:'available',format:'TEXT',timing:'none',source:'yandex',text:'Aligned test line',lines:[]},headers:headers(r.request().headers().origin)})});
 await page.goto('/');await page.getByRole('button',{name:'Plain waiting',exact:true}).click();
 await expect.poll(()=>reads).toBeGreaterThan(0);await expect(page.getByRole('region',{name:'Плеер караоке'})).toHaveCount(0);expect(api.media).toBe(0);
 format='LRC';const first=reads;await expect(page.getByRole('button',{name:'Проверить готовность текста',exact:true})).toHaveCount(0);await expect.poll(()=>reads,{timeout:22000}).toBeGreaterThan(first);await expect(page.getByRole('region',{name:'Плеер караоке'})).toHaveCount(0);expect(api.media).toBe(0);
 valid=true;await expect(page.getByRole('button',{name:'Aligned test line',exact:true})).toBeVisible({timeout:25000});expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});

test('new separation with pending source lyrics waits until validated timed result',async({page})=>{
 test.setTimeout(65000);
 const api=await mockApi(page,'accepted');const pair='00000000-0000-4000-8000-000000000001';let format:null|'TEXT'|'LRC'=null,reads=0;
 const headers=(origin:string|undefined)=>({'Access-Control-Allow-Origin':origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Expose-Headers':'X-AnyMinus-Lyrics-Provenance'});
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.fulfill(r.request().method()==='OPTIONS'?{status:204,headers:headers(r.request().headers().origin)}:{json:api.enqueued?{state:'ready',pairOperationId:pair,lyricsFormat:format}:{state:'none'},headers:headers(r.request().headers().origin)}));
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>{const h=headers(r.request().headers().origin);if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:h});reads++;if(format===null)return r.fulfill({status:503,json:{state:'transient_error'},headers:{...h,'X-AnyMinus-Lyrics-Provenance':'pending'}});return r.fulfill({json:format==='TEXT'?{state:'available',format:'TEXT',timing:'none',text:'New timed line',lines:[]}:{state:'available',format:'LRC',timing:'line',timingOrigin:'aligned',source:'yandex',reviewRequired:true,modelRevision:'a'.repeat(40),sourceBaseHash:'b'.repeat(64),text:'New timed line',lines:[{text:'New timed line',startMs:100,endMs:null,startOrigin:'aligned'}]},headers:h})});
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');await page.getByRole('button',{name:'Test song two',exact:true}).click();await page.getByRole('button',{name:'Создать караоке'}).click();
 await expect.poll(()=>reads).toBeGreaterThan(0);await expect(page.getByText('Проверяем готовность текста…',{exact:true})).toBeVisible();await expect(page.getByText('Текст отсутствует в базе',{exact:true})).toHaveCount(0);await expect(page.getByRole('region',{name:'Плеер караоке'})).toHaveCount(0);expect(api.media).toBe(0);
 format='TEXT';const first=reads;await expect(page.getByRole('button',{name:'Проверить готовность текста',exact:true})).toHaveCount(0);await expect.poll(()=>reads,{timeout:22000}).toBeGreaterThan(first);await expect(page.getByRole('region',{name:'Плеер караоке'})).toHaveCount(0);expect(api.media).toBe(0);
 format='LRC';await expect(page.getByRole('button',{name:'New timed line',exact:true})).toBeVisible({timeout:25000});expect(api.media).toBe(2);expect(api.enqueued).toBe(1);
});


for(const state of ['found','not_found','unavailable','disabled','found_blocked','stored'] as const)test('AI beta preflight '+state+' controls explicit creation',async({page})=>{
 const api=await mockApi(page,'accepted');
 const headers={'Access-Control-Allow-Origin':'*'};
 let checked=0;
 const track={providerTrackId:'106',title:'AI beta synthetic',artist:'Test artist',durationMs:8000,providerLyricsFormat:'NONE'};
 await page.route(/^https:\/\/[^/]+\/demo\/search(?:\?|$)/,r=>r.request().method()==='OPTIONS'?r.fallback():r.fulfill({json:{items:[track],nextCursor:null},headers}));
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.request().method()==='OPTIONS'?r.fallback():r.fulfill({json:{state:api.enqueued?'queued':'none'},headers}));
 await page.route(/\/demo\/track-metadata\/106\?lyricsPreflight=1$/,r=>{
  if(r.request().method()==='OPTIONS')return r.fallback();
  checked++;
  const discovery=state==='found_blocked'?'found':state==='stored'?'stored':undefined;
  const admission=discovery?'disabled':state;
  return r.fulfill({json:{...track,externalLyricsPreflight:admission,externalLyricsDiscovery:discovery,externalLyricsEligible:state==='found'},headers})
 });
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('AI beta');
 await page.getByRole('button',{name:'AI beta synthetic',exact:true}).click();
 const expected={
  found:'Создание караоке доступно.',
  not_found:'Создание караоке для этой песни пока недоступно.',
  unavailable:'Сервис текстов временно недоступен',
  disabled:'Создание караоке для этой песни пока недоступно.',
  found_blocked:'Создание караоке для этой песни пока недоступно.',
  stored:'Создание караоке для этой песни пока недоступно.',
 }[state];
 await expect(page.getByText(expected,{exact:true})).toBeVisible();
 expect(api.enqueued).toBe(0);expect(api.media).toBe(0);expect(checked).toBe(1);
 const create=page.getByRole('button',{name:'Создать караоке',exact:true});
 if(state==='found'){await expect(create).toBeEnabled();await create.click();await expect(page.getByText('Ожидает начала обработки',{exact:true})).toBeVisible();expect(api.enqueued).toBe(1);expect(api.media).toBe(0)}
 else{await expect(create).toBeDisabled();await expect(page.getByRole('button',{name:'Повторить проверку',exact:true})).toHaveCount(0);if(state==='unavailable')await expect.poll(()=>checked,{timeout:15000}).toBeGreaterThanOrEqual(2);expect(api.enqueued).toBe(0)}
});

test('home reuses loaded pages on tab return and preserves the server shuffle cursor',async({page})=>{
 await mockApi(page);
 const calls:{seed:string|null;cursor:string|null}[]=[];
 const pair='00000000-0000-4000-8000-000000000001';
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>{
  const u=new URL(r.request().url()),seed=u.searchParams.get('seed'),cursor=u.searchParams.get('cursor');
  calls.push({seed,cursor});
  const id=cursor?'901':'101';
  return r.fulfill({json:{items:[{providerTrackId:id,title:'Cached home '+id,artist:'Artist',durationSeconds:8,pairOperationId:pair}],nextCursor:cursor?null:'101'},headers:{'Access-Control-Allow-Origin':'*'}});
 });
 await page.goto('/#/home');
 await expect(page.getByRole('button',{name:'Cached home 101',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Cached home 901',exact:true})).toBeVisible();
 expect(calls).toHaveLength(2);
 await page.getByRole('navigation').getByRole('button',{name:'Профиль',exact:true}).click();
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();
 await expect(page.getByRole('button',{name:'Cached home 101',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Cached home 901',exact:true})).toBeVisible();
 expect(calls).toHaveLength(2);
 expect(calls[1]).toEqual({seed:calls[0].seed,cursor:'101'});
 await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();
 await expect(page.getByRole('button',{name:'Cached home 901',exact:true})).toBeVisible();
 expect(calls).toHaveLength(2);
 await page.reload();
 await expect(page.getByRole('button',{name:'Cached home 101',exact:true})).toBeVisible();
 expect(calls).toHaveLength(3);expect(calls[2].seed).not.toBe(calls[0].seed);
});
test('karaoke player chunk is not requested on home before a song is opened',async({page})=>{
 await mockApi(page);
 const playerChunks:string[]=[];
 page.on('request',r=>{if(/\/assets\/LiveCatalog-[^/]+\.js(?:\?|$)/.test(r.url()))playerChunks.push(r.url())});
 await page.goto('/#/home');
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 expect(playerChunks).toHaveLength(0);
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible({timeout:15000});
 expect(playerChunks.length).toBeGreaterThan(0);
});

test('home paints first 20, silently prefetches 40, then scrolls and retries without repeats',async({page})=>{
 await mockApi(page);
 await page.setViewportSize({width:390,height:844});
 const calls:{seed:string|null;cursor:string|null;limit:string|null}[]=[];
 const pair='00000000-0000-4000-8000-000000000001';
 let release20!:()=>void,release40!:()=>void;
 const gate20=new Promise<void>(resolve=>{release20=resolve}),gate40=new Promise<void>(resolve=>{release40=resolve});
 let fail=true;
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,async r=>{
  const u=new URL(r.request().url()),seed=u.searchParams.get('seed'),cursor=u.searchParams.get('cursor');
  calls.push({seed,cursor,limit:u.searchParams.get('limit')});
  const headers={'Access-Control-Allow-Origin':'*'};
  if(cursor==='20')await gate20;if(cursor==='40')await gate40;
  if(cursor==='60'&&fail){fail=false;return r.fulfill({status:503,json:{},headers})}
  const offset=Number(cursor??0);
  const ids=cursor==='80'?['80','81','82']:Array.from({length:20},(_,i)=>String(offset+i+1));
  return r.fulfill({headers,json:{items:ids.map(id=>({providerTrackId:id,title:'Paged song '+id,artist:'Artist',durationSeconds:8,pairOperationId:pair})),nextCursor:cursor==='80'?null:String(offset+20)}});
 });
 await page.goto('/#/home');
 await expect(page.locator('.track-row')).toHaveCount(20);
 await expect.poll(()=>calls.length).toBe(2);
 expect(calls[0].seed).toBeTruthy();expect(calls[0].cursor).toBeNull();
 await expect(page.getByRole('button',{name:'Загрузить ещё',exact:true})).toHaveCount(0);
 await expect(page.locator('[data-home-catalog-end]')).toHaveCount(1);
 await expect(page.getByText('Загрузка…',{exact:true})).toHaveCount(0);
 release20();
 await expect(page.locator('.track-row')).toHaveCount(40);
 await expect.poll(()=>calls.length).toBe(3);
 await expect(page.getByText('Загрузка…',{exact:true})).toHaveCount(0);
 release40();
 await expect(page.locator('.track-row')).toHaveCount(60);
 expect(calls.map(c=>c.cursor)).toEqual([null,'20','40']);
 // More than the scheduling delay: no fourth request without scrolling.
 await page.waitForTimeout(500);
 expect(calls).toHaveLength(3);
 await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
 await expect(page.getByRole('button',{name:'Повторить запрос',exact:true})).toBeVisible();
 await expect(page.locator('.track-row')).toHaveCount(60);
 await page.getByRole('button',{name:'Повторить запрос',exact:true}).click();
 await expect(page.locator('.track-row')).toHaveCount(80);
 await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
 await expect(page.locator('.track-row')).toHaveCount(82);
 await expect(page.locator('[data-home-catalog-end]')).toHaveCount(0);
 expect(calls.map(c=>c.cursor)).toEqual([null,'20','40','60','60','80']);
 expect(calls.every(c=>c.seed===calls[0].seed&&c.limit==='20')).toBe(true);
 await expect(page.getByRole('button',{name:'Paged song 80',exact:true})).toHaveCount(1);
 await expect(page.getByRole('button',{name:'Загрузить ещё',exact:true})).toHaveCount(0);
});
test('failed silent home prefetch preserves first page and resumes at list end',async({page})=>{
 await mockApi(page);
 let calls=0;
 const pair='00000000-0000-4000-8000-000000000001';
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>{
  const cursor=new URL(r.request().url()).searchParams.get('cursor');
  calls++;
  if(calls===2)return r.fulfill({status:503,json:{},headers:{'Access-Control-Allow-Origin':'*'}});
  const ids=cursor?['21']:Array.from({length:20},(_,i)=>String(i+1));
  return r.fulfill({json:{items:ids.map(id=>({providerTrackId:id,title:'Silent '+id,artist:'Artist',durationSeconds:8,pairOperationId:pair})),nextCursor:cursor?null:'20'},headers:{'Access-Control-Allow-Origin':'*'}});
 });
 await page.goto('/#/home');await expect(page.locator('.track-row')).toHaveCount(20);
 await expect.poll(()=>calls).toBe(2);
 await page.waitForTimeout(500);
 expect(calls).toBe(2);
 await expect(page.getByRole('button',{name:'Повторить запрос',exact:true})).toHaveCount(0);
 await expect(page.locator('.track-row')).toHaveCount(20);
 await expect(page.getByRole('button',{name:'Загрузить ещё',exact:true})).toHaveCount(0);
 await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
 await expect(page.locator('.track-row')).toHaveCount(21);
 await expect(page.locator('[data-home-catalog-end]')).toHaveCount(0);
 expect(calls).toBe(3);
});


test('home starts the first 20-song request before the app bundle and consumes it once',async({page})=>{
 await mockApi(page);const calls:string[]=[];let release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve});
 await page.route('**/assets/index-*.js',async route=>{await gate;await route.continue()});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,route=>{
  const url=new URL(route.request().url());calls.push(url.search);
  expect(url.searchParams.get('limit')).toBe('20');expect(url.searchParams.get('seed')).toBeTruthy();expect(url.searchParams.has('cursor')).toBe(false);
  return route.fulfill({json:{items:[{providerTrackId:'101',title:'Early catalog song',artist:'Artist',durationSeconds:8,pairOperationId:'00000000-0000-4000-8000-000000000001'}],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}});
 });
 try{await page.goto('/',{waitUntil:'commit'});await expect.poll(()=>calls.length).toBe(1);await expect(page.locator('#root')).toBeEmpty()}finally{release()}
 await expect(page.getByRole('button',{name:'Early catalog song',exact:true})).toBeVisible();
 expect(calls).toHaveLength(1);
});

test('global generation pause updates list and detail without reloading and does not interrupt ready playback',async({page})=>{
 const api=await mockApi(page,'accepted');
 await page.route(/^https:\/\/[^/]+\/demo\/search(?:\?|$)/,r=>r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{items:[{providerTrackId:'102',title:'Test song two',artist:'Test artist',durationMs:8000,providerLyricsFormat:'LRC',karaokeStatus:{state:'none'}},{providerTrackId:'101',title:'Test song one',artist:'Test artist',durationMs:8000,lyricsFormat:'LRC',karaokeStatus:{state:'ready',pairOperationId:'00000000-0000-4000-8000-000000000001'}}],nextCursor:null}}));
 await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');
 const row=page.locator('.track-row').filter({has:page.getByRole('button',{name:'Test song two',exact:true})});
 await expect(row.getByRole('button',{name:'Создать караоке'})).toBeEnabled();
 api.setGenerationEnabled(false);await expect(row.getByRole('button',{name:'Создание приостановлено'})).toBeDisabled();
 await row.getByRole('button',{name:'Test song two',exact:true}).click();
 await expect(page.getByRole('button',{name:'Создание приостановлено'})).toBeDisabled();
 expect(api.enqueued).toBe(0);
 api.setGenerationEnabled(true);await expect(page.getByRole('button',{name:'Создать караоке'})).toBeEnabled();
 api.setGenerationEnabled(false);await expect(page.getByRole('button',{name:'Создание приостановлено'})).toBeDisabled();
 await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();expect(api.enqueued).toBe(0);
});


test('generation 502 disables creation across the app without hiding ready playback',async({page})=>{
 const api=await mockApi(page,'accepted');let attempts=0;
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke$/,async route=>{
  const req=route.request();const headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  attempts++;await route.fulfill({status:502,headers,json:{error:'karaoke_enqueue_failed'}});
 });
 await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song two');
 await page.getByRole('button',{name:'Test song two',exact:true}).click();
 await page.getByRole('button',{name:'Создать караоке',exact:true}).click();
 await expect(page.getByRole('button',{name:'Временно недоступно',exact:true})).toBeDisabled();
 await expect(page.getByText('Создание караоке временно недоступно. Попробуйте позже.',{exact:true})).toBeVisible();
 await expect(page.getByText('API HTTP 502',{exact:false})).toHaveCount(0);
 api.setGenerationEnabled(true);
 await expect(page.getByRole('button',{name:'Временно недоступно',exact:true})).toBeDisabled();
 await page.reload();
 await expect(page.getByRole('button',{name:'Временно недоступно',exact:true})).toBeDisabled();
 expect(attempts).toBe(1);
 await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Other artist');
 await page.getByRole('button',{name:'Test song three',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
});

test('queued karaoke has no processing spinner until server confirms execution',async({page})=>{
 const api=await mockApi(page,'accepted');let started=false;
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>{
  if(r.request().method()==='OPTIONS'||new URL(r.request().url()).searchParams.get('providerTrackId')!=='102')return r.fallback();
  return r.fulfill({json:api.enqueued?{state:'running',stage:'separating',processingStarted:started}:{state:'none'},headers:{'Access-Control-Allow-Origin':'*'}});
 });
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');
 await page.getByRole('button',{name:'Test song two',exact:true}).click();
 await page.getByRole('button',{name:'Создать караоке'}).click();
 await expect(page.getByText('Ожидает начала обработки',{exact:true})).toBeVisible();
 await expect(page.getByText('Караоке готовится…',{exact:true})).toHaveCount(0);
 started=true;
 await expect(page.getByText('Караоке готовится…',{exact:true})).toBeVisible({timeout:25000});
 expect(api.enqueued).toBe(1);
});

test('iOS 15 missing AbortSignal methods still permits detail creation and playback',async({page})=>{await page.addInitScript(()=>{for(const method of ['timeout','any'])Object.defineProperty(AbortSignal,method,{configurable:true,writable:true,value:undefined})});const api=await mockApi(page,'accepted');await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();const input=page.getByRole('textbox',{name:'Поиск песни'});await input.fill('a');await expect(page.getByText('Введите минимум 2 символа')).toBeVisible();expect(api.requests).toEqual([]);await input.fill('Test song');await page.getByRole('button',{name:'Test song two',exact:true}).click();expect(api.enqueued).toBe(0);await expect(page.getByText('Караоке ещё не создано')).toBeVisible();await expect(page.getByRole('button',{name:'Проверить статус'})).toHaveCount(0);await page.getByRole('button',{name:'Создать караоке'}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible({timeout:10000});await expect(page.getByRole('button',{name:'Открыть караоке'})).toHaveCount(0);expect(api.enqueued).toBe(1);expect(api.media).toBe(2)});
test('iOS 15 missing AbortSignal methods still permits one row enqueue',async({page})=>{await page.addInitScript(()=>{for(const method of ['timeout','any'])Object.defineProperty(AbortSignal,method,{configurable:true,writable:true,value:undefined})});
 const mock=await mockApi(page,'accepted');const headers={'Access-Control-Allow-Origin':'*'};let completed=false;
 await page.route(/^https:\/\/[^/]+\/demo\/artists\/popular(?:\?|$)/,r=>r.fulfill({json:{artistId:'42',name:'Test',items:[{providerTrackId:'102',title:'Queue song',artist:'Test',durationMs:8000,providerLyricsFormat:'LRC'},{providerTrackId:'106',title:'Missing song',artist:'Test',durationMs:8000,providerLyricsFormat:'NONE'}],nextCursor:null},headers}));
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.fulfill({json:completed?{state:'ready',pairOperationId:'00000000-0000-4000-8000-000000000001',lyricsFormat:'LRC'}:{state:mock.enqueued?'queued':'none'},headers}));
 // Wait for the authenticated profile gate before entering the artist route.
 // Derive the mocked status from the accepted POST counter, not a second flag
 // assigned after the response has already been delivered to the browser.
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');
 await page.evaluate(()=>{location.hash='#/artist/Test?author_id=42'});const row=page.locator('.track-row').filter({hasText:'Queue song'});
 await expect(page.locator('.track-row').filter({hasText:'Missing song'}).getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);
 await row.getByRole('button',{name:'Создать караоке',exact:true}).click();await expect(row.getByText('Добавлено в очередь',{exact:true})).toBeVisible();await expect(row.getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);expect(mock.enqueued).toBe(1);expect(mock.media).toBe(0);await expect(page).toHaveURL(/#\/artist\/Test/);
 await expect.poll(()=>{try{return JSON.parse(mock.profileValues['anyminus:karaoke-notifications']||'{}')['102']?.state}catch{return null}}).toBe('waiting');
 await page.reload();await expect(row.getByText('Добавлено в очередь',{exact:true})).toBeVisible();expect(mock.enqueued).toBe(1);
 completed=true;await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expectCompactReadyRow(row,'Queue song',20000);await expect.poll(()=>page.evaluate(()=>{const t=JSON.parse(localStorage.getItem('anyminus:real-track-cache')||'{}')['102'];return [t?.pairOperationId,t?.lyricsFormat]})).toEqual(['00000000-0000-4000-8000-000000000001','LRC']);await expect(row.getByText('Текст с таймкодами',{exact:true})).toHaveCount(0);await expect(row.locator('.track-database-status')).toHaveCount(0);await expect(row.getByText('Добавлено в очередь',{exact:true})).toHaveCount(0);expect(mock.enqueued).toBe(1);await expect(page).toHaveURL(/#\/artist\/Test/);
});


test('temporary queue status failure does not interrupt an accepted order',async({page})=>{
 const api=await mockApi(page,'accepted');
 let interrupted=0,after=0;
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,async r=>{
  if(r.request().method()==='OPTIONS'||new URL(r.request().url()).searchParams.get('providerTrackId')!=='102')return r.fallback();
  const headers={'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization, content-type'};
  if(!api.enqueued)return r.fulfill({json:{state:'none'},headers});
  if(!interrupted){interrupted++;return r.fulfill({status:503,json:{error:'karaoke_status_unavailable'},headers})}
  after++;return r.fulfill({json:{state:'running',processingStarted:true},headers});
 });
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song two');
 await page.getByRole('button',{name:'Test song two',exact:true}).click();
 await page.getByRole('button',{name:'Создать караоке',exact:true}).click();
 await expect.poll(()=>interrupted,{timeout:15000}).toBe(1);
 await expect(page.getByRole('button',{name:'Повторить загрузку',exact:true})).toHaveCount(0);
 await expect.poll(()=>after,{timeout:25000}).toBeGreaterThan(0);
 await expect(page.getByText('Караоке готовится…',{exact:true})).toBeVisible({timeout:15000});
 expect(api.enqueued).toBe(1);
});
