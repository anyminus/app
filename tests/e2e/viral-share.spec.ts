import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

test('home app share uses the server-issued Telegram link and exposes the attribution notice',async({page})=>{
 await mockApi(page,'accepted');
 const code='0123456789abcdef0123456789abcdef';
 const url='https://t.me/anyminusbot?startapp=sh1_'+code;
 const requests:unknown[]=[];
 await page.route(/^https:\/\/[^/]+\/v1\/share\/prepare$/,async route=>{
  const req=route.request(),headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return}
  requests.push(req.postDataJSON());
  await route.fulfill({status:200,json:{code,url,messageId:null,expiresAt:null},headers});
 });
 await page.goto('/#/profile');
 await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.getByRole('button',{name:'Главная',exact:true}).click();
 await page.getByRole('button',{name:'Поделиться приложением',exact:true}).click();
 const sheet=page.getByRole('dialog',{name:'Поделиться приложением'});
 await expect(sheet.getByRole('textbox',{name:'Ссылка для отправки'})).toHaveValue(url);
 await expect(sheet.getByText('Код приглашения в ссылке позволяет учесть, кто пригласил пользователя.')).toBeVisible();
 expect(requests).toHaveLength(1);
 expect(requests[0]).toMatchObject({placement:'home',locale:'ru',trackId:null});
 await sheet.getByRole('button',{name:'Закрыть',exact:true}).click();
 await expect(sheet).toHaveCount(0);
});

test('guest share exposes an ordinary link without inventing an attributed invitation',async({page})=>{
 await mockApi(page,'guest');
 await page.goto('/#/home');
 await page.getByRole('button',{name:'Поделиться приложением',exact:true}).click();
 const sheet=page.getByRole('dialog',{name:'Поделиться приложением'});
 await expect(sheet.getByRole('textbox',{name:'Ссылка для отправки'})).toHaveValue('https://t.me/anyminusbot?startapp');
 await expect(sheet.getByText('Обычная ссылка без статистики приглашений.')).toBeVisible();
});

test('guest shares a public playlist snapshot without exposing private collection identity',async({page})=>{
 await mockApi(page,'guest');
 await page.addInitScript(()=>{localStorage.setItem('anyminus:real-playlists',JSON.stringify([{id:'private-list-identity',name:'Private name',trackIds:['101','102']}]))});
 await page.goto('/#/collection/private-list-identity');
 await page.getByRole('button',{name:'Поделиться подборкой'}).click();
 const sheet=page.getByRole('dialog',{name:'Поделиться подборкой'});
 const field=sheet.getByRole('textbox',{name:'Ссылка для отправки'});
 await expect(field).toHaveValue(/^https:\/\/t\.me\/anyminusbot\?startapp=am1_/);
 const url=new URL(await field.inputValue()),payload=url.searchParams.get('startapp')!;
 expect(JSON.parse(Buffer.from(payload.slice(4),'base64url').toString('utf8'))).toEqual(['p',['101','102']]);
 await sheet.getByRole('button',{name:'Закрыть',exact:true}).click();
 await page.goto('/#/shared-playlist/'+payload);
 await expect(page.getByText('Общая подборка',{exact:true})).toBeVisible();
 await expect(page.getByText('Private name',{exact:true})).toHaveCount(0);
});
