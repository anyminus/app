import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';
const endpoint='https://anyminus-demo-search-dev.demo-search.workers.dev/admin/session';
test('explicit admin entry transfers verified Telegram token in POST body only',async({page})=>{
 await mockApi(page,'accepted');
 let posts=0;
 await page.route(endpoint,async route=>{
  const request=route.request();posts++;
  expect(request.method()).toBe('POST');
  expect(request.url()).toBe(endpoint);
  expect(new URLSearchParams(request.postData()??'').get('token')).toBe('test-telegram-only');
  await route.fulfill({status:403,contentType:'text/plain',body:'admin_required'});
 });
 await page.goto('/#/admin-access');
 await expect(page.getByText('admin_required')).toBeVisible();
 expect(posts).toBe(1);
});
test('normal profile never transfers token to admin endpoint',async({page})=>{
 await mockApi(page,'accepted');
 let posts=0;
 await page.route(endpoint,async route=>{posts++;await route.abort()});
 await page.goto('/#/profile');
 await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 expect(posts).toBe(0);
});
test('guest admin entry shows existing profile login without transmitting a token',async({page})=>{
 await mockApi(page,'guest');
 let posts=0;
 await page.route(endpoint,async route=>{posts++;await route.abort()});
 await page.goto('/#/admin-access');
 await expect(page.getByRole('button',{name:'Войти через Telegram',exact:true})).toBeVisible();
 expect(posts).toBe(0);
});
test('architecture profile link is hidden from guests',async({page})=>{
 await mockApi(page,'guest');
 await page.addInitScript(()=>localStorage.setItem('anyminus:interface-template-v1','unregistered-template'));
 await page.goto('/#/profile');
 await expect(page.getByRole('button',{name:'Войти через Telegram',exact:true})).toBeVisible();
 await expect(page.getByText('Архитектура проекта',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Шаблоны интерфейса',exact:true})).toHaveCount(0);
 await expect(page.locator('.app')).toHaveAttribute('data-interface-template','default');
});
for(const admin of [false,true]){
 test('architecture profile link follows server admin permission: '+admin,async({page})=>{
  await mockApi(page,'accepted');
  await page.addInitScript(()=>{if(localStorage.getItem('anyminus:interface-template-v1')===null)localStorage.setItem('anyminus:interface-template-v1','unregistered-template')});
  let checks=0;
  await page.route(/^https:\/\/[^/]+\/v1\/recording-story\/access$/,async route=>{
   const req=route.request();const headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'GET, OPTIONS'};
   if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
   expect(req.headers().authorization).toBe('Bearer test-telegram-only');checks++;
   await route.fulfill({json:{admin},headers});
  });
  await page.goto('/#/profile');
  await expect.poll(()=>checks).toBeGreaterThan(0);
  const link=page.getByText('Архитектура проекта',{exact:true});
  const picker=page.getByRole('button',{name:'Шаблоны интерфейса',exact:true});
  await expect(page.locator('.app')).toHaveAttribute('data-interface-template','default');
  if(admin){
   await expect(link).toBeVisible();await expect(picker).toBeVisible();
   await expect(picker).toHaveAttribute('aria-description','default');
   await picker.click();
   const dialog=page.getByRole('dialog',{name:'Шаблоны интерфейса',exact:true});
   const baseline=dialog.getByRole('button',{name:'default',exact:true});
   await expect(dialog).toBeVisible();
   await expect(dialog.locator('button[aria-pressed]')).toHaveCount(2);
   await expect(baseline).toHaveAttribute('aria-pressed','true');
   await baseline.click();
   await expect(dialog).toHaveCount(0);
   expect(await page.evaluate(()=>localStorage.getItem('anyminus:interface-template-v1'))).toBe('default');
   await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();
   await expect(page.locator('.app')).toHaveAttribute('data-interface-template','default');
   await expect(picker).toHaveCount(0);
   await page.reload();
   await expect(page.locator('.app')).toHaveAttribute('data-interface-template','default');
   await page.getByRole('navigation').getByRole('button',{name:'Профиль',exact:true}).click();
   await expect(picker).toBeVisible();
   await picker.click();
   await expect(dialog).toBeVisible();
   await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();
   await expect(dialog).toHaveCount(0);
  }else{
   await expect(link).toHaveCount(0);
   await expect(picker).toHaveCount(0);
  }
 });
}

test('template picker fails closed when the server role cannot be verified',async({page})=>{
 await mockApi(page,'accepted');
 await page.route('**/v1/recording-story/access',async route=>{
  const req=route.request(),headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'GET, OPTIONS'};
  if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return}
  await route.fulfill({status:503,json:{admin:true},headers});
 });
 const response=page.waitForResponse(r=>r.url().endsWith('/v1/recording-story/access')&&r.request().method()==='GET');
 await page.goto('/#/profile');
 expect((await response).status()).toBe(503);
 await expect(page.getByRole('heading',{name:'Профиль',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Шаблоны интерфейса',exact:true})).toHaveCount(0);
 await expect(page.locator('.app')).toHaveAttribute('data-interface-template','default');
});

test('default template keeps the same mounted host and styles across ordinary routes',async({page})=>{
 await mockApi(page,'guest');
 await page.goto('/#/home');
 const host=page.locator('.app[data-interface-template="default"]');
 await expect(host).toHaveCount(1);
 await expect(host).toHaveAttribute('data-am-host','true');
 await expect(host.locator('[data-am-surface="content"]')).toHaveCount(1);
 await expect(page.locator('head [data-interface-style="default"]').first()).toHaveCount(1);
 const root=await host.elementHandle();
 if(!root)throw Error('Missing template host');
 for(const name of ['Поиск','Профиль','Главная']){
  await page.getByRole('navigation').getByRole('button',{name,exact:true}).click();
  await expect(host).toHaveCount(1);
  await expect(host.locator('[data-am-surface="content"]')).toHaveCount(1);
  expect(await root.evaluate(el=>el.isConnected&&el===document.querySelector('.app'))).toBe(true);
 }
 await expect(page.getByRole('button',{name:'Шаблоны интерфейса',exact:true})).toHaveCount(0);
});
