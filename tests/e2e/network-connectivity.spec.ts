import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

test('ready artist distinguishes broken VPN from an API failure and recovers without a reload',async({page})=>{
 await mockApi(page);
 await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true}));
 let phase:'offline'|'server'|'http'|'ok'='offline',probes=0;
 await page.route('**/manifest.webmanifest',async route=>{
  if(route.request().method()!=='HEAD')return route.fallback();
  probes++;expect(route.request().headers().authorization).toBeUndefined();
  if(phase==='offline')return route.abort('internetdisconnected');
  return route.fulfill({status:200});
 });
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,route=>{
  if(phase==='offline'||phase==='server')return route.abort('failed');
  if(phase==='http')return route.fulfill({status:503,json:{},headers:{'Access-Control-Allow-Origin':'*'}});
  return route.fallback();
 });
 await page.goto('/#/artist/Test%20artist');
 await page.getByRole('button',{name:'Готовые караоке',exact:true}).click();
 await expect(page.getByText('Похоже, нет подключения к интернету. Проверьте сеть или VPN.',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>navigator.onLine)).toBe(true);expect(probes).toBe(1);
 const retry=page.getByRole('button',{name:'Повторить запрос',exact:true});
 phase='server';await retry.click();
 await expect(page.getByText('Не удалось связаться с сервером. Повторите запрос.',{exact:true})).toBeVisible();expect(probes).toBe(2);
 phase='http';await retry.click();await expect(page.getByText('API HTTP 503',{exact:true})).toBeVisible();expect(probes).toBe(2);
 phase='ok';await retry.click();
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Test song two',exact:true})).toBeVisible();
 await expect(retry).toHaveCount(0);expect(probes).toBe(2);
});

test('artist keeps already loaded songs when the next ready-catalog page loses the connection',async({page})=>{
 await mockApi(page);
 await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true}));
 const headers={'Access-Control-Allow-Origin':'*'};
 let failed=true;
 await page.route('**/manifest.webmanifest',route=>route.request().method()==='HEAD'?route.abort('internetdisconnected'):route.fallback());
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,route=>{
  if(!failed)return route.fallback();
  const url=new URL(route.request().url());
  if(url.searchParams.has('cursor'))return route.abort('failed');
  return route.fulfill({json:{items:[{providerTrackId:'101',title:'Test song one',artist:'Test artist',durationSeconds:8,pairOperationId:'00000000-0000-4000-8000-000000000001'}],nextCursor:'101'},headers});
 });
 await page.goto('/#/artist/Test%20artist');
 await page.getByRole('button',{name:'Готовые караоке',exact:true}).click();
 await expect(page.getByText('Похоже, нет подключения к интернету. Проверьте сеть или VPN.',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 failed=false;await page.getByRole('button',{name:'Повторить запрос',exact:true}).click();
 await expect(page.getByRole('button',{name:'Test song two',exact:true})).toBeVisible();
});

test('search labels catalog-only fallback',async({page})=>{
 await mockApi(page);
 await page.route(/\/demo\/search\?/,route=>route.request().method()==='OPTIONS'?route.fallback():route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{catalogOnly:true,items:[{providerTrackId:'101',title:'Test song one',artist:'Test artist',durationMs:8000,karaokeStatus:{state:'ready',pairOperationId:'00000000-0000-4000-8000-000000000001'}}],artists:[],nextCursor:null}}));
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test');
 await expect(page.getByText('Показаны только готовые караоке',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
});
