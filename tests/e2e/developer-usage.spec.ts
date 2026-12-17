import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

test('developer mode reveals collection views and karaoke starts only, refreshing from acknowledged events',async({page})=>{
 await mockApi(page,'accepted');
 const publicId='22000000-0000-4000-8000-000000000002',externalId='ym-7-8';
 const playlist={id:publicId,title:'Тестовая подборка',trackIds:['101']};
 const external={id:externalId,title:'Внешняя подборка',ticket:'test-ticket',status:'music'};
 let collectionCount=12,karaokeCount=41;
 const seen=new Set<string>(),readKinds:string[]=[];
 const cors=(origin?:string)=>({'Access-Control-Allow-Origin':origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'});
 await page.route(/\/v1\/recording-story\/access$/,r=>r.fulfill(r.request().method()==='OPTIONS'?{status:204,headers:cors(r.request().headers().origin)}:{json:{admin:true},headers:cors(r.request().headers().origin)}));
 await page.route(/\/demo\/playlists\/public$/,r=>r.fulfill({json:{playlists:[playlist]},headers:cors(r.request().headers().origin)}));
 await page.route(/\/demo\/playlists\/external\/resolve$/,r=>r.fulfill(r.request().method()==='OPTIONS'?{status:204,headers:cors(r.request().headers().origin)}:{json:external,headers:cors(r.request().headers().origin)}));
 await page.route(/\/demo\/playlists\/external\/preview$/,r=>r.fulfill(r.request().method()==='OPTIONS'?{status:204,headers:cors(r.request().headers().origin)}:{json:{page:0,nextPage:null,playlist:{id:externalId,title:external.title,trackIds:['101'],tracks:[{id:'101',title:'Test song one',artist:'Test artist',ready:true,karaokeStatus:{state:'ready',pairOperationId:'00000000-0000-4000-8000-000000000001',karaokeAvailable:true}}]}},headers:cors(r.request().headers().origin)}));
 await page.route(/\/demo\/playlists\/open$/,r=>{
  const headers=cors(r.request().headers().origin);
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
  const body=r.request().postDataJSON();expect([publicId,externalId]).toContain(body.id);
  if(!seen.has(body.eventId)){seen.add(body.eventId);collectionCount++}
  return r.fulfill({json:{recorded:true},headers});
 });
 await page.route(/\/v1\/analytics\/events$/,r=>{
  const headers=cors(r.request().headers().origin);
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
  for(const event of r.request().postDataJSON().events){
   if(event.kind==='start'&&event.mode==='karaoke'&&!seen.has(event.playbackId)){seen.add(event.playbackId);karaokeCount++}
  }
  return r.fulfill({json:{accepted:true},headers});
 });
 await page.route(/\/v1\/developer\/usage-count\?/,r=>{
  const headers=cors(r.request().headers().origin);
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
  expect(r.request().headers().authorization).toBe('Bearer test-telegram-only');
  const q=new URL(r.request().url()).searchParams;
  const kind=q.get('kind');readKinds.push(kind??'');
  if(kind==='collection'){expect([publicId,externalId]).toContain(q.get('id'));return r.fulfill({json:{count:String(collectionCount)},headers})}
  expect(kind).toBe('karaoke');expect(q.get('id')).toBe('101');
  return r.fulfill({json:{count:String(karaokeCount)},headers});
 });
 await page.goto('/#/profile');
 const toggle=page.getByLabel('Режим разработчика',{exact:true});await expect(toggle).toBeVisible();await expect(toggle).not.toBeChecked();
 await page.goto('/#/public-playlist/'+publicId);
 await expect(page.getByRole('heading',{name:playlist.title})).toBeVisible();
 await expect.poll(()=>collectionCount).toBe(13);
 await expect(page.locator('[data-usage-kind]')).toHaveCount(0);expect(readKinds).toHaveLength(0);
 await page.goto('/#/profile');await toggle.check();
 await page.goto('/#/public-playlist/'+publicId);
 await expect(page.locator('.playlist-profile [data-usage-kind="collection"]')).toHaveText('Просмотров: 14');
 await page.goto('/#/collection/external-'+externalId);
 await expect(page.locator('.playlist-profile [data-usage-kind="collection"]')).toHaveText('Просмотров: 15');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('region',{name:'Плеер караоке'})).toBeVisible();
 await expect(page.locator('.karaoke-dock [data-usage-kind="karaoke"]')).toHaveText('Запусков караоке: 42',{timeout:15000});
 const pause=page.getByRole('button',{name:'Пауза',exact:true});
 await pause.click();await page.getByRole('button',{name:'Воспроизвести',exact:true}).click();
 await expect(page.locator('[data-usage-kind="karaoke"]')).toHaveText('Запусков караоке: 42');
 await page.goto('/#/profile');await toggle.uncheck();
 const before=readKinds.length;
 await page.goto('/#/public-playlist/'+publicId);
 await expect(page.getByRole('heading',{name:playlist.title})).toBeVisible();
 await expect.poll(()=>collectionCount).toBe(16);
 await expect(page.locator('[data-usage-kind]')).toHaveCount(0);expect(readKinds).toHaveLength(before);
});
