import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

test('guest sees fast external candidate list, spoken results drop, and verified music previews without a write',async({page})=>{
 const state=await mockApi(page);
 const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 const music={id:'ym-12-34',title:'Новогодние песни',ticket:'test-ticket-music'};
 const spoken={id:'ym-12-35',title:'Праздничные аудиокниги',ticket:'test-ticket-spoken'};
 let requests=0, release:()=>void=()=>{};
 const held=new Promise<void>(resolve=>{release=resolve});
 await page.route(/\/demo\/playlists\/external\/search\?/,route=>{
  expect(route.request().headers().authorization).toBeUndefined();
  return route.fulfill({json:{playlists:[music,spoken]},headers:cors});
 });
 await page.route(/\/demo\/playlists\/external\/check$/,async route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  expect(route.request().headers().authorization).toBeUndefined();
  await held;
  const {ticket}=route.request().postDataJSON(); requests++;
  return route.fulfill({json:ticket===music.ticket?{status:'music',musicCount:1}:{status:'not_music'},headers:cors});
 });
 await page.route(/\/demo\/playlists\/external\/preview$/,route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  expect(route.request().postDataJSON()).toEqual({ticket:music.ticket});
  return route.fulfill({json:{playlist:{id:music.id,title:music.title,trackIds:['101']},musicCount:1},headers:cors});
 });
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Новогодние');
 const rail=page.getByRole('region',{name:'Плейлисты из Яндекс Музыки',exact:true});
 await expect(rail.getByText(music.title,{exact:true})).toBeVisible();
 await expect(rail.getByText(spoken.title,{exact:true})).toBeVisible();
 expect(requests).toBe(0);
 release();
 await expect(rail.getByText(spoken.title,{exact:true})).toHaveCount(0);
 await rail.getByRole('button',{name:/Новогодние песни/}).click();
 await expect(page.getByText('Test song one',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Подготовить к публикации',exact:true})).toHaveCount(0);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus:real-playlists')||'[]'))).toEqual([]);
 expect(state.enqueued).toBe(0);
});
