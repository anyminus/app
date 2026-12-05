import {test,expect} from '@playwright/test';
import {mockApi,pair} from './fixture';
test('ordinary synced song can report karaoke to the support bot with explicit consent',async({page})=>{
 await mockApi(page,'accepted');let posts=0;
 await page.route(/\/demo\/karaoke\/feedback$/,async route=>{
  const req=route.request();
  const headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  posts++;expect(req.headers().authorization).toBeTruthy();
  const data=req.postDataJSON();
  expect(data).toMatchObject({trackId:'101',pairId:pair,rating:2,reasons:['text_behind'],comment:'Test report',positionMs:null});
  expect(data.idempotencyKey).toMatch(/^[a-f0-9-]{36}$/);
  return route.fulfill({headers,json:{accepted:true,number:42}});
 });
 await page.setViewportSize({width:320,height:844});await page.goto('/#/track/101');
 const entry=page.locator('.karaoke-header').getByRole('button',{name:'Сообщить о проблеме караоке',exact:true});
 await expect(entry).toBeVisible();const box=(await entry.boundingBox())!;expect(box.width).toBeGreaterThanOrEqual(44);expect(box.x+box.width).toBeLessThanOrEqual(320);
 await entry.click();
 const report=page.getByRole('dialog',{name:'Сообщить о проблеме караоке',exact:true});
 await expect(report).toBeVisible();expect(posts).toBe(0);
 await expect(report.getByText('Обращение увидят сотрудники поддержки AnyMinus в Telegram.')).toBeVisible();
 await expect(report.getByRole('checkbox',{name:/Приложить позицию песни/})).not.toBeChecked();
 await report.getByRole('radio',{name:'2 ★',exact:true}).check();
 await report.getByRole('checkbox',{name:'Текст отстаёт от музыки',exact:true}).check();
 await report.getByRole('textbox',{name:'Комментарий'}).fill('Test report');
 await report.getByRole('button',{name:'Отправить в поддержку',exact:true}).click();
 await expect(report.getByRole('status')).toHaveText('Обращение отправлено в поддержку: #42');
 expect(posts).toBe(1);
});
