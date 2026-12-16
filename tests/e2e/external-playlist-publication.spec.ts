import {test,expect} from '@playwright/test';
import {createMockProfileState,mockApi} from './fixture';

test('verified admin can publish directly from a search tile only after explicit confirmation',async({page})=>{
 const profile={...createMockProfileState(),exists:true,revision:1,values:{'anyminus:real-playlists':'[]'}};
 const app=await mockApi(page,'accepted',false,undefined,undefined,profile);
 const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 const selected={id:'ym-7-8',title:'Зимние песни',ticket:'test-ticket-winter'};
 const publicId='22000000-0000-4000-8000-000000000002';
 let writes=0,previews=0;
 let published:{revision:number;playlists:Array<{id:string;title:string;trackIds:string[]}>;ownPublications:Array<{playlistId:string;publicId:string}>}={revision:1,playlists:[],ownPublications:[]};
 await page.route(/\/v1\/playlists\/published$/,async r=>{
  const req=r.request();
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  expect(req.headers().authorization).toBe('Bearer test-telegram-only');
  if(req.method()==='POST'){
   const data=req.postDataJSON();
   expect(data.action).toBe('publish');
   const own=JSON.parse(profile.values['anyminus:real-playlists'])[0];
   expect(own).toEqual({id:data.playlistId,name:selected.title,trackIds:['101']});
   writes++;
   published={revision:2,playlists:[{id:publicId,title:selected.title,trackIds:['101']}],ownPublications:[{playlistId:own.id,publicId}]};
  }
  return r.fulfill({json:published,headers:cors});
 });
 await page.route(/\/demo\/playlists\/external\/search\?/,r=>r.fulfill({json:{playlists:[selected]},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/check$/,r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers:cors}):r.fulfill({json:{status:'music',musicCount:2},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/preview$/,r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  previews++;
  return r.fulfill({json:{page:0,nextPage:null,musicCount:2,playlist:{id:selected.id,title:selected.title,trackIds:['101'],tracks:[{id:'101',title:'Готовая песня',artist:'Артист',ready:true},{id:'102',title:'Ещё не готова',artist:'Артист',ready:false}]}},headers:cors});
 });
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Зимние песни');
 const tile=page.getByRole('region',{name:'Подборки',exact:true});
 await tile.getByRole('button',{name:/Опубликовать для всех/}).click();
 const confirmation=page.getByRole('dialog',{name:'Опубликовать для всех',exact:true});
 await expect(confirmation).toBeVisible();
 await expect(confirmation).toContainText('На главной появятся готовые караоке: 1');
 expect(writes).toBe(0);
 expect(JSON.parse(profile.values['anyminus:real-playlists'])).toEqual([]);
 await confirmation.getByRole('button',{name:'Опубликовать для всех',exact:true}).click();
 await expect.poll(()=>writes).toBe(1);
 await expect(confirmation).toHaveCount(0);
 expect(previews).toBe(1);
 expect(app.enqueued).toBe(0);
});