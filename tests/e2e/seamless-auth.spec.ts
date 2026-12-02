import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';
test('Mini App keeps the home tree and catalog mounted during delayed profile hydration',async({page})=>{
 const api=await mockApi(page,'accepted');
 let unblock!:()=>void;const hold=new Promise<void>(resolve=>{unblock=resolve});
 await page.route(/^https:\/\/[^/]+\/v1\/profile\/account$/,async route=>{if(route.request().method()!=='OPTIONS')await hold;await route.fallback()});
 try{
  await page.goto('/');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
  await page.locator('.app').evaluate(el=>Reflect.set(el,'__authMountProbe',true));
  const before=api.requests.filter(r=>r.includes('/demo/catalog')).length;
  unblock();
  await expect.poll(()=>api.profileBootstraps).toBe(1);
  await page.getByRole('navigation').getByRole('button',{name:'Профиль',exact:true}).click();
  await expect(page.getByText('Telegram · вход подтверждён')).toBeVisible();
  expect(await page.locator('.app').evaluate(el=>Reflect.get(el,'__authMountProbe'))).toBe(true);
  expect(api.requests.filter(r=>r.includes('/demo/catalog')).length).toBe(before);
 }finally{unblock()}
});

for(const gestureVersion of ['supported','legacy','throws'] as const){
 test('Mini App content swipe policy: '+gestureVersion,async({page})=>{
  await mockApi(page,'accepted',false,gestureVersion);
  await page.goto('/#/profile');
  await expect(page.getByText('Telegram · вход подтверждён')).toBeVisible();
  const calls=await page.evaluate(()=>Reflect.get(window,'__nativeGestureCalls') as string[]);
  expect(calls).toContain('expand');
  if(gestureVersion==='legacy')expect(calls).not.toContain('disableVerticalSwipes');
  else{expect(calls).toContain('disableVerticalSwipes');expect(calls.indexOf('disableVerticalSwipes')).toBeLessThan(calls.indexOf('expand'));}
  await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();
  await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 });
}

test('logout with a stale Telegram launch offers a fresh native launch and never loops on rejected data',async({page})=>{
 await mockApi(page,'accepted');
 let authCalls=0,stale=true;
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram$/,async route=>{
  const request=route.request(),headers={'Access-Control-Allow-Origin':request.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(request.method()==='OPTIONS'){await route.fulfill({status:204,headers});return}
  authCalls++;
  const accepted=authCalls===1||!stale;
  await route.fulfill({status:accepted?200:401,json:accepted?{accessToken:'test-telegram-only',expiresIn:300,tokenType:'Bearer'}:{error:'invalid_telegram_data'},headers});
 });
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toBeVisible();
 await page.evaluate(()=>{Reflect.set(window,'__freshMiniLinks',[]);Reflect.get(window,'Telegram').WebApp.openTelegramLink=(url:string)=>Reflect.get(window,'__freshMiniLinks').push(url)});
 await page.getByRole('button',{name:'Выйти из аккаунта',exact:true}).click();
 await page.getByRole('dialog',{name:'Выйти из аккаунта'}).getByRole('button',{name:'Выйти',exact:true}).click();
 await expect(page.getByText('Telegram · вход подтверждён')).toHaveCount(0);
 await page.getByRole('button',{name:'Повторить',exact:true}).click();
 const reopen=page.getByRole('button',{name:'Открыть мини-приложение заново',exact:true});
 await expect(reopen).toBeVisible();expect(authCalls).toBe(2);
 await reopen.click();
 expect(await page.evaluate(()=>Reflect.get(window,'__freshMiniLinks'))).toEqual(['https://t.me/anyminusbot?startapp=profile&mode=fullscreen']);
 expect(authCalls).toBe(2);
 stale=false;
 await page.evaluate(()=>{const app=Reflect.get(window,'Telegram').WebApp;app.initData=app.initData.replace('hash=test-only','hash=fresh-launch')});
 await reopen.click();await expect(page.getByText('Telegram · вход подтверждён')).toBeVisible();expect(authCalls).toBe(3);
});
