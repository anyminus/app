import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

for(const outcome of ['found','not_found'] as const)test('automatic lyric preflight gates creation: '+outcome,async({page})=>{
 await mockApi(page,'accepted');
 const headers={'Access-Control-Allow-Origin':'*'};
 const id='90909501',title='Automatic lyrics song',artist='Lookup test artist';
 const track={providerTrackId:id,title,artist,durationMs:30000,providerLyricsFormat:'NONE'};
 let calls=0,writes=0,explicit=0;
 let release=()=>{};const gate=new Promise<void>(resolve=>{release=resolve});
 await page.route('**/demo/search?*',async route=>route.request().method()==='OPTIONS'?route.fallback():route.fulfill({json:{items:[track],nextCursor:null},headers}));
 await page.route('**/demo/track-metadata/'+id+'*',async route=>{
  if(route.request().method()==='OPTIONS')return route.fallback();
  if(new URL(route.request().url()).searchParams.get('lyricsPreflight')==='1'){calls++;await gate}
  await route.fulfill({json:{...track,externalLyricsEligible:outcome==='found',externalLyricsPreflight:outcome},headers}).catch(()=>{});
 });
 await page.route('**/demo/karaoke/status?*',async route=>{
  if(route.request().method()==='OPTIONS'||new URL(route.request().url()).searchParams.get('providerTrackId')!==id)return route.fallback();
  await route.fulfill({json:{state:'none',providerTrackId:id},headers});
 });
 await page.route('**/demo/lyrics-lookup/'+id,async route=>{explicit++;await route.fulfill({json:{providerTrackId:id,lyricsLookupState:'candidate_found'}})});
 await page.route('**/demo/karaoke',async route=>{if(route.request().method()==='POST')writes++;await route.fallback()});
 try{
  await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
  await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();
  await page.getByRole('textbox',{name:'Поиск песни'}).fill(title);
  await page.getByRole('button',{name:title,exact:true}).click();
  await expect.poll(()=>calls).toBe(1);
  await expect(page.getByRole('button',{name:'Создать караоке',exact:true})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Найти текст',exact:true})).toHaveCount(0);
  release();
  await expect(page.getByText(outcome==='found'?'Создание караоке доступно.':'Создание караоке для этой песни пока недоступно.',{exact:true})).toBeVisible();
  if(outcome==='found')await expect(page.getByRole('button',{name:'Создать караоке',exact:true})).toBeEnabled();else await expect(page.getByRole('button',{name:'Создать караоке',exact:true})).toBeDisabled();
  expect(explicit).toBe(0);expect(writes).toBe(0);
 }finally{release()}
});
