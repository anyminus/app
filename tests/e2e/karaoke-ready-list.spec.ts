import {test,expect} from '@playwright/test';
import {mockApi,songs,createMockProfileState,mockFullAdminAccess} from './fixture';
test('ready notification header opens the complete list and dismisses grouped popups without removing songs',async({page})=>{
 await mockApi(page);
 await page.addInitScript(items=>{
  const key='anyminus:karaoke-notifications';
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(Object.fromEntries(items.map((s,i)=>[s.providerTrackId,{track:{...s,durationMs:8000},state:'ready',requestedAt:i+1}]))));
 },songs.slice(0,2));
 await page.goto('/');
 const push=page.locator('.karaoke-ready-notification');
 await expect(push).toBeVisible();
 await expect(push.getByRole('button',{name:'Все новые караоке'})).toContainText('ещё 1');
 const handle=push.getByRole('button',{name:'Закрыть уведомление о караоке'});await expect(handle).toHaveClass('ds-dismiss-handle');
 const b=(await handle.boundingBox())!,x=Math.round(b.x+b.width/2),y=Math.round(b.y+b.height/2);
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 for(let d=10;d<=90;d+=10)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-d}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
 await expect(push.getByRole('button',{name:'Все новые караоке'})).not.toContainText('ещё');
 await push.getByRole('button',{name:'Все новые караоке'}).click();
 await expect(page).toHaveURL(/#\/karaoke-ready$/);
 await expect(page.getByRole('heading',{name:'Новые караоке'})).toBeVisible();
 await expect(page.locator('.ds-notification-list .track-title')).toHaveCount(2);
 await expect(push).toHaveCount(0);
 await page.reload();
 await expect(page.locator('.ds-notification-list .track-title')).toHaveCount(2);
 await expect(push).toHaveCount(0);
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page).toHaveURL(/#\/track\/101$/);
});

test('authenticated ready list remains free of popups when cloud sync completes more orders',async({page})=>{
 const profile=createMockProfileState(),key='anyminus:karaoke-notifications';
 const entry=(i:number,state:'ready'|'waiting'='ready')=>({track:{...songs[i],durationMs:8000},state,requestedAt:i+100});
 profile.exists=true;profile.revision=1;profile.values[key]=JSON.stringify({'101':entry(0),'102':entry(1)});
 await mockApi(page,'accepted',false,undefined,undefined,profile);
 await page.goto('/#/profile');
 const popup=page.locator('.karaoke-ready-notification');
 await expect(popup).toBeVisible();
 await popup.getByRole('button',{name:'Все новые караоке'}).click();
 await expect(page).toHaveURL(/#\/karaoke-ready$/);await expect(popup).toHaveCount(0);
 await expect.poll(()=>Object.values(JSON.parse(profile.values[key]) as Record<string,{seen?:boolean}>).every(n=>n.seen===true)).toBe(true);
 // Simulate an independent server-side completion after entering the list.
 profile.values[key]=JSON.stringify({...JSON.parse(profile.values[key]),'103':entry(2)});
 profile.revision++;
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await expect(page.locator('.ds-notification-list .track-title')).toHaveCount(3);
 await expect(popup).toHaveCount(0);
 await expect.poll(()=>JSON.parse(profile.values[key])['103']?.seen).toBe(true);
 // The marker is persisted across account reload, not merely held in the UI.
 await page.reload();
 await expect(page.locator('.ds-notification-list .track-title')).toHaveCount(3);
 await expect(popup).toHaveCount(0);
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();
 await expect(popup).toHaveCount(0);
});
test('direct navigation to ready inbox reads the group without an overlay',async({page})=>{
 await mockApi(page);
 await page.addInitScript(items=>{const key='anyminus:karaoke-notifications';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(Object.fromEntries(items.map((s,i)=>[s.providerTrackId,{track:{...s,durationMs:8000},state:'ready',requestedAt:i+1}]))))},songs.slice(0,2));
 await page.goto('/#/karaoke-ready');
 await expect(page.locator('.ds-notification-list .track-title')).toHaveCount(2);
 await expect(page.locator('.karaoke-ready-notification')).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('anyminus:karaoke-notifications')??'{}') as Record<string,{seen?:boolean}>).every(n=>n.seen===true))).toBe(true);
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();
 await expect(page.locator('.karaoke-ready-notification')).toHaveCount(0);
});

