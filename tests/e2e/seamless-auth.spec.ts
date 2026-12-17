import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';
test('Mini App keeps the home tree and catalog mounted during delayed profile hydration',async({page})=>{
 const api=await mockApi(page,'accepted');
 let unblock!:()=>void;const hold=new Promise<void>(resolve=>{unblock=resolve});
 await page.route(/^https:\/\/[^/]+\/v1\/profile\/account$/,async route=>{if(route.request().method()!=='OPTIONS')await hold;await route.fallback()});
 try{
  await page.goto('/');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
  await page.locator('.app').evaluate(el=>Reflect.set(el,'__authMountProbe',true));
  const before=api.requests.filter(r=>r.includes('/demo/catalog')).length;
  unblock();
  await expect.poll(()=>api.profileBootstraps).toBe(1);
  await page.getByRole('navigation').getByRole('button',{name:'Профиль',exact:true}).click();
  await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
  expect(await page.locator('.app').evaluate(el=>Reflect.get(el,'__authMountProbe'))).toBe(true);
  expect(api.requests.filter(r=>r.includes('/demo/catalog')).length).toBe(before);
 }finally{unblock()}
});

for(const gestureVersion of ['supported','legacy','throws'] as const){
 test('Mini App content swipe policy: '+gestureVersion,async({page})=>{
  await mockApi(page,'accepted',false,gestureVersion);
  await page.goto('/#/profile');
  await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
  const calls=await page.evaluate(()=>Reflect.get(window,'__nativeGestureCalls') as string[]);
  expect(calls).toContain('expand');
  if(gestureVersion==='legacy')expect(calls).not.toContain('disableVerticalSwipes');
  else{expect(calls).toContain('disableVerticalSwipes');expect(calls.indexOf('disableVerticalSwipes')).toBeLessThan(calls.indexOf('expand'));}
  await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();
  await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 });
}

test('logout with a stale Telegram launch offers a fresh native launch and never loops on rejected data',async({page})=>{
 await mockApi(page,'accepted');
 let authCalls=0,stale=true;
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram$/,async route=>{
  const request=route.request(),headers={'Access-Control-Allow-Origin':request.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(request.method()==='OPTIONS'){await route.fulfill({status:204,headers});return}
  authCalls++;
  const accepted=authCalls===1||!stale;
  await route.fulfill({status:accepted?200:401,json:accepted?{accessToken:'test-telegram-only',expiresIn:300,tokenType:'Bearer'}:{error:'invalid_telegram_data'},headers});
 });
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.evaluate(()=>{Reflect.set(window,'__freshMiniLinks',[]);Reflect.get(window,'Telegram').WebApp.openTelegramLink=(url:string)=>Reflect.get(window,'__freshMiniLinks').push(url)});
 await page.getByRole('button',{name:'Выйти из аккаунта',exact:true}).click();
 await page.getByRole('dialog',{name:'Выйти из аккаунта'}).getByRole('button',{name:'Выйти',exact:true}).click();
 await expect(page.getByText('Telegram · вход подтверждён')).toHaveCount(0);
 await page.getByRole('button',{name:'Повторить',exact:true}).click();
 const reopen=page.getByRole('button',{name:'Открыть мини-приложение заново',exact:true});
 await expect(reopen).toBeVisible();expect(authCalls).toBe(2);
 await reopen.click();
 expect(await page.evaluate(()=>Reflect.get(window,'__freshMiniLinks'))).toEqual(['https://t.me/anyminusbot?startapp=profile']);
 expect(authCalls).toBe(2);
 stale=false;
 await page.evaluate(()=>{const app=Reflect.get(window,'Telegram').WebApp;app.initData=app.initData.replace('hash=test-only','hash=fresh-launch')});
 await reopen.click();await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');expect(authCalls).toBe(3);
});

