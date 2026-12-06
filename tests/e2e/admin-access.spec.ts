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
 await page.goto('/#/profile');
 await expect(page.getByRole('button',{name:'Войти через Telegram',exact:true})).toBeVisible();
 await expect(page.getByText('Архитектура проекта',{exact:true})).toHaveCount(0);
});
for(const admin of [false,true]){
 test('architecture profile link follows server admin permission: '+admin,async({page})=>{
  await mockApi(page,'accepted');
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
  if(admin)await expect(link).toBeVisible();else await expect(link).toHaveCount(0);
 });
}
