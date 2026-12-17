import {test,expect} from '@playwright/test';
import {mockApi,pair} from './fixture';
test('administrator confirms, saves and disables an exact-ID mapping in developer mode',async({page})=>{
 await mockApi(page,'accepted');
 const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 await page.route(/\/v1\/playlists\/published$/,r=>r.fulfill(r.request().method()==='OPTIONS'?{status:204,headers}:{json:{revision:1,playlists:[]},headers}));
 let revision=0,rows:{source:string;target:string;enabled:boolean;updatedAt:string}[]=[];
 await page.route(/\/v1\/track-aliases$/,r=>{
  const req=r.request();if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
  expect(req.headers().authorization).toBe('Bearer test-telegram-only');
  if(req.method()==='POST'){
   const body=req.postDataJSON();expect(body.revision).toBe(revision);revision++;
   if(body.action==='set'){expect(body).toMatchObject({source:'3611808',target:'28513174',confirmed:true});rows=[{source:body.source,target:body.target,enabled:true,updatedAt:new Date().toISOString()}]}
   else {expect(body.action).toBe('disable');rows=rows.map(x=>({...x,enabled:false}))}
  }
  return r.fulfill({json:{version:1,revision,rows},headers});
 });
 await page.goto('/#/profile');
 const toggle=page.getByRole('checkbox',{name:'Режим разработчика'});
 await expect(toggle).toBeVisible();await toggle.check();
 await page.getByRole('button',{name:'Соответствия треков',exact:true}).click();
 const save=page.getByRole('button',{name:'Сохранить соответствие'});
 await page.getByLabel('Исходный Track ID').fill('3611808');
 await page.getByLabel('Заменяющий Track ID').fill('28513174');
 await expect(save).toBeDisabled();
 await page.getByRole('checkbox',{name:'Подтверждаю, что это одна и та же аудиозапись'}).check();
 await save.click();await expect(page.getByRole('button',{name:'Отключить соответствие'})).toBeVisible();
 await page.getByRole('button',{name:'Отключить соответствие'}).click();await expect(page.getByText('Отключено',{exact:true})).toBeVisible();
 expect(revision).toBe(2);
});
test('direct legacy ID redirects to the exact canonical ready track without queueing',async({page})=>{
 const state=await mockApi(page);
 await page.route(/\/demo\/track-aliases\/resolve\?/,r=>{
  const ids=new URL(r.request().url()).searchParams.get('ids')?.split(',')??[];
  return r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{items:ids.includes('3611808')?[{sourceTrackId:'3611808',providerTrackId:'101',title:'Test song one',artist:'Test artist',durationMs:8000,lyricsFormat:'LRC',karaokeStatus:{state:'ready',pairOperationId:pair,karaokeAvailable:true}}]:[]}});
 });
 await page.goto('/#/track/3611808');await expect(page).toHaveURL(/#\/track\/101$/);
 await expect(page.getByRole('heading',{name:'Test song one',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:/Скопировать Track ID/})).toHaveCount(0);expect(state.enqueued).toBe(0);
});
