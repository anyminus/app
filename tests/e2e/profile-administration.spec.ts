import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

for(const role of ['guest','member','playlistAdmin','full'] as const){
 test(`profile administration groups exactly the separately authorized entries (${role})`,async({page})=>{
  await mockApi(page,role==='guest'?'guest':'accepted');
  let checked=0;
  await page.route(/\/v1\/(?:lyrics-review\/access|recording-story\/access|playlists\/published)$/,route=>{
   const req=route.request(),path=new URL(req.url()).pathname;
   const headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,OPTIONS'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   expect(req.method()).toBe('GET');
   expect(req.headers().authorization).toBe('Bearer test-telegram-only');
   checked++;
   if(path==='/v1/playlists/published'&&(role==='playlistAdmin'||role==='full')){
    return route.fulfill({json:{revision:1,playlists:[]},headers});
   }
   if(path==='/v1/recording-story/access'&&role==='full')return route.fulfill({json:{admin:true},headers});
   if(path==='/v1/lyrics-review/access'&&role==='full')return route.fulfill({json:{owner:true},headers});
   return route.fulfill({status:403,json:{error:'forbidden'},headers});
  });
  await page.goto('/#/profile');
  await expect(page.getByRole('heading',{name:'Профиль',exact:true})).toBeVisible();
  const ordinary=page.locator('.ds-profile-menu');
  await expect(ordinary.getByRole('button',{name:'Написать в поддержку'})).toBeVisible();
  await expect(ordinary.getByRole('button',{name:'Заявки на тексты'})).toBeVisible();
  if(role!=='guest'){
   await expect.poll(()=>checked).toBeGreaterThanOrEqual(3);
   await expect(ordinary.getByRole('button',{name:'Мои исправления текстов'})).toBeVisible();
  }
  const heading=page.getByRole('heading',{name:'Административные функции',exact:true});
  if(role==='member'||role==='guest'){
   await expect(heading).toHaveCount(0);
   await expect(page.getByRole('checkbox',{name:'Режим разработчика'})).toHaveCount(0);
   if(role==='guest')expect(checked).toBe(0);
   return;
  }
  const dev=page.getByRole('checkbox',{name:'Режим разработчика'});
  await expect(dev).toBeVisible();await expect(dev).not.toBeChecked();await expect(heading).toHaveCount(0);
  await dev.check();await expect(heading).toBeVisible();
  const area=page.locator('.ds-settings-group').filter({has:heading});
  await expect(area.getByRole('button',{name:'Подборки на главной',exact:true})).toBeVisible();
  await expect(area.getByRole('button',{name:'Соответствия треков',exact:true})).toBeVisible();
  await expect(area.getByRole('button',{name:'Проверка караоке',exact:true})).toHaveCount(role==='full'?1:0);
  await expect(area.getByRole('button',{name:'Шаблоны интерфейса',exact:true})).toHaveCount(role==='full'?1:0);
  await expect(area.getByRole('link',{name:'Архитектура проекта',exact:true})).toHaveCount(role==='full'?1:0);
  await expect(ordinary.getByRole('button',{name:'Подборки на главной',exact:true})).toHaveCount(0);
 });
}
