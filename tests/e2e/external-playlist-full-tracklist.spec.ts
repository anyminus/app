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
// A cold collection must not stop at the old 15-track search budget.
test('collection publishes lyric observations in order beyond the first fifteen',async({page})=>{
 await mockApi(page);
 const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 const item={id:'ym-12-34',title:'Прогрессивная подборка',ticket:'test-ticket-music'};
 const tracks=Array.from({length:17},(_,i)=>({id:String(901+i),title:'Строка '+(i+1),artist:'Исполнитель',ready:false}));
 await page.route(/\/demo\/playlists\/external\/search\?/,r=>r.fulfill({json:{playlists:[item]},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/check$/,r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers:cors}):r.fulfill({json:{status:'music',musicCount:17},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/resolve$/,r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers:cors}):r.fulfill({json:{...item,status:'music'},headers:cors}));
 await page.route(/\/demo\/playlists\/external\/preview$/,r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  const pageNumber=r.request().postDataJSON().page??0;
  return r.fulfill({json:{playlist:{id:item.id,title:item.title,trackIds:[],tracks:pageNumber===0?tracks.slice(0,16):tracks.slice(16)},page:pageNumber,nextPage:pageNumber===0?1:null,musicCount:17,unclassifiedCount:0},headers:cors});
 });
 let releaseSecond!:()=>void;
 const second=new Promise<void>(resolve=>{releaseSecond=resolve});
 const requested:string[]=[];
 await page.route(/\/demo\/track-metadata\/9\d\d(?:\?|$)/,async r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
  const url=new URL(r.request().url());
  expect(url.searchParams.get('lyricsStatus')).toBe('1');
  const id=url.pathname.split('/').at(-1)!;
  requested.push(id);
  if(id==='902')await second;
  return r.fulfill({json:{providerTrackId:id,providerLyricsFormat:'NONE'},headers:cors});
 });
 try{
  await page.goto('/#/search');
  await page.getByRole('textbox',{name:'Поиск песни'}).fill('Прогрессивная');
  await page.getByRole('region',{name:'Подборки',exact:true}).getByRole('button',{name:/^Прогрессивная подборка/}).click();
  const rows=page.getByRole('region',{name:'Песни плейлиста'}).locator('.track-row');
  await expect(rows).toHaveCount(16);
  await expect(rows.first()).toContainText('Текст отсутствует');
  await expect.poll(()=>[...requested]).toEqual(['901','902']);
  await expect(rows.nth(1)).not.toContainText('Текст отсутствует');
  await page.getByRole('button',{name:'Показать ещё песни'}).click();
  await expect(rows).toHaveCount(17);
  await expect(rows.last()).not.toContainText('Текст отсутствует');
  releaseSecond();
  await expect(rows.last()).toContainText('Текст отсутствует');
  expect(requested).toEqual(tracks.map(t=>t.id));
 }finally{releaseSecond()}
});
