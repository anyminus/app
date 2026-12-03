import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

test('guest favorites hydrate missing metadata, recover a failed request and retain cached cards',async({page})=>{
 await mockApi(page);
 await page.addInitScript(()=>{
  if(!localStorage.getItem('anyminus:real-favorites'))localStorage.setItem('anyminus:real-favorites',JSON.stringify(['101','102','103']));
  if(!localStorage.getItem('anyminus:real-track-cache'))localStorage.setItem('anyminus:real-track-cache',JSON.stringify({'102':{providerTrackId:'102',title:'Test song two',artist:'Test artist',durationMs:8000,pairOperationId:null}}));
 });
 const counts:Record<string,number>={};let allow103=false;
 await page.route('**/demo/track-metadata/*',async route=>{
  const request=route.request(),id=new URL(request.url()).pathname.split('/').at(-1)!;
  if(request.method()==='OPTIONS'){await route.fallback();return}
  counts[id]=(counts[id]||0)+1;
  if((id==='101'&&counts[id]===1)||(id==='103'&&!allow103)){
   await route.fulfill({status:id==='101'?503:404,json:{error:'test'},headers:{'Access-Control-Allow-Origin':request.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization,content-type'}});return
  }
  await route.fallback();
 });
 await page.goto('/#/favorites');
 await expect(page.getByRole('button',{name:'Test song two',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:/Открыть песню \d/})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible({timeout:15000});
 const retry=page.getByRole('button',{name:'Повторить запрос',exact:true});
 await expect(retry).toBeEnabled();expect(counts['101']).toBe(2);expect(counts['102']).toBeUndefined();expect(counts['103']).toBe(1);
 allow103=true;await retry.click();
 await expect(page.locator('.track-title')).toHaveText(['Test song one','Test song two','Test song three']);
 expect(counts['103']).toBe(2);
 await expect.poll(()=>page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('anyminus:real-track-cache')||'{}')).length)).toBe(3);
 await page.reload();await expect(page.locator('.track-title')).toHaveText(['Test song one','Test song two','Test song three']);expect(counts['101']).toBe(2);expect(counts['103']).toBe(2);
});

test('history hydrates one request for repeated IDs without removing either date',async({page})=>{
 const mock=await mockApi(page);
 await page.addInitScript(()=>localStorage.setItem('anyminus:real-history',JSON.stringify([{trackId:'101',startedAt:'2026-11-29T07:19:00Z'},{trackId:'101',startedAt:'2026-11-29T07:10:00Z'}])));
 await page.goto('/#/history');
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toHaveCount(2);
 await expect(page.locator('time.history-performed-at')).toHaveCount(2);
 expect(mock.requests.filter(p=>p==='/demo/track-metadata/101')).toHaveLength(1);
 expect(mock.enqueued).toBe(0);
});

test('cold playlist preserves order while metadata is loaded',async({page})=>{
 await mockApi(page);
 await page.addInitScript(()=>{sessionStorage.setItem('anyminus:playlist-mode','1');localStorage.setItem('anyminus:real-playlists',JSON.stringify([{id:'p1',name:'Cold playlist',trackIds:['103','101']}]))});
 await page.goto('/#/playlist/p1');
 await expect(page.getByRole('heading',{name:'Cold playlist'})).toBeVisible();
 await expect(page.locator('.track-title')).toHaveText(['Test song three','Test song one']);
});
