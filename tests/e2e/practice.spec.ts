import {test,expect,type Page} from '@playwright/test';
import {mockApi} from './fixture';

function storyRole(page:Page,admin:boolean,onRequest?:()=>void){
 return page.route('**/v1/recording-story/access',async route=>{
  const req=route.request(),headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET, OPTIONS'};
  if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return}
  onRequest?.();
  expect(req.headers().authorization).toBe('Bearer test-telegram-only');
  await route.fulfill({json:{admin},headers});
 });
}

test('private profile practice is opt-in, shows only qualified locally stored progress, and can be cleared',async({page})=>{
 await mockApi(page,'accepted');
 await storyRole(page,true);
 await page.goto('/');
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 await page.evaluate(()=>location.hash='#/profile');
 const progress=page.getByRole('region',{name:'Мой прогресс'});
 await expect(progress.getByRole('button',{name:'Включить прогресс'})).toBeVisible();
 await expect(progress.getByText('Пока раздел видят только администраторы.',{exact:true})).toBeVisible();
 await progress.getByRole('button',{name:'Включить прогресс'}).click();
 const goal=progress.getByLabel('Цель на неделю, дней');
 await expect(goal).toHaveValue('4');
 await goal.selectOption('3');
 await expect(goal).toHaveValue('3');
 await page.reload();
 await expect(goal).toHaveValue('3');
 await expect(progress.getByRole('progressbar')).toHaveAttribute('value','0');
 await progress.getByRole('button',{name:'Отключить прогресс'}).click();
 await progress.getByRole('button',{name:'Удалить локальный прогресс'}).click();
 await expect(progress.getByRole('button',{name:'Включить прогресс'})).toBeVisible();
});

test('only a server-confirmed admin can see progress; a Telegram hint and prior opt-in are insufficient',async({page})=>{
 await mockApi(page,'accepted');
 await storyRole(page,false);
 await page.addInitScript(()=>{
  localStorage.setItem('anyminus:local-practice-v1:00000000-0000-4000-8000-000000000099',JSON.stringify({enabled:true,goal:3,events:[],earned:[]}));
  const sdk=Reflect.get(window,'Telegram')?.WebApp;if(sdk)sdk.initDataUnsafe={user:{id:42,is_admin:true,is_premium:true}};
 });
 const check=page.waitForResponse(r=>r.url().endsWith('/v1/recording-story/access')&&r.request().method()==='GET');
 await page.goto('/#/profile');
 expect((await check).status()).toBe(200);
 await expect(page.getByRole('heading',{name:'Профиль',exact:true})).toBeVisible();
 await expect(page.getByRole('region',{name:'Мой прогресс'})).toHaveCount(0);
});

test('guest progress is hidden and visiting the profile does not probe staff role',async({page})=>{
 let requests=0;
 await mockApi(page,'guest');
 await page.route('**/v1/recording-story/access',async route=>{requests++;await route.fulfill({json:{admin:true}});});
 await page.goto('/#/profile');
 await expect(page.getByRole('heading',{name:'Профиль',exact:true})).toBeVisible();
 await expect(page.getByRole('region',{name:'Мой прогресс'})).toHaveCount(0);
 expect(requests).toBe(0);
});
