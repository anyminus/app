import { expect, test } from '@playwright/test';
import { mockApi } from './fixture';

test('guest visit reporting requires opt-in and one durable receipt per installation',async({page})=>{
 await mockApi(page);
 const attempts:{authorization:string|undefined;body:unknown}[]=[];
 await page.route(/^https:\/\/[^/]+\/v1\/guest\/first-visit$/,async r=>{
  const req=r.request(),headers={
   'Access-Control-Allow-Origin':'http://127.0.0.1:4173',
   'Access-Control-Allow-Headers':'content-type, authorization',
   'Access-Control-Allow-Methods':'POST, OPTIONS',
  };
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
  attempts.push({authorization:(await req.allHeaders()).authorization,body:req.postDataJSON()});
  return r.fulfill({json:{accepted:true},headers});
 });
 await page.goto('/');
 const privacy=async()=>{
  await page.getByLabel('Навигация',{exact:true}).getByRole('button',{name:'Профиль',exact:true}).click();
  await page.getByRole('button',{name:'Конфиденциальность и приглашения',exact:true}).click();
 };
 const optedIn=page.getByRole('button',{name:'Отключить учёт визита',exact:true}), optIn=page.getByRole('button',{name:'Разрешить учёт визита',exact:true});
 const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus:guest-visit-consent-v1')||'null'));
 await privacy();
 if(process.env.VITE_GUEST_VISIT_NOTICES_ENABLED!=='true'){
  await expect(optIn).toHaveCount(0);
  expect(await stored()).toBeNull();
  expect(attempts).toHaveLength(0);
  return;
 }
 await expect(optIn).toBeVisible();
 expect(await stored()).toBeNull();
 expect(attempts).toHaveLength(0);
 await optIn.click();
 await expect.poll(stored).toMatchObject({allowed:true,accepted:true});
 expect(attempts).toEqual([{authorization:'Bearer test-only',body:{installationId:expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)}}]);
 await page.reload();
 await privacy();
 await expect(optedIn).toBeVisible();
 expect(attempts).toHaveLength(1);
 await optedIn.click();
 await expect(optIn).toBeVisible();
 expect(await stored()).toBeNull();
 expect(attempts).toHaveLength(1);
});
