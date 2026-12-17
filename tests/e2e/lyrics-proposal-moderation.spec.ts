import {test,expect,type Page} from '@playwright/test';
import {mockApi} from './fixture';

const parent='00000000-0000-4000-8000-000000000022';
const proposal='00000000-0000-4000-8000-000000000033';
const pair='00000000-0000-4000-8000-000000000011';
const label='Мои исправления текстов';
async function setup(page:Page, mode:'success'|'conflict'|'invalid'|'notOwner'|'denied'|'asr'|'inactive'){
 await mockApi(page,'accepted');
 const owner=mode!=='notOwner';
 let reviewReads=0,writes=0,accepted=false,mediaReads=0;
 const cors=(origin:string|undefined)=>({'Access-Control-Allow-Origin':origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'});
 await page.route(/\/v1\/(?:lyrics-review\/access|playlists\/published)$/,route=>{
  const req=route.request(),headers=cors(req.headers().origin);
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(new URL(req.url()).pathname==='/v1/playlists/published')return route.fulfill({json:{revision:1,playlists:[]},headers});
  return route.fulfill(owner?{json:{owner:true},headers}:{status:403,json:{error:'forbidden'},headers});
 });
 await page.route('**/demo/lyrics-quality/**',route=>{
  const req=route.request(),url=new URL(req.url()),headers=cors(req.headers().origin);
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  expect(req.headers().authorization).toBe('Bearer test-telegram-only');
  if(url.pathname.endsWith('/my-proposals'))return route.fulfill({json:{items:[{id:proposal,trackId:'101',parentRevision:parent,proposalState:accepted?'accepted':'pending',active:accepted,createdAt:'2026-01-01T10:00:00Z'}]},headers});
  if(url.pathname.endsWith('/moderate')){
   writes++;
   expect(req.method()).toBe('POST');
   expect(req.postDataJSON()).toEqual({generatedResultId:proposal,parentReviewVersion:7,accept:true,reason:''});
   if(mode==='conflict')return route.fulfill({status:409,json:{error:'revision_conflict'},headers});
   accepted=true;return route.fulfill({json:{accepted:true},headers});
  }
  if(url.pathname.endsWith('/media')){
   mediaReads++;
   expect(url.searchParams.get('revision')).toBe(parent);
   expect(url.searchParams.get('role')).toBe('vocals');
   return route.fulfill({body:Buffer.from([0xff,0xfb,0x90,0x64]),contentType:'audio/mpeg',headers});
  }
  if(url.pathname.endsWith('/review')){
   reviewReads++;
   expect(req.method()).toBe('GET');
   if(mode==='denied')return route.fulfill({status:403,json:{error:'forbidden'},headers});
   const id=url.searchParams.get('revision'),draft=id===proposal;
   expect(id).toBe(draft?proposal:parent);
   return route.fulfill({json:{
    title:'Песня для проверки',artist:'Исполнитель',
    revision:{id,trackId:draft&&mode==='invalid'?'999':'101',pairId:pair,parentRevision:draft?parent:null,
     proposalState:draft?(accepted?'accepted':'pending'):null,version:draft?1:7,durationMs:8000,active:draft?accepted:!accepted&&mode!=='inactive',textOrigin:draft&&mode==='asr'?'asr':'sdk'},
    lyrics:{format:'LRC',state:'available',lines:[{text:draft?'Исправленная строка':'Текущая строка',startMs:draft?1250:1500}]}
   },headers});
  }
  return route.fulfill({status:500,headers});
 });
 await page.goto('/#/profile');
 await page.getByRole('checkbox',{name:'Режим разработчика'}).check();
 await page.getByRole('button',{name:label,exact:true}).click();
 await expect(page.getByRole('dialog',{name:label,exact:true})).toBeVisible();
 return {reviewReads:()=>reviewReads,writes:()=>writes,mediaReads:()=>mediaReads};
}

test('only the confirmed owner compares exact versions and publishes after a separate confirmation',async({page})=>{
 const reads=await setup(page,'success');
 const item=page.getByRole('button',{name:'Проверить исправление'});
 await item.click();
 const sheet=page.getByRole('dialog',{name:'Проверка исправления'});
 await expect(sheet.getByText('Исправленная строка',{exact:true})).toBeVisible();
 await expect(sheet.getByText('0:01.25',{exact:true})).toBeVisible();
 await sheet.getByRole('button',{name:'Текущая версия',exact:true}).click();
 await expect(sheet.getByText('Текущая строка',{exact:true})).toBeVisible();
 await expect(sheet.getByText('0:01.50',{exact:true})).toBeVisible();
 expect(reads.reviewReads()).toBe(2);expect(reads.mediaReads()).toBe(0);
 await sheet.getByRole('button',{name:'Загрузить вокал'}).click();
 await expect(sheet.locator('audio')).toHaveAttribute('src',/^blob:/);
 expect(reads.mediaReads()).toBe(1);
 await sheet.getByRole('button',{name:'Принять и опубликовать'}).click();
 await expect(sheet.getByText('Исправление заменит текущий текст и таймкоды у всех пользователей.')).toBeVisible();
 expect(reads.writes()).toBe(0);
 await sheet.getByRole('button',{name:'Отмена'}).click();
 expect(reads.writes()).toBe(0);
 await sheet.getByRole('button',{name:'Принять и опубликовать'}).click();
 await sheet.getByRole('button',{name:'Подтвердить публикацию'}).click();
 await expect(sheet.getByText('Исправление принято и активно.')).toBeVisible();
 expect(reads.writes()).toBe(1);expect(reads.reviewReads()).toBe(3);
 await sheet.getByRole('button',{name:'Назад',exact:true}).click();
 await expect(page.getByRole('dialog',{name:label,exact:true}).getByText('Принято · активная версия',{exact:false})).toBeVisible();
});

test('a stale version is reread without retrying its moderation write',async({page})=>{
 const reads=await setup(page,'conflict');
 await page.getByRole('button',{name:'Проверить исправление'}).click();
 await page.getByRole('button',{name:'Принять и опубликовать'}).click();
 await page.getByRole('button',{name:'Подтвердить публикацию'}).click();
 await expect(page.getByRole('alert').getByText(/Версия изменилась/)).toBeVisible();
 expect(reads.writes()).toBe(1);expect(reads.reviewReads()).toBe(3);
 await expect(page.getByRole('button',{name:'Принять и опубликовать'})).toHaveCount(0);
 await page.getByRole('button',{name:'Обновить статус'}).click();
 await expect(page.getByRole('button',{name:'Принять и опубликовать'})).toBeVisible();
 expect(reads.writes()).toBe(1);expect(reads.reviewReads()).toBe(5);
});

test('a playlist administrator without owner proof only sees personal history',async({page})=>{
 const reads=await setup(page,'notOwner');
 await expect(page.getByRole('dialog',{name:label}).getByRole('button',{name:'Открыть',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Проверить исправление'})).toHaveCount(0);
 expect(reads.reviewReads()).toBe(0);expect(reads.writes()).toBe(0);
});

for(const mode of ['invalid','denied'] as const){
 test('missing exact protected review never enables moderation: '+mode,async({page})=>{
  const reads=await setup(page,mode);
  await page.getByRole('button',{name:'Проверить исправление'}).click();
  await expect(page.getByRole('dialog',{name:'Проверка исправления'}).getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button',{name:'Принять и опубликовать'})).toHaveCount(0);
  expect(reads.writes()).toBe(0);expect(reads.mediaReads()).toBe(0);
 });
}

for(const mode of ['asr','inactive'] as const){
 test('explains why a visible draft cannot be published: '+mode,async({page})=>{
  const reads=await setup(page,mode);
  await page.getByRole('button',{name:'Проверить исправление'}).click();
  const sheet=page.getByRole('dialog',{name:'Проверка исправления'});
  await expect(sheet.getByText(mode==='asr'?/нужен подтверждённый текст/:/Исходная версия больше не активна/)).toBeVisible();
  await expect(sheet.getByRole('button',{name:'Принять и опубликовать'})).toHaveCount(0);
  expect(reads.writes()).toBe(0);
 });
}
