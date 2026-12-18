import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

for(const outcome of ['found','not_found'] as const)test('automatic lyric preflight gates creation: '+outcome,async({page})=>{
 await mockApi(page);
 const id='90909501',title='Automatic lyrics song',artist='Lookup test artist';
 const track={providerTrackId:id,title,artist,durationMs:30000,providerLyricsFormat:'NONE'};
 let calls=0,writes=0,explicit=0;
 let release=()=>{};const gate=new Promise<void>(resolve=>{release=resolve});
 await page.route('**/demo/search?*',async route=>route.fulfill({json:{items:[track],nextCursor:null}}));
 await page.route('**/demo/track-metadata/'+id+'*',async route=>{
  if(new URL(route.request().url()).searchParams.get('lyricsPreflight')==='1'){calls++;await gate}
  await route.fulfill({json:{...track,externalLyricsEligible:outcome==='found',externalLyricsPreflight:outcome}}).catch(()=>{});
 });
 await page.route('**/demo/karaoke/status?*',async route=>{
  if(new URL(route.request().url()).searchParams.get('providerTrackId')!==id)return route.fallback();
  await route.fulfill({json:{state:'none',providerTrackId:id}});
 });
 await page.route('**/demo/lyrics-lookup/'+id,async route=>{explicit++;await route.fulfill({json:{providerTrackId:id,lyricsLookupState:'candidate_found'}})});
 await page.route('**/demo/karaoke',async route=>{if(route.request().method()==='POST')writes++;await route.fallback()});
 try{
  await page.goto('/#/search');
  await page.getByRole('textbox',{name:'Поиск песни'}).fill(title);
  await page.getByRole('button',{name:title,exact:true}).click();
  await expect.poll(()=>calls).toBe(1);
  await expect(page.getByRole('button',{name:'Создать караоке',exact:true})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Найти текст',exact:true})).toHaveCount(0);
  release();
  await expect(page.getByText(outcome==='found'?'Создание караоке доступно.':'Создание караоке для этой песни пока недоступно.',{exact:true})).toBeVisible();
  expect(explicit).toBe(0);expect(writes).toBe(0);
 }finally{release()}
});
