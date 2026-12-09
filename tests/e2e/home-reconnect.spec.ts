import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';
const homeRequest='**/demo/catalog?*';
const waiting='Не удалось загрузить каталог. Продолжаем попытки…';
test('home reconnects repeatedly without a reload or online event and preserves the seed',async({page})=>{
 const api=await mockApi(page);let attempts=0;const seeds:string[]=[];
 await page.route(homeRequest,async route=>{
  const seed=new URL(route.request().url()).searchParams.get('seed');
  if(!seed)return route.fallback();
  seeds.push(seed);attempts++;
  if(attempts===1)return route.fulfill({status:503,json:{},headers:{'Access-Control-Allow-Origin':'*'}});
  if(attempts<4)return route.abort('internetdisconnected');
  return route.fallback();
 });
 await page.goto('/#/home');await expect(page.getByText(waiting,{exact:true})).toBeVisible();
 await page.locator('.app').evaluate(el=>Reflect.set(el,'__reconnectProbe',true));
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible({timeout:20000});
 expect(attempts).toBe(4);expect(new Set(seeds).size).toBe(1);
 expect(await page.locator('.app').evaluate(el=>Reflect.get(el,'__reconnectProbe'))).toBe(true);
 await expect(page.getByText(waiting,{exact:true})).toHaveCount(0);
 expect(api.enqueued).toBe(0);
});
test('slow first catalog read gives feedback and clears without another request',async({page})=>{
 await mockApi(page);let calls=0,release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve});
 await page.route(homeRequest,async route=>{calls++;await gate;return route.fallback()});
 try{
  await page.goto('/#/home');
  await expect(page.getByText('Загрузка занимает больше времени. Проверяем соединение…',{exact:true})).toBeVisible({timeout:9000});
  expect(calls).toBe(1);
 }finally{release()}
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 await expect(page.getByText('Загрузка занимает больше времени. Проверяем соединение…',{exact:true})).toHaveCount(0);
 expect(calls).toBe(1);
});
test('leaving home cancels the recovery loop',async({page})=>{
 await mockApi(page);let calls=0;
 await page.route(homeRequest,route=>{calls++;return route.fulfill({status:503,json:{},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.goto('/#/home');await expect(page.getByText(waiting,{exact:true})).toBeVisible();
 await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();
 const before=calls;await page.evaluate(()=>window.dispatchEvent(new Event('online')));await page.waitForTimeout(1400);expect(calls).toBe(before);
});
test('a permanent client error does not enter the automatic loop',async({page})=>{
 await mockApi(page);let calls=0;
 await page.route(homeRequest,route=>{calls++;return route.fulfill({status:400,json:{},headers:{'Access-Control-Allow-Origin':'*'}})});
 await page.goto('/#/home');await expect(page.getByText('API HTTP 400',{exact:true})).toBeVisible();
 await page.waitForTimeout(1400);expect(calls).toBe(1);await expect(page.getByRole('button',{name:'Повторить запрос',exact:true})).toBeVisible();
});
