import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';
const path='**/v1/lyrics-review/**',id='pilot-149116008';
test('guest cannot enter a direct lyrics review route or read any review API',async({page})=>{
 await mockApi(page,'guest');
 let calls=0;
 await page.route(path,async route=>{calls++;await route.abort()});
 await page.goto('/#/lyrics-review');
 await expect(page.getByText('Раздел доступен только главному администратору.')).toBeVisible();
 expect(calls).toBe(0);
});
test('non-owner receives no entry and direct links never request a queue',async({page})=>{
 await mockApi(page,'accepted');
 let access=0,loads=0;
 await page.route(path,async route=>{
  const request=route.request(),headers={'access-control-allow-origin':request.headers().origin||'http://127.0.0.1:4173','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(request.url().endsWith('/access'))access++;else loads++;
  return route.fulfill({status:403,json:{error:'forbidden'},headers});
 });
 await page.goto('/#/profile');
 await expect.poll(()=>access).toBeGreaterThan(0);
 await expect(page.getByRole('button',{name:'Проверка караоке'})).toHaveCount(0);
 await page.goto('/#/lyrics-review');
 await expect(page.getByText('Раздел доступен только главному администратору.')).toBeVisible();
 expect(loads).toBe(0);
});
test('owner can compare pilot lyrics without a new media request; no publish action',async({page})=>{
 await mockApi(page,'accepted');
 let audio=0,decisions=0;
 await page.route(path,async route=>{
  const request=route.request(),headers={'access-control-allow-origin':request.headers().origin||'http://127.0.0.1:4173','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  expect(request.headers().authorization).toBe('Bearer test-telegram-only');
  const endpoint=new URL(request.url()).pathname.split('/').pop();
  if(endpoint==='access')return route.fulfill({json:{owner:true},headers});
  if(endpoint==='queue')return route.fulfill({json:{items:[{id,trackId:'149116008',title:'Трамвай',artist:'',phase:'pilot',favorite:true}],next:null},headers});
  if(endpoint==='detail')return route.fulfill({json:{id,version:2,durationMs:12000,draft:[{text:'Новое начало',startMs:150}],existing:[{text:'Прежнее начало',startMs:0}],canPublish:false,canRework:false},headers});
  if(endpoint==='audio'){audio++;return route.fulfill({contentType:'audio/mpeg',body:Buffer.from([1,2,3]),headers});}
  decisions++;return route.fulfill({status:405,headers});
 });
 await page.goto('/#/profile');
 await page.getByRole('button',{name:'Проверка караоке'}).click();
 await page.getByRole('button',{name:'Послушать'}).click();
 const player=page.locator('audio[aria-label="Вокал"]');
 await expect(player).toHaveAttribute('src',/^blob:/);
 const original=await player.getAttribute('src');
 await page.getByRole('button',{name:'Как в приложении'}).click();
 await expect(page.getByText('Прежнее начало',{exact:true})).toBeVisible();
 await expect(player).toHaveAttribute('src',original!);
 expect(audio).toBe(1);
 await expect(page.getByRole('button',{name:'Опубликовать для всех'})).toHaveCount(0);
 expect(decisions).toBe(0);
});
