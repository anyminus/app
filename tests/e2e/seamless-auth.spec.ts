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
