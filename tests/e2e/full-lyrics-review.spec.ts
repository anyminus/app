import {test,expect} from '@playwright/test';
import {mockApi,pair} from './fixture';
const revision='22222222-2222-4222-8222-222222222222';
for(const action of ['publish','rework'] as const)test('the standard private player can confirm an exact '+action+' decision',async({page})=>{
 await page.addInitScript((carPlay)=>{
  localStorage.setItem('anyminus:karaoke-autoplay-v1','true');
  if(carPlay){
   localStorage.setItem('anyminus:audio-output-mode','auto');
   Reflect.set(window,'__reviewCarPlay',false);
   Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{configurable:true,value:async()=>Reflect.get(window,'__reviewCarPlay')?[{kind:'audiooutput',label:'CarPlay Test Fixture',deviceId:'fixture-output',groupId:'fixture-group'}]:[]});
  }
 },action==='publish');
 const demo=await mockApi(page,'accepted');
 let recommendationReads=0;
 await page.route(/\/v1\/karaoke\/recommendations(?:\?|$)/,r=>{recommendationReads++;return r.abort()});
 let decision:unknown,clip=0,done=false,prepared=action==='rework',prepareCalls=0;
 await page.route('**/v1/lyrics-review/**',async route=>{
  const request=route.request(),headers={'access-control-allow-origin':request.headers().origin||'http://127.0.0.1:4173','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  expect(request.headers().authorization).toBe('Bearer test-telegram-only');
  const endpoint=new URL(request.url()).pathname.split('/').pop();
  if(endpoint==='pending'||endpoint==='jobs')return route.fulfill({json:{items:[],next:null},headers});
  if(endpoint==='access')return route.fulfill({json:{owner:true},headers});
  if(endpoint==='prepare'){expect(request.method()).toBe('POST');expect(request.postData()).toBeNull();prepareCalls++;prepared=true;return route.fulfill({json:{prepared:true,count:2},headers})}
  if(endpoint==='queue'&&!prepared)return route.fulfill({json:{items:[],next:null,prepareAvailable:true},headers});
  if(endpoint==='queue')return route.fulfill({json:{items:done?[]:[{id:revision,trackId:'101',title:'Полный трек',artist:'Test artist',phase:'ready',favorite:true}],next:null},headers});
  if(endpoint==='detail')return route.fulfill({json:{kind:'full',ownerReviewRequired:true,id:revision,trackId:'101',pairId:pair,version:4,durationMs:8000,sourceSha:'b'.repeat(64),vocalsSha:'c'.repeat(64),resultSha:'a'.repeat(64),draft:[{text:'Новое начало',startMs:150},{text:'Новый конец',startMs:6800}],existing:[{text:'Прежнее начало',startMs:100}],canPublish:true,canRework:true},headers});
  if(endpoint==='decision'){decision=request.postDataJSON();done=true;return route.fulfill({json:{accepted:true,id:revision,pairId:pair,resultSha:'a'.repeat(64),version:5,action},headers})}
  clip++;return route.fulfill({status:405,headers});
 });
 await page.goto('/#/profile');
 await page.getByRole('button',{name:'Проверка караоке'}).click();
 await page.getByRole('button',{name:'Послушать'}).click();
 const player=page.getByRole('region',{name:'Плеер караоке'});
 await expect(player).toBeVisible();
 await expect(player.getByText('Новое начало',{exact:true})).toBeVisible();
 await expect.poll(()=>demo.media).toBe(2);
 await player.getByRole('button',{name:'Как в приложении'}).click();
 await expect(player.getByText('Прежнее начало',{exact:true})).toBeVisible();
 if(action==='publish'){
  // Report a named output only after entering the authenticated full review player and starting ordinary audio.
  const pause=player.getByRole('button',{name:'Пауза',exact:true});
  await expect(pause).toBeEnabled();
  const native=page.locator('audio[data-native-mix]');
  await expect(native).toHaveCount(0);
  await page.evaluate(()=>{Reflect.set(window,'__reviewCarPlay',true);navigator.mediaDevices.dispatchEvent(new Event('devicechange'))});
  await expect(native).toHaveCount(1,{timeout:5000});
  await expect.poll(()=>native.evaluate(el=>{const a=el as HTMLAudioElement;return !a.paused&&a.currentTime>.2})).toBe(true);
  await expect(pause).toBeEnabled();
  expect(decision).toBeUndefined();
 }
 expect(demo.media).toBe(2);expect(clip).toBe(0);
 await expect(player.getByRole('button',{name:'Поделиться песней'})).toHaveCount(0);
 await expect(player.getByRole('button',{name:'Далее',exact:true})).toHaveCount(0);await expect(player.getByRole('button',{name:'Следующее караоке',exact:true})).toHaveCount(0);
 await expect(player.getByRole('switch',{name:'Непрерывное караоке',exact:true})).toHaveCount(0);
 expect(recommendationReads).toBe(0);
 await player.getByRole('button',{name:action==='publish'?'Опубликовать для всех':'Оставить на доработку'}).click();
 expect(decision).toBeUndefined();
 if(action==='publish'){
  await expect(player.getByRole('button',{name:'Подтвердить'})).toBeDisabled();
  await player.getByRole('checkbox',{name:'Я проверил полный черновик'}).check();
 }
 if(action==='rework')await player.getByRole('textbox',{name:'Что нужно исправить?'}).fill('Проверить начало строки');
 await player.getByRole('button',{name:'Подтвердить'}).click();
 await expect(page.getByText(action==='publish'?'Версия опубликована':'Версия оставлена на доработку')).toBeVisible();
 expect(prepareCalls).toBe(action==='publish'?1:0);
 expect(decision).toEqual({id:revision,version:4,action,pairId:pair,resultSha:'a'.repeat(64),...(action==='rework'?{reason:'Проверить начало строки'}:{confirmFullRevision:true})});
});
