import {test,expect} from '@playwright/test';
import {mockApi,pair} from './fixture';
test('administrator confirms, saves and disables an exact-ID mapping in developer mode',async({page})=>{
 await mockApi(page,'accepted');
 const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 await page.route(/\/v1\/playlists\/published$/,r=>r.fulfill(r.request().method()==='OPTIONS'?{status:204,headers}:{json:{revision:1,playlists:[]},headers}));
 let revision=0,rows:{source:string;target:string;enabled:boolean;updatedAt:string;origin?:'automatic'|'manual'}[]=[{source:'991',target:'992',enabled:true,updatedAt:new Date().toISOString(),origin:'automatic'}];
 await page.route(/\/v1\/track-aliases$/,r=>{
  const req=r.request();if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
  expect(req.headers().authorization).toBe('Bearer test-telegram-only');
  if(req.method()==='POST'){
   const body=req.postDataJSON();expect(body.revision).toBe(revision);revision++;
   if(body.action==='set'){expect(body).toMatchObject({source:'3611808',target:'28513174',confirmed:true});rows=[...rows,{source:body.source,target:body.target,enabled:true,updatedAt:new Date().toISOString(),origin:'manual'}]}
   else {expect(body.action).toBe('disable');rows=rows.map(x=>({...x,enabled:false}))}
  }
  return r.fulfill({json:{version:1,revision,rows},headers});
 });
 await page.goto('/#/profile');
 const toggle=page.getByRole('checkbox',{name:'Режим разработчика'});
 await expect(toggle).toBeVisible();await toggle.check();
 await page.getByRole('button',{name:'Соответствия треков',exact:true}).click();
 await expect(page.getByRole('article',{name:'991 → 992'})).toBeVisible();
 await expect(page.getByLabel('Исходный Track ID')).toHaveCount(0);
 await page.getByRole('button',{name:/Ручные/}).click();
 await expect(page.getByRole('article',{name:'991 → 992'})).toHaveCount(0);
 const save=page.getByRole('button',{name:'Сохранить соответствие'});
 await page.getByLabel('Исходный Track ID').fill('3611808');
 await page.getByLabel('Заменяющий Track ID').fill('28513174');
 await expect(save).toBeDisabled();
 const heard:string[]=[];
 const wav=Buffer.alloc(44+384000);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(384000,40);
 await page.route(/\/demo\/audio\/\d+$/,r=>{
  const id=r.request().url().split('/').at(-1)!;
  heard.push(id);return r.fulfill({body:wav,contentType:'audio/wav',headers:{...headers,'Access-Control-Allow-Headers':'range,authorization,content-type'}});
 });
 await page.getByRole('button',{name:'Слушать оригинал: 3611808',exact:true}).click();
 await expect.poll(()=>heard).toContain('3611808');
 await page.getByRole('button',{name:'Слушать оригинал: 28513174',exact:true}).click();
 await expect.poll(()=>heard).toContain('28513174');
 await expect(page.locator('audio')).toHaveCount(1);
 await expect(page).toHaveURL(/#\/track-aliases$/);
 await expect(page.getByRole('region',{name:'Плеер оригинала'})).toHaveCount(0);
 await page.getByRole('checkbox',{name:'Подтверждаю, что это одна и та же аудиозапись'}).check();
 await save.click();await expect(page.getByRole('button',{name:'Отключить соответствие'})).toBeVisible();
 const pairCard=page.getByRole('article',{name:'3611808 → 28513174'});
 await pairCard.getByRole('button',{name:'Слушать оригинал: 3611808',exact:true}).click();
 await expect.poll(()=>heard.filter(id=>id==='3611808').length).toBeGreaterThan(1);
 await pairCard.getByRole('button',{name:'Слушать оригинал: 28513174',exact:true}).click();
 await expect.poll(()=>heard.filter(id=>id==='28513174').length).toBeGreaterThan(1);
 await pairCard.getByRole('button',{name:'Отключить соответствие'}).click();await expect(pairCard.getByText('Отключено',{exact:true})).toBeVisible();
 await expect(pairCard.getByRole('button',{name:'Слушать оригинал: 3611808',exact:true})).toBeVisible();
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();
 await expect.poll(()=>page.locator('audio').evaluate(el=>!el.hasAttribute('src'))).toBe(true);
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
