import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

test('external playlist shows all 83 songs in order while only two are karaoke-ready',async({page})=>{
 const state=await mockApi(page);
 const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 const item={id:'ym-12-34',title:'Хиты Нового года',ticket:'test-ticket-music'};
 const tracks=Array.from({length:83},(_,i)=>({id:String(101+i),title:'Песня из источника '+(i+1),artist:'Исполнитель',ready:i===0||i===82,karaokeStatus:i===0||i===82?{state:'ready',pairOperationId:i===0?'33000000-0000-4000-8000-000000000003':'33000000-0000-4000-8000-000000000005',karaokeAvailable:true}:undefined,providerLyricsFormat:'TEXT'}));
 await page.route(/\/demo\/playlists\/external\/search\?/,route=>route.fulfill({json:{playlists:[item]},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/check$/,route=>route.request().method()==='OPTIONS'?route.fulfill({status:204,headers:cors}):route.fulfill({json:{status:'music',musicCount:83},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/resolve$/,r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers:cors}):r.fulfill({json:{...item,status:'music'},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/preview$/,route=>route.request().method()==='OPTIONS'?route.fulfill({status:204,headers:cors}):route.fulfill({json:{playlist:{id:item.id,title:item.title,trackIds:['101','183'],tracks},page:0,nextPage:null,musicCount:83,unclassifiedCount:0},headers:cors}));
 await page.goto('/#/search');
 await page.getByRole('textbox',{name:'Поиск песни'}).fill('Новогодние');
 const rail=page.getByRole('region',{name:'Подборки',exact:true});
 await expect(rail.getByRole('button',{name:/^Хиты Нового года/})).toBeVisible();
 await rail.getByRole('button',{name:/^Хиты Нового года/}).click();
 await expect(page.getByText('В источнике: 83 · Готово к караоке: 2',{exact:true})).toBeVisible();
 const list=page.getByRole('region',{name:'Песни плейлиста'});
 await expect(list.locator('.track-row')).toHaveCount(83);
 await expect(list.locator('.track-row').nth(1)).toContainText('Песня из источника 2');
 await expect(list.locator('.track-row').nth(81)).toContainText('Песня из источника 82');
 await expect(list.getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(81);
 await expect(list.getByRole('button',{name:/^Слушать оригинал:/})).toHaveCount(81);
 await expect(list.getByText('Караоке пока не готово',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Опубликовать для всех',exact:true})).toHaveCount(0);
 expect(state.enqueued).toBe(0);
});