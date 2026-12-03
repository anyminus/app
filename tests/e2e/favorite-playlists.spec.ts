import {test,expect} from '@playwright/test';import {mockApi} from './fixture';test('save and reorder playlists independently from songs',async({page})=>{await mockApi(page);await page.addInitScript(()=>{if(!localStorage.getItem('anyminus:real-playlists'))localStorage.setItem('anyminus:real-playlists',JSON.stringify([{id:'p1',name:'First list',trackIds:['101']},{id:'p2',name:'Second list',trackIds:['102']}]))});await page.goto('/');await page.getByRole('button',{name:'Добавить плейлист в любимое: First list'}).click();await page.getByRole('button',{name:'Добавить плейлист в любимое: Second list'}).click();await page.getByRole('button',{name:'В любимое',exact:true}).first().click();await page.getByRole('navigation').getByRole('button',{name:'Любимое'}).click();await page.getByRole('button',{name:'Плейлисты · 2'}).click();await page.getByRole('button',{name:'Редактировать'}).click();await page.getByRole('button',{name:'Переместить Second list'}).focus();await page.keyboard.press('ArrowDown');await expect(page.locator('[data-sortable-id]').first()).toHaveAttribute('data-sortable-id','p1');await page.reload();await page.getByRole('button',{name:'Плейлисты · 2'}).click();await expect(page.locator('.playlist-open').first()).toContainText('First list');await page.getByRole('button',{name:'Убрать плейлист из любимого: First list'}).click();await expect(page.getByRole('button',{name:'Песни · 1'})).toBeVisible();await expect(page.getByRole('button',{name:'Плейлисты · 1'})).toBeVisible()});

test('cold saved list resolves all catalog tracks in one scan without Telegram or exposed IDs',async({page})=>{
 await mockApi(page);
 await page.addInitScript(()=>{if(!localStorage.getItem('saved-test-seeded')){localStorage.setItem('saved-test-seeded','1');localStorage.setItem('anyminus:real-favorites',JSON.stringify(['101','102','103']));localStorage.removeItem('anyminus:real-track-cache')}});
 let scans=0;
 await page.route('**/demo/catalog?*',async route=>{
  scans++;
  await route.fallback();
 });
 await page.goto('/#/favorites');
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Test song three',exact:true})).toBeVisible();
 await expect(page.getByText(/Открыть песню \d+/)).toHaveCount(0);
 expect(scans).toBe(1);
 await page.reload();
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 expect(scans).toBe(1);
});
test('failed saved metadata keeps favorite and allows retry without an ID label',async({page})=>{
 await mockApi(page);
 await page.addInitScript(()=>{if(!localStorage.getItem('saved-error-seeded')){localStorage.setItem('saved-error-seeded','1');localStorage.setItem('anyminus:real-favorites',JSON.stringify(['99999']));localStorage.removeItem('anyminus:real-track-cache')}});
 let available=false;
 await page.route('**/demo/track-metadata/99999',async route=>{
  const req=route.request(),headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET, OPTIONS'};
  if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return}
  await route.fulfill({status:available?200:404,headers,json:available?{providerTrackId:'99999',title:'Recovered song',artist:'Recovered artist',durationMs:8000}:{}});
 });
 await page.goto('/#/favorites');
 await expect(page.getByText('Метаданные песни недоступны',{exact:true})).toBeVisible({timeout:20000});
 await expect(page.getByRole('button',{name:'Песни · 1'})).toBeVisible();
 await expect(page.getByText(/Открыть песню \d+/)).toHaveCount(0);
 available=true;
 await page.getByRole('button',{name:'Повторить',exact:true}).click();
 await expect(page.getByRole('button',{name:'Recovered song',exact:true})).toBeVisible({timeout:20000});
});
