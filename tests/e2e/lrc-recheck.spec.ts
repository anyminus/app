import {test,expect} from '@playwright/test';
import {mockApi,mockFullAdminAccess,pair} from './fixture';
async function enableDeveloperMode(page:import('@playwright/test').Page){
 await mockFullAdminAccess(page);await page.goto('/#/profile');
 await page.getByLabel('Режим разработчика',{exact:true}).check();
 await page.evaluate(()=>{location.hash='#/track/101'});
}
const sha='a'.repeat(64);
const first='ba1a0e02-b2f6-4b85-8750-916e32ecd357',second='8a546606-e846-4b67-8fd1-89777d3d4849';
const original={state:'available',format:'LRC',source:'yandex',timing:'line',lines:[{text:'Karaoke melody night',startMs:0,endMs:null,startOrigin:'source'}]};
const corrected={state:'available',format:'LRC',source:'yandex',timing:'line',timingOrigin:'aligned',reviewRequired:true,modelRevision:'b'.repeat(40),sourceBaseHash:'c'.repeat(64),text:'Karaoke melody night',lines:[{text:'Karaoke melody night',startMs:1000,endMs:null,startOrigin:'aligned'}]};
function headers(origin?:string){return {'Access-Control-Allow-Origin':origin??'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};}
test('lyrics recheck previews without writes, applies the exact candidate, then restores the original',async({page})=>{
 await mockApi(page,'accepted');let selection:{version:string;revision:string|null;resultSha:string|null}={version:'original',revision:null,resultSha:null};let updates=0,queued=false;
 await page.route(/\/demo\/lyrics-quality\/recheck(?:-result|-select)?$/,async route=>{
  const req=route.request(),cors=headers(req.headers().origin);
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  expect(req.headers().authorization).toBeTruthy();
  const {trackId,pairId,expectedRevision,resultSha}=req.postDataJSON();expect(trackId).toBe('101');expect(pairId).toBe(pair);
  const action=new URL(req.url()).pathname.split('/').pop();
  if(action==='recheck'){queued=true;return route.fulfill({json:{queued:true},headers:cors});}
  if(action==='recheck-select'){
   expect(expectedRevision).toBe(selection.revision);updates++;
   expect(resultSha).toBe(updates===1?sha:null);
   selection=updates===1?{version:'corrected',revision:first,resultSha:sha}:{version:'original',revision:second,resultSha:null};
   return route.fulfill({json:{selection},headers:cors});
  }
  return route.fulfill({json:queued?{state:'ready',selection,canSelect:true,resultSha:sha,original,corrected}:{state:'not_ready',selection,canSelect:true},headers:cors});
 });
 await enableDeveloperMode(page);
 const entry=page.getByRole('button',{name:'Перепроверить таймкоды',exact:true});
 await entry.click();await page.getByRole('button',{name:'Отправить на перепроверку',exact:true}).click();
 await expect(page.getByText('Запрос принят. Исходная версия остаётся активной.')).toBeVisible();
 await page.getByRole('button',{name:'Обновить статус',exact:true}).click();
 await page.getByRole('button',{name:'Прослушать исправленную',exact:true}).click();
 await expect(page.getByRole('button',{name:'Выйти из предпросмотра',exact:true})).toBeVisible();expect(updates).toBe(0);
 await entry.click();await page.getByRole('button',{name:'Применить исправленную для всех',exact:true}).click();
 await expect(page.getByText('Активно для всех: Исправленная версия')).toBeVisible();
 await page.getByRole('button',{name:'Вернуть исходную всем',exact:true}).click();
 await expect(page.getByText('Активно для всех: Исходная версия')).toBeVisible();
 expect(updates).toBe(2);
});
test('a signed-in ordinary singer does not get the recheck action',async({page})=>{
 await mockApi(page,'accepted');
 await page.route(/\/demo\/lyrics-quality\/recheck-result$/,route=>{
  const req=route.request(),cors=headers(req.headers().origin);
  return route.fulfill({status:req.method()==='OPTIONS'?204:403,headers:cors});
 });
 await page.goto('/#/track/101');
 await expect(page.getByRole('button',{name:'Перепроверить таймкоды',exact:true})).toHaveCount(0);
 await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled();
});

test('verified developer sees explicit status failure and can retry',async({page})=>{
 await mockApi(page,'accepted');let reads=0;
 await page.route(/\/demo\/lyrics-quality\/recheck-result$/,route=>{
  const req=route.request(),cors=headers(req.headers().origin);
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  reads++;return reads===1?route.fulfill({status:409,headers:cors}):route.fulfill({json:{state:'not_ready',selection:{version:'original',revision:null,resultSha:null},canSelect:true},headers:cors});
 });
 await enableDeveloperMode(page);
 await page.getByRole('button',{name:'Перепроверить таймкоды',exact:true}).click();
 await expect(page.getByText('Не удалось проверить доступность повторной синхронизации.')).toBeVisible();
 await page.getByRole('button',{name:'Обновить статус',exact:true}).click();
 await expect(page.getByRole('button',{name:'Отправить на перепроверку',exact:true})).toBeVisible();
});


test('independent verification shows inconclusive evidence without allowing another write',async({page})=>{
 await mockApi(page,'accepted');let writes=0;
 await page.route(/\/demo\/lyrics-quality\/recheck(?:-result|-select)?$/,route=>{
  const req=route.request(),cors=headers(req.headers().origin);
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  if(!req.url().endsWith('/recheck-result')){writes++;return route.fulfill({status:409,headers:cors});}
  return route.fulfill({json:{state:'not_ready',selection:{version:'original',revision:first,resultSha:null},canSelect:false,canStart:false,verification:{verdict:'review',language:'en',languageProbability:0.99,wordCoverage:91,recognizedCoverage:93,matchedLines:3,missingLines:2,medianMs:250,p90Ms:800,maxMs:800}},headers:cors});
 });
 await enableDeveloperMode(page);
 await page.getByRole('button',{name:'Перепроверить таймкоды',exact:true}).click();
 await expect(page.getByText('Требуется ручная проверка таймкодов')).toBeVisible();
 await expect(page.getByText('Язык распознавания: EN · 99%')).toBeVisible();
 await expect(page.getByText('Сопоставлено строк: 3/5')).toBeVisible();
 await expect(page.getByRole('button',{name:'Отправить на перепроверку',exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Применить исправленную для всех',exact:true})).toHaveCount(0);
 expect(writes).toBe(0);
});