test('explicit Mini App re-entry renews by device proof without stale launch or navigation',async({page})=>{
 const profile={identity:{username:'Repeat_singer',avatar:null},exists:true,revision:1,values:{'anyminus:name':JSON.stringify('Repeat singer')}};
 await mockApi(page,'accepted',false,undefined,undefined,profile);
 const jwt=(nonce:string,sub='42')=>'fixture.'+Buffer.from(JSON.stringify({aud:'anyminus-telegram-session',sub,nonce})).toString('base64url')+'.signature';
 const token=jwt('initial'),next=jwt('renewed');let exchanges=0,renewals=0,deviceRequests=0;
 const cors=(request:any)=>({'Access-Control-Allow-Origin':request.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'POST, OPTIONS'});
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram$/,async route=>{const headers=cors(route.request());if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});exchanges++;await route.fulfill({status:exchanges===1?200:401,json:exchanges===1?{accessToken:token,expiresIn:1800,tokenType:'Bearer'}:{error:'invalid_telegram_data'},headers})});
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram\/device$/,async route=>{const headers=cors(route.request());if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});deviceRequests++;await route.fulfill({json:{renewalToken:'fixture-mini-credential',expiresIn:2592000},headers})});
 await page.route(/^https:\/\/[^/]+\/v1\/auth\/telegram\/renew$/,async route=>{const headers=cors(route.request());if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});renewals++;const body=route.request().postDataJSON();expect(body.renewalToken).toBe('fixture-mini-credential');expect(body.proof).toMatch(/^[A-Za-z0-9_-]{86}$/);await route.fulfill({json:{accessToken:next,expiresIn:1800,tokenType:'Bearer'},headers})});
 const stored=()=>page.evaluate(()=>new Promise<boolean>((resolve,reject)=>{const req=indexedDB.open('anyminus-telegram-device-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('sessions');req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,tx=db.transaction('sessions','readonly'),get=tx.objectStore('sessions').get('mini');get.onsuccess=()=>resolve(!!get.result);get.onerror=()=>reject(get.error);tx.oncomplete=()=>db.close()}}));
 await page.goto('/#/profile');await expect(page.getByText('@Repeat_singer',{exact:true})).toBeVisible();await expect.poll(stored).toBe(true);
 // Logout intentionally clears the account-scoped React tree; the document must survive.
 await page.evaluate(()=>Reflect.set(document.documentElement,'__reentryDocumentProbe',true));
 await page.locator('.app').evaluate(el=>Reflect.set(el,'__reentryMountProbe',true));
 const logout=async()=>{await page.getByRole('button',{name:'Выйти из аккаунта',exact:true}).click();await page.getByRole('dialog',{name:'Выйти из аккаунта'}).getByRole('button',{name:'Выйти',exact:true}).click();await expect(page.getByText('@Repeat_singer',{exact:true})).toHaveCount(0);await expect.poll(stored).toBe(false);expect(await page.evaluate(()=>sessionStorage.getItem('anyminus:telegram-mini-session-v1'))).toBeNull()};
 await logout();await page.evaluate(()=>window.dispatchEvent(new Event('focus')));expect(renewals).toBe(0);
 expect(await page.locator('.app').evaluate(el=>Reflect.get(el,'__reentryMountProbe'))).toBeUndefined();
 expect(await page.evaluate(()=>Reflect.get(document.documentElement,'__reentryDocumentProbe'))).toBe(true);
 // Guest -> verified login must preserve the new guest shell, not the retired private shell.
 await page.locator('.app').evaluate(el=>Reflect.set(el,'__reentryMountProbe',true));
 await page.getByRole('button',{name:'Повторить',exact:true}).click();await expect(page.getByText('@Repeat_singer',{exact:true})).toBeVisible();await expect(page.locator('.profile-card h2')).toHaveText('Repeat singer');await expect(page.locator('.profile-card .ds-profile-username')).toHaveText('@Repeat_singer');await page.getByRole('button',{name:'Редактировать профиль',exact:true}).click();const edit=page.getByRole('dialog',{name:'Редактировать профиль'});await expect(edit.getByLabel('Имя',{exact:true})).toHaveValue('Repeat singer');await edit.getByRole('button',{name:'Отмена',exact:true}).click();expect(exchanges).toBe(1);expect(renewals).toBe(1);expect(deviceRequests).toBe(1);await expect.poll(stored).toBe(true);expect(await page.locator('.app').evaluate(el=>Reflect.get(el,'__reentryMountProbe'))).toBe(true);expect(await page.evaluate(()=>Reflect.get(document.documentElement,'__reentryDocumentProbe'))).toBe(true);await expect(page).toHaveURL(/#\/profile$/);
 await logout();await page.reload();await expect(page.getByRole('button',{name:'Повторить',exact:true})).toBeVisible();await expect(page.getByText('@Repeat_singer',{exact:true})).toHaveCount(0);expect(renewals).toBe(1);expect(exchanges).toBe(1);
 await page.getByRole('button',{name:'Повторить',exact:true}).click();await expect(page.getByRole('button',{name:'Открыть мини-приложение заново'})).toBeVisible();expect(exchanges).toBe(2);expect(renewals).toBe(1);
});

 test('Mini App recovers a late signed launch on foreground without browser OAuth or page reload',async({page})=>{
 await mockApi(page,'accepted',false,undefined,'late-launch');
 await page.goto('/#/profile');
 await expect(page.getByRole('button',{name:'Войти через Telegram'})).toBeVisible();
 await page.evaluate(()=>{Reflect.set(document.documentElement,'__resumeDocument',true);const app=Reflect.get(window,'Telegram').WebApp;app.initData=Reflect.get(window,'__lateLaunchData');app.platform='ios';Reflect.get(window,'__testNativeBack').activate()});
 await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await expect(page.getByRole('button',{name:'Войти через Telegram'})).toHaveCount(0);
 expect(await page.evaluate(()=>Reflect.get(document.documentElement,'__resumeDocument'))).toBe(true);
 });

test('browser logout blocks both tabs after an aborted deletion and retries across reload',async({page,context})=>{
 const profile={identity:{username:'Logout_singer',avatar:null},exists:true,revision:1,values:{}};
 const second=await context.newPage();
 let renewals=0;
 for(const tab of [page,second]){
  await mockApi(tab,'guest',false,undefined,undefined,profile);
  await tab.route('**/v1/auth/telegram/renew',route=>{renewals++;return route.abort()});
  await tab.route('**/v1/auth/telegram/device',route=>route.abort());
  await tab.addInitScript(()=>{
   if(!sessionStorage.getItem('seed-once')){
    sessionStorage.setItem('seed-once','1');
    sessionStorage.setItem('anyminus:telegram-browser-session-v1',JSON.stringify({name:'Test',token:'test-telegram-only',expires:Date.now()+600000}));
   }
  });
  await tab.goto('/#/profile');
  await expect(tab.getByText('@Logout_singer',{exact:true})).toBeVisible();
 }
 await page.evaluate(async()=>{
  const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
  await new Promise<void>((resolve,reject)=>{
   const open=indexedDB.open('anyminus-telegram-device-v1',1);
   open.onupgradeneeded=()=>open.result.createObjectStore('sessions');
   open.onerror=()=>reject(open.error);
   open.onsuccess=()=>{
    const db=open.result,tx=db.transaction('sessions','readwrite');
    tx.objectStore('sessions').put({name:'Test',subject:'42',key:keys.privateKey,expires:Date.now()+600000,renewalToken:'test-only'},'browser');
    tx.oncomplete=()=>{db.close();resolve()};tx.onabort=()=>reject(tx.error);
   };
  });
  const remove=IDBObjectStore.prototype.delete;
  IDBObjectStore.prototype.delete=function(key){
   const request=remove.call(this,key);
   if(this.name==='sessions'&&key==='browser')this.transaction.abort();
   return request;
  };
 });
 const stored=()=>page.evaluate(()=>new Promise<boolean>((resolve,reject)=>{
  const open=indexedDB.open('anyminus-telegram-device-v1',1);
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('sessions','readonly'),req=tx.objectStore('sessions').count('browser');
   tx.oncomplete=()=>{db.close();resolve(req.result===1)};tx.onabort=()=>reject(tx.error);
  };
 }));
 const warning=page.getByRole('dialog',{name:'Не удалось очистить данные входа'});
 await page.getByRole('button',{name:'Выйти из аккаунта',exact:true}).click();
 await page.getByRole('dialog',{name:'Выйти из аккаунта'}).getByRole('button',{name:'Выйти',exact:true}).click();
 await expect(warning).toBeVisible();
 await expect(second.getByText('@Logout_singer',{exact:true})).toHaveCount(0);
 await page.reload();await expect(warning).toBeVisible();
 expect(await stored()).toBe(true);
 await warning.getByRole('button',{name:'Повторить'}).click();
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem('anyminus:browser-logout-v1'))).toMatch(/^done:/);
 await expect(warning).toHaveCount(0);
 expect(await stored()).toBe(false);
 await expect(second.getByRole('dialog',{name:'Не удалось очистить данные входа'})).toHaveCount(0);
 await page.reload();
 await expect(page.getByRole('button',{name:'Войти через Telegram',exact:true}).first()).toBeVisible();
 expect(renewals).toBe(0);
});
