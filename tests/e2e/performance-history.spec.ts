import {test,expect} from '@playwright/test';import {mockApi} from './fixture';
test('repeated karaoke sessions create distinct history rows, but pause and resume do not',async({page})=>{
 await mockApi(page);await page.goto('/');
 const open=async()=>{await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});const play=page.getByRole('button',{name:'Воспроизвести',exact:true});if(await play.isVisible())await play.click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();};
 const log=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus:real-history')||'[]'));
 await open();await expect.poll(log).toEqual([expect.objectContaining({trackId:'101',startedAt:expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/)})]);await page.getByRole('button',{name:'Пауза',exact:true}).click();await page.getByRole('button',{name:'Воспроизвести',exact:true}).click();await expect.poll(log).toEqual([expect.objectContaining({trackId:'101',startedAt:expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/)})]);
 await page.getByRole('button',{name:'Назад',exact:true}).click();await expect(page).toHaveURL(/#\/search$/);await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();await open();await expect.poll(log).toEqual([expect.objectContaining({trackId:'101',startedAt:expect.any(String)}),expect.objectContaining({trackId:'101',startedAt:expect.any(String)})]);
 await page.goto('/#/history');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toHaveCount(2);await expect(page.locator('time.history-performed-at')).toHaveCount(2);
});

test('legacy history IDs remain visible without fabricated dates',async({page})=>{await page.addInitScript(()=>localStorage.setItem('anyminus:real-history',JSON.stringify(['101','101'])));await mockApi(page);await page.goto('/#/history');await expect(page.getByText('Дата не сохранена',{exact:true})).toHaveCount(2);});

test('history refreshes stale non-ready cache once per unique track without opening a song',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('anyminus:real-history',JSON.stringify([{trackId:'101',startedAt:'2026-11-29T07:19:00Z'},{trackId:'101',startedAt:'2026-11-29T07:10:00Z'}]));
  localStorage.setItem('anyminus:real-track-cache',JSON.stringify({'101':{providerTrackId:'101',title:'Test song one',artist:'Test artist',durationMs:8000,pairOperationId:null,readyObserved:true,providerLyricsFormat:'LRC'}}));
 });
 const mocked=await mockApi(page);
 let checks=0;
 await page.route('**/demo/karaoke/status?*',async route=>{
  const request=route.request();
  const headers={'Access-Control-Allow-Origin':request.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET, OPTIONS'};
  if(request.method()==='OPTIONS'){await route.fulfill({status:204,headers});return}
  checks++;
  await route.fulfill({json:{state:'ready',pairOperationId:'00000000-0000-4000-8000-000000000001',lyricsFormat:'LRC',durationSeconds:8},headers});
 });
 await page.goto('/#/history');
 await expect(page.locator('.track-row').getByRole('button',{name:'Открыть Test song one',exact:true})).toHaveCount(2);
 await expect(page.locator('.track-row .track-database-status')).toHaveCount(0);
 await expect(page.locator('.track-row').getByText('Караоке в базе',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);
 await expect(page.locator('time.history-performed-at')).toHaveCount(2);
 expect(checks).toBe(1);expect(mocked.enqueued).toBe(0);expect(mocked.media).toBe(0);
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus:real-track-cache')||'{}')['101']?.pairOperationId)).toBe('00000000-0000-4000-8000-000000000001');
});
