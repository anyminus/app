import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';
const panelName='Админ-панель';
const panelUrl='https://anyminus.github.io/app/panel/';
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
test('administrator profile links are hidden from guests',async({page})=>{
 await mockApi(page,'guest');
 await page.addInitScript(()=>localStorage.setItem('anyminus:interface-template-v1','unregistered-template'));
 await page.goto('/#/profile');
 await expect(page.getByRole('button',{name:'Войти через Telegram',exact:true})).toBeVisible();
 await expect(page.getByText('Архитектура проекта',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('link',{name:panelName,exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Шаблоны интерфейса',exact:true})).toHaveCount(0);
 await expect(page.locator('.app')).toHaveAttribute('data-interface-template','default');
});
for(const admin of [false,true]){
 test('administrator profile links follow server permission: '+admin,async({page})=>{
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
  const panel=page.getByRole('link',{name:panelName,exact:true});
  const picker=page.getByRole('button',{name:'Шаблоны интерфейса',exact:true});
  await expect(page.locator('.app')).toHaveAttribute('data-interface-template','default');
  if(admin){
   await expect(link).toBeVisible();await expect(picker).toBeVisible();
   await expect(panel).toBeVisible();
   await expect(panel).toHaveAttribute('href',panelUrl);
   await expect(panel).toHaveAttribute('target','_blank');
   await expect(panel).toHaveAttribute('rel','noopener noreferrer');
   expect(await panel.evaluate(el=>el.nextElementSibling?.getAttribute('href'))).toBe('https://anyminus.github.io/app/architecture/');
   await expect(picker).toHaveAttribute('aria-description','default');
   await picker.click();
   const dialog=page.getByRole('dialog',{name:'Шаблоны интерфейса',exact:true});
   const baseline=dialog.getByRole('button',{name:'default',exact:true});
   await expect(dialog).toBeVisible();
   await expect(dialog.locator('button[aria-pressed]')).toHaveCount(1);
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
   await expect(panel).toHaveCount(0);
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
 await expect(page.getByRole('link',{name:panelName,exact:true})).toHaveCount(0);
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

test('administrator profile link is not inherited after signing in as another account',async({page})=>{
 await mockApi(page,'accepted');
 let switched=false;let secondRoleResponse: (()=>void)|undefined;
 const cors=(origin:string)=>({'Access-Control-Allow-Origin':origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'GET, POST, OPTIONS'});
 await page.route('**/v1/auth/telegram',async route=>{
  const headers=cors(route.request().headers().origin);
  if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
  await route.fulfill({json:{accessToken:switched?'second-profile-token':'first-profile-token',expiresIn:300,tokenType:'Bearer'},headers});
 });
 await page.route('**/v1/recording-story/access',async route=>{
  const request=route.request(),headers=cors(request.headers().origin);
  if(request.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
  const token=request.headers().authorization;
  if(token==='Bearer second-profile-token')await new Promise<void>(resolve=>{secondRoleResponse=resolve;});
  await route.fulfill({json:{admin:token==='Bearer first-profile-token'},headers});
 });
 await page.goto('/#/profile');
 const panel=page.getByRole('link',{name:panelName,exact:true});
 await expect(panel).toBeVisible();
 await page.getByRole('button',{name:'Выйти из аккаунта',exact:true}).click();
 await page.getByRole('dialog',{name:'Выйти из аккаунта'}).getByRole('button',{name:'Выйти',exact:true}).click();
 await expect(panel).toHaveCount(0);
 switched=true;
 // A fresh Mini App launch belongs to another account, not the logged-out one.
 await page.evaluate(()=>{
  const app=Reflect.get(window,'Telegram').WebApp;
  app.initData='user='+encodeURIComponent(JSON.stringify({id:43,first_name:'Second Test'}))+'&hash=second-test-only';
 });
 await page.getByRole('button',{name:'Повторить',exact:true}).click();
 try{
  await expect.poll(()=>typeof secondRoleResponse).toBe('function');
  await expect(panel).toHaveCount(0);
 }finally{secondRoleResponse?.();}
 await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await expect(panel).toHaveCount(0);
});
