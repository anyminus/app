import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

test('incomplete collection preview never becomes a fake song title and real detail restores every row',async({page})=>{
 await mockApi(page);
 const id='22000000-0000-4000-8000-000000000002',playlist={id,title:'Подборка с песнями',trackIds:['801'],musicCount:2,complete:true};
 const headers={'Access-Control-Allow-Origin':'*'};
 let release!:()=>void,previewSeen!:()=>void;
 const detail=new Promise<void>(resolve=>{release=resolve}),preview=new Promise<void>(resolve=>{previewSeen=resolve});
 const items=[{providerTrackId:'801',title:'Офицеры',artist:'Олег Газманов',providerLyricsFormat:'TEXT'},{providerTrackId:'802',title:'Комбат',artist:'Любэ',providerLyricsFormat:'TEXT'}];
 await page.route(/\\/demo\\/playlists\\/public$/,route=>route.fulfill({headers,json:{playlists:[playlist]}}));
 await page.route(/\\/demo\\/playlists\\/public\\/[^/]+\\/tracks\\?/,async route=>{
  const fast=new URL(route.request().url()).searchParams.get('preview')==='1';
  if(fast){await route.fulfill({headers,json:{playlist,page:0,nextPage:null,sourceCount:2,readyCount:0,preview:true,items:[{...items[0],title:''},items[1]]}});previewSeen();return;}
  await detail;return route.fulfill({headers,json:{playlist,page:0,nextPage:null,sourceCount:2,readyCount:0,items}});
 });
 try{
  await page.goto('/#/public-playlist/'+id);await preview;
  const list=page.getByRole('region',{name:'Песни плейлиста'});
  await expect(page.getByRole('heading',{name:playlist.title,exact:true})).toBeVisible();
  await expect(list.locator('.track-row')).toHaveCount(0);
  await expect(page.getByText('Метаданные песни недоступны',{exact:true})).toHaveCount(0);
  release();
  await expect(list.locator('.track-row')).toHaveCount(2);
  await expect(list.getByRole('button',{name:'Офицеры',exact:true})).toBeVisible();
  await expect(list.getByRole('button',{name:'Комбат',exact:true})).toBeVisible();
  await expect(list.getByRole('link',{name:'Любэ',exact:true})).toBeVisible();
 }finally{release()}
});
