import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

for(const hint of ['cached','verified'] as const)test('automatic lyrics preflight is separate from generation ('+hint+')',async({page})=>{
 await mockApi(page);
 const id='90909501',title='Lookup only song',artist='Lookup test artist';
 const track={providerTrackId:id,title,artist,durationMs:30000,providerLyricsFormat:'NONE'};
 let calls=0,writes=0,preflights=0;
 let releaseStatus=()=>{};
 const statusGate=new Promise<void>(resolve=>{releaseStatus=resolve});
 await page.route('**/demo/search?*',async route=>route.fulfill({json:{items:[hint==='cached'?track:{...track,providerLyricsFormat:undefined}],nextCursor:null}}));
 await page.route('**/demo/track-metadata/'+id+'*',async route=>{if(new URL(route.request().url()).searchParams.get('lyricsPreflight')==='1')preflights++;await route.fulfill({json:{...track,externalLyricsEligible:false,externalLyricsPreflight:'unavailable'}})});
 await page.route('**/demo/karaoke/status?*',async route=>{
  if(new URL(route.request().url()).searchParams.get('providerTrackId')!==id)return route.fallback();
  if(hint==='cached')await statusGate;
  await route.fulfill({json:{state:'none',providerTrackId:id}}).catch(()=>{});
 });
 await page.route('**/demo/lyrics-lookup/'+id,async route=>{
  calls++;
  await route.fulfill({json:{providerTrackId:id,lyricsLookupState:'candidate_found'}});
 });
 await page.route('**/demo/queue/**',async route=>{if(route.request().method()==='POST')writes++;await route.fallback()});
 try{
  await page.goto('/#/search');
  await page.getByRole('textbox',{name:'Поиск песни'}).fill(title);
  await page.getByRole('button',{name:title,exact:true}).click();
  await expect(page.getByRole('button',{name:'Найти текст',exact:true})).toHaveCount(0);
  releaseStatus();
  await expect.poll(()=>preflights).toBeGreaterThan(0);
  await expect(page.getByRole('button',{name:'Повторить проверку',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Создать караоке',exact:true})).toHaveCount(0);
  expect(calls).toBe(0);expect(writes).toBe(0);
 }finally{releaseStatus()}
});