test('ready inbox uses numbered catalog rows, covers and actual completion time',async({page})=>{
 await mockApi(page);
 const first=Date.parse('2026-12-04T20:01:00Z'),second=first+120000;
 await page.addInitScript(({items,first,second})=>{const key='anyminus:karaoke-notifications';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(Object.fromEntries(items.map((s,i)=>[s.providerTrackId,{track:{...s,durationMs:8000},state:'ready',requestedAt:100+i,...(i===0?{readyAt:second}:i===1?{readyAt:first}:{})}]))))},{items:songs,first,second});
 await page.goto('/#/karaoke-ready');
 const rows=page.locator('.ready-song-list .ds-track-row');
 await expect(rows).toHaveCount(3);
 await expect(rows.locator('.track-title')).toHaveText(['Test song one','Test song two','Test song three']);
 await expect(rows.locator('.ready-list-number')).toHaveText(['3','2','1']);
 await expect(rows.nth(0).locator('time')).toHaveAttribute('datetime',new Date(second).toISOString());
 await expect(rows.nth(1).locator('time')).toHaveAttribute('datetime',new Date(first).toISOString());
 await expect(rows.nth(2).getByText('Дата не сохранена')).toBeVisible();
 await expect(rows.nth(0).locator('.artwork img')).toBeVisible();
 await rows.nth(0).getByRole('button',{name:'Удалить уведомление: Test song one'}).click();
 await expect(rows.locator('.ready-list-number')).toHaveText(['2','1']);
 await expect(page.locator('.karaoke-ready-notification')).toHaveCount(0);
});

test('ready inbox splits legacy collaborative artists into individual navigable links',async({page})=>{
 await mockApi(page);
 await page.addInitScript(song=>{localStorage.setItem('anyminus:karaoke-notifications',JSON.stringify({'101':{state:'ready',requestedAt:1,track:{...song,artist:'First artist, Second artist',durationMs:8000}}}))},songs[0]);
 await page.goto('/#/karaoke-ready');
 const links=page.locator('.ready-song-list .track-artist-link');
 await expect(links).toHaveText(['First artist','Second artist']);
 await expect(links.nth(1)).toHaveAttribute('href','#/artist/Second%20artist');
 await links.nth(1).click();
 await expect(page).toHaveURL(/#\/artist\/Second%20artist(?:\?|$)/);
});

test('Liquid ready push uses a live translucent backdrop over the karaoke player',async({page})=>{
 const profile=createMockProfileState(),key='anyminus:karaoke-notifications';
 profile.exists=true;profile.revision=1;profile.values[key]='{}';
 await mockApi(page,'accepted',false,undefined,undefined,profile);
 await mockFullAdminAccess(page);
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'First live lyric',startMs:0,endMs:4000,startOrigin:'source'},{text:'Second live lyric',startMs:4000,endMs:8000,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.addInitScript(()=>localStorage.setItem('anyminus:interface-template-v1','liquid'));
 await page.setViewportSize({width:390,height:844});
 await page.goto('/#/profile');
 await expect(page.locator('.app')).toHaveAttribute('data-interface-template','liquid');
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 const play=page.getByRole('button',{name:'Пауза',exact:true});
 await expect(play).toBeVisible();await play.click();
 const player=page.getByRole('region',{name:'Плеер караоке'});
 await expect(player.locator('.karaoke-lyrics').getByRole('button',{name:'First live lyric',exact:true})).toBeAttached();
 profile.values[key]=JSON.stringify({'102':{track:{...songs[1],durationMs:8000},state:'ready',requestedAt:Date.now()}});
 profile.revision++;
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 const push=page.getByRole('complementary',{name:'Уведомление о готовом караоке'});
 await expect(push).toBeVisible();
 await expect(push).not.toHaveAttribute('data-glass-host',/.*/);
 await expect(push.locator('canvas')).toHaveCount(0);
 await expect(push).toHaveCSS('backdrop-filter','blur(1.5px)');
 const alpha=()=>push.evaluate(el=>{const ctx=document.createElement('canvas').getContext('2d')!;ctx.fillStyle=getComputedStyle(el).backgroundColor;ctx.fillRect(0,0,1,1);return ctx.getImageData(0,0,1,1).data[3]});
 expect(await alpha()).toBeLessThan(210);
 await expect(push).toHaveCSS('opacity','1');
 await expect(player).toBeVisible();
 await page.emulateMedia({contrast:'more'});
 await expect(push).toHaveCSS('backdrop-filter','none');
 expect(await alpha()).toBe(255);
 await page.emulateMedia({contrast:'no-preference'});
 await push.getByRole('button',{name:'Закрыть уведомление о караоке'}).click();
 await expect(push).toHaveCount(0);
 await expect(player.getByRole('button',{name:'Воспроизвести',exact:true})).toBeVisible();
});
