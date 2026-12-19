import {test,expect} from '@playwright/test';
import {createMockProfileState,mockApi,mockFullAdminAccess} from './fixture';

const source={id:'ym-7-8',title:'Зимние песни',ticket:'test-ticket-winter'};
const publicId='22000000-0000-4000-8000-000000000002';
const playlistId='11000000-0000-4000-8000-000000000001';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const published={revision:2,playlists:[{id:publicId,title:source.title,trackIds:['101']}],ownPublications:[{playlistId,publicId,providerPlaylistId:source.id}]};
const payload={action:'publish-provider',providerPlaylistId:source.id};

test('one click publishes all 149 songs without requesting preview or saving a draft',async({page})=>{
 const longSource={...source,title:'Что слушали в 2010-х на Яндекс.Музыке'};
 await page.setViewportSize({width:320,height:844});
 const profile={...createMockProfileState(),exists:true,revision:1,values:{'anyminus:real-playlists':'[]'}};
 const app=await mockApi(page,'accepted',false,undefined,undefined,profile);
 let writes=0,previews=0,reads=0,checks=0;
 await page.route(/\/v1\/playlists\/published$/,r=>{
  const req=r.request();
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  if(req.method()==='GET'){reads++;return r.fulfill({json:{revision:1,playlists:[],ownPublications:[]},headers:cors})}
  expect(req.headers().authorization).toBe('Bearer test-telegram-only');
  expect(req.postDataJSON()).toEqual(payload);
  writes++;
  return r.fulfill({json:{...published,publication:{status:'published',providerPlaylistId:source.id,publicId,musicCount:149}},headers:cors});
 });
 await page.route(/\/demo\/playlists\/external\/search\?/,r=>r.fulfill({json:{playlists:[longSource]},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/check$/,r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers:cors}):(checks++,r.fulfill({json:{status:'music',musicCount:149},headers:cors})));
 await page.route(/\/demo\/playlists\/external\/preview$/,r=>{previews++;return r.fulfill({status:503,headers:cors})});
 await mockFullAdminAccess(page);
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Зимние песни');
 await expect(page.locator('.external-playlist-card').first()).toBeVisible();
 await expect(page.getByRole('button',{name:/Опубликовать для всех/})).toHaveCount(0);
 await page.getByRole('button',{name:'Профиль',exact:true}).last().click();
 await page.getByRole('switch',{name:'Режим разработчика'}).check();
 await page.getByRole('button',{name:'Поиск',exact:true}).last().click();
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Зимние песни');
 const tile=page.getByRole('region',{name:'Подборки',exact:true});
 const button=tile.getByRole('button',{name:/Опубликовать для всех/});
 await expect(button).toBeVisible();
 const card=tile.locator('.external-playlist-card');
 const title=card.locator('.collection-card-copy strong');
 await expect(title).toHaveText(longSource.title);
 for(const width of [320,390,540]){
  await page.setViewportSize({width,height:844});
  const geometry=await card.evaluate(el=>{
   const title=el.querySelector('strong')!, rect=title.getBoundingClientRect();
   const box=(selector:string)=>el.querySelector(selector)!.getBoundingClientRect();
   const open=box('.collection-card-open'),admin=box('.external-playlist-admin-action'),cover=box('.collection-card-cover-slot'),share=box('.external-playlist-share-action');
   return {fullTitle:getComputedStyle(title).webkitLineClamp==='none'&&title.scrollHeight<=title.clientHeight+1&&rect.top>=open.top&&rect.bottom<=open.bottom,clearAdmin:admin.bottom<=rect.top,fullWidth:rect.width/open.width>.8,backdrop:Math.abs(cover.width-open.width)<1&&Math.abs(cover.height-open.height)<1,clearShare:rect.bottom<=share.top};
  });
  expect(geometry).toEqual({fullTitle:true,clearAdmin:true,fullWidth:true,backdrop:true,clearShare:true});
 }
 const before=reads;
 await button.click();
 await expect(page.getByRole('button',{name:'Опубликовано',exact:true}).or(page.getByText('Опубликовано',{exact:true})).first()).toBeVisible();
 await expect(page.getByRole('dialog')).toHaveCount(0);
 expect(writes).toBe(1);
 expect(previews).toBe(0);
 expect(checks).toBe(0);
 expect(reads-before).toBe(0);
 expect(profile.values['anyminus:real-playlists']).toBe('[]');
 expect(app.enqueued).toBe(0);
});

test('open collection publishes on one click despite zero ready, and ambiguous POST reads receipt once',async({page})=>{
 const profile={...createMockProfileState(),exists:true,revision:1,values:{'anyminus:real-playlists':'[]'}};
 const app=await mockApi(page,'accepted',false,undefined,undefined,profile);
 let writes=0,previews=0,reads=0;
 await page.route(/\/v1\/playlists\/published$/,r=>{
  const req=r.request();
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  if(req.method()==='GET'){reads++;return r.fulfill({json:writes?published:{revision:1,playlists:[],ownPublications:[]},headers:cors})}
  expect(req.postDataJSON()).toEqual(payload);
  writes++;
  return r.fulfill({status:503,json:{error:'playlists_unavailable'},headers:cors});
 });
 await page.route(/\/demo\/playlists\/external\/search\?/,r=>r.fulfill({json:{playlists:[source]},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/check$/,r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers:cors}):r.fulfill({json:{status:'music',musicCount:149},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/resolve$/,r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers:cors}):r.fulfill({json:{...source,status:'music'},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/preview$/,r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  previews++;
  return r.fulfill({json:{page:0,nextPage:1,musicCount:149,playlist:{id:source.id,title:source.title,trackIds:[],tracks:[{id:'102',title:'Без готового караоке',artist:'Артист',ready:false}]}},headers:cors});
 });
 await mockFullAdminAccess(page);
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Зимние песни');
 await expect(page.locator('.external-playlist-card').first()).toBeVisible();
 await expect(page.getByRole('button',{name:/Опубликовать для всех/})).toHaveCount(0);
 await page.getByRole('button',{name:'Профиль',exact:true}).last().click();
 await page.getByRole('switch',{name:'Режим разработчика'}).check();
 await page.getByRole('button',{name:'Поиск',exact:true}).last().click();
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Зимние песни');
 await page.getByRole('region',{name:'Подборки',exact:true}).locator('.external-playlist-open').filter({hasText:source.title}).click();
 await expect(page).toHaveURL(/#\/collection\/external-ym-7-8$/);
 const button=page.getByRole('button',{name:'Опубликовать для всех',exact:true});
 await expect(button).toBeVisible();
 const before=reads;
 await button.click();
 await expect(page.getByRole('button',{name:'Опубликовано',exact:true}).or(page.getByText('Опубликовано',{exact:true})).first()).toBeVisible();
 await expect(page.getByRole('dialog')).toHaveCount(0);
 expect(writes).toBe(1);
 expect(previews).toBe(1);
 expect(reads-before).toBe(1);
 expect(profile.values['anyminus:real-playlists']).toBe('[]');
 expect(app.enqueued).toBe(0);
});
