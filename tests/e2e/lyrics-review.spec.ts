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
  if(/\/v1\/lyrics-review\/(pending|jobs)$/.test(new URL(request.url()).pathname))return route.fulfill({json:{items:[],next:null},headers});
  if(request.url().endsWith('/access'))access++;else loads++;
  return route.fulfill({status:403,json:{error:'forbidden'},headers});
 });
 await page.goto('/#/profile');
 await expect.poll(()=>access).toBeGreaterThan(0);
 await expect(page.getByRole('button',{name:'Проверка караоке'})).toHaveCount(0);
 await page.goto('/#/lyrics-review');
 await expect(page.getByText('Сервер не подтвердил доступ главного администратора.')).toBeVisible();
 expect(loads).toBe(0);
});
test('owner can compare pilot lyrics without a new media request; no publish action',async({page})=>{
 await mockApi(page,'accepted');
 let audio=0,decisions=0;
 await page.route(path,async route=>{
  const request=route.request(),headers={'access-control-allow-origin':request.headers().origin||'http://127.0.0.1:4173','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(/\/v1\/lyrics-review\/(pending|jobs)$/.test(new URL(request.url()).pathname))return route.fulfill({json:{items:[],next:null},headers});
  expect(request.headers().authorization).toBe('Bearer test-telegram-only');
  const endpoint=new URL(request.url()).pathname.split('/').pop();
  if(endpoint==='access')return route.fulfill({json:{owner:true},headers});
  if(endpoint==='queue')return route.fulfill({json:{items:[{id,trackId:'149116008',title:'Трамвай',artist:'',phase:'pilot',favorite:true},{id:'pilot-154905023',trackId:'154905023',title:'Второй трек с длинным названием',artist:'Исполнитель',phase:'pilot',favorite:false}],next:null},headers});
  if(endpoint==='detail')return route.fulfill({json:{id,version:2,durationMs:12000,draft:[{text:'Новое начало',startMs:150}],existing:[{text:'Прежнее начало',startMs:0}],canPublish:false,canRework:false},headers});
  if(endpoint==='audio'){audio++;return route.fulfill({contentType:'audio/mpeg',body:Buffer.from([1,2,3]),headers});}
  decisions++;return route.fulfill({status:405,headers});
 });
 await page.goto('/#/profile');
 await page.getByRole('button',{name:'Проверка караоке'}).click();
 const first=page.locator('article').filter({hasText:'Трамвай'});
 const listen=first.getByRole('button',{name:'Послушать'});
 const filters=page.getByRole('group',{name:'Фильтр песен'});
 for(const width of [320,453,900]){
  await page.setViewportSize({width,height:900});
  const all=await filters.getByRole('button',{name:'Все',exact:true}).boundingBox();
  const fav=await filters.getByRole('button',{name:'Любимое',exact:true}).boundingBox();
  expect(all!.x+all!.width).toBeLessThan(fav!.x);
  expect(Math.abs(all!.y-fav!.y)).toBeLessThan(2);
  for(const row of await page.locator('article').filter({has:page.getByRole('button',{name:'Послушать'})}).all()){
   const info=await row.locator('div').first().boundingBox();
   const action=await row.getByRole('button',{name:'Послушать'}).boundingBox();
   expect(info!.width).toBeGreaterThan(85);
   expect(info!.x+info!.width).toBeLessThan(action!.x);
   expect(action!.height).toBeGreaterThanOrEqual(44);
  }
  await expect(first.getByText('Тестовый фрагмент',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 }
 await page.setViewportSize({width:453,height:900});
 await listen.click();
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
