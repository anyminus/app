import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

test('Mini App retains native back after reload without launch data or auth session, even with late SDK',async({page})=>{
 await mockApi(page,'accepted',false,undefined,'delayed');
 await page.setViewportSize({width:390,height:844});
 await page.goto('/#/profile');
 await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.getByRole('button',{name:'Настройки',exact:true}).click();
 await expect(page).toHaveURL(/#\/settings$/);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 // Simulate reload after the SPA consumed Telegram's initial launch fragment
 // and the independent verified session is absent. Only the UI marker survives.
 await page.evaluate(()=>{sessionStorage.removeItem('anyminus:telegram-mini-session-v1');sessionStorage.removeItem('anyminus:telegram-mini-context-v1');});
 await page.reload();
 await expect(page).toHaveURL(/#\/settings$/);
 await expect(page.getByRole('heading',{name:'Настройки',exact:true})).toHaveCount(1);
 await expect(page.getByRole('button',{name:'Назад',exact:true})).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 await page.evaluate(()=>Reflect.get(window,'__testNativeBack').press());
 await expect(page).toHaveURL(/#\/profile$/);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(false);
});


test('native activation restores a stale visible SDK button and its lost listener without a browser lifecycle event',async({page})=>{
 await mockApi(page,'accepted',false,undefined,'supported');
 await page.setViewportSize({width:390,height:844});await page.goto('/#/profile');
 await page.getByRole('button',{name:'Настройки',exact:true}).click();await expect(page).toHaveURL(/#\/settings$/);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 // Allow the initial bounded synchronization to settle before simulating a
 // Telegram-only minimize/reopen with no focus or visibilitychange.
 await page.waitForTimeout(350);
 const hides=await page.evaluate(()=>Reflect.get(window,'__testNativeBack').hideCalls);
 await page.evaluate(()=>{const back=Reflect.get(window,'__testNativeBack');back.loseBridge();back.activate()});
 await page.waitForTimeout(350);
 expect(await page.evaluate(()=>Reflect.get(window,'__testNativeBack').hideCalls)).toBe(hides);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 await page.evaluate(()=>Reflect.get(window,'__testNativeBack').press());
 await expect(page).toHaveURL(/#\/profile$/);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(false);
 await page.getByRole('button',{name:'Настройки',exact:true}).click();await expect(page).toHaveURL(/#\/settings$/);
 await page.waitForTimeout(350);
 await page.evaluate(()=>{const back=Reflect.get(window,'__testNativeBack');back.loseListener();window.dispatchEvent(new Event('pageshow'))});
 await page.evaluate(()=>Reflect.get(window,'__testNativeBack').press());await expect(page).toHaveURL(/#\/profile$/);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').activationListeners)).toBe(2);
 await expect(page.getByRole('button',{name:'Назад',exact:true})).toHaveCount(0);
});

test('native player Back exits the restored player chain to its artist origin after activation',async({page})=>{
 await mockApi(page,'accepted',false,undefined,'supported');
 await page.setViewportSize({width:390,height:844});await page.goto('/#/search');
 await expect(page.getByRole('heading',{name:'Поиск',exact:true})).toBeVisible();await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 await page.evaluate(()=>{location.hash='#/artist/Test%20artist?author_id=42'});
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 await expect.poll(()=>page.evaluate(()=>window.history.state?.anyminusNavigation?.current)).toBe('#/artist/Test%20artist?author_id=42');
 await page.evaluate(()=>{location.hash='#/track/101'});
 await expect.poll(()=>page.evaluate(()=>window.history.state?.anyminusNavigation?.stack)).toEqual(['#/search','#/artist/Test%20artist?author_id=42','#/track/101']);
 await page.evaluate(()=>{location.hash='#/track/103'});
 await expect.poll(()=>page.evaluate(()=>window.history.state?.anyminusNavigation?.stack)).toEqual(['#/search','#/artist/Test%20artist?author_id=42','#/track/101','#/track/103']);
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>window.history.state?.anyminusNavigation?.active)).toBe('search');
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 await expect(page.getByRole('region',{name:'Плеер караоке'})).toBeVisible();
 await page.evaluate(()=>{const back=Reflect.get(window,'__testNativeBack');back.loseBridge();back.activate();back.press()});
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').activationListeners)).toBe(2);
 await expect(page).toHaveURL(/#\/artist\/Test%20artist\?author_id=42$/);await expect(page.getByRole('heading',{name:'Test artist',exact:true})).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 await page.evaluate(()=>Reflect.get(window,'__testNativeBack').press());await expect(page).toHaveURL(/#\/search$/);await expect(page.getByRole('textbox',{name:'Поиск песни'})).toHaveValue('');await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(false);
});

 test('native activation reapplies fullscreen safe areas and preserves the verified profile during a bridge gap',async({page})=>{
 await mockApi(page,'accepted',false,undefined,'supported');
 await page.setViewportSize({width:390,height:844});await page.goto('/#/profile');
 await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.evaluate(()=>{const app=Reflect.get(window,'Telegram').WebApp;app.platform='ios';app.isFullscreen=true;app.safeAreaInset={top:54,bottom:22};app.contentSafeAreaInset={top:48,bottom:0};Reflect.get(window,'__testNativeBack').activate()});
 await expect(page.locator('html')).toHaveAttribute('data-telegram-fullscreen','');
 await expect.poll(()=>page.evaluate(()=>document.documentElement.style.getPropertyValue('--am-tg-safe-top'))).toBe('54px');
 await page.evaluate(()=>{const app=Reflect.get(window,'Telegram').WebApp;app.initData='';app.platform='unknown';delete app.isFullscreen;delete app.safeAreaInset;delete app.contentSafeAreaInset;sessionStorage.removeItem('anyminus:telegram-mini-context-v1');Reflect.get(window,'__testNativeBack').activate()});
 await expect(page.locator('html')).toHaveAttribute('data-telegram-fullscreen','');
 await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.evaluate(()=>{const app=Reflect.get(window,'Telegram').WebApp;app.isFullscreen=true;app.safeAreaInset={top:62,bottom:20};app.contentSafeAreaInset={top:46,bottom:0};Reflect.get(window,'__testNativeBack').activate()});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.style.getPropertyValue('--am-tg-safe-top'))).toBe('62px');
 await page.getByRole('button',{name:'Настройки',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 await page.evaluate(()=>Reflect.get(window,'__testNativeBack').press());await expect(page).toHaveURL(/#\/profile$/);
 });


test('player header stays below native chrome through a false fullscreen resume snapshot',async({page})=>{
 await mockApi(page,'accepted',false,undefined,'supported');
 await page.setViewportSize({width:390,height:844});await page.goto('/#/track/101');
 await expect(page.getByRole('region',{name:'Плеер караоке'})).toBeVisible();
 const header=page.locator('.karaoke-header');
 await page.evaluate(()=>{const app=Reflect.get(window,'Telegram').WebApp;app.platform='ios';app.isFullscreen=true;app.isActive=true;app.safeAreaInset={top:54,bottom:22};app.contentSafeAreaInset={top:48,bottom:0};Reflect.get(window,'__testNativeBack').activate()});
 await expect(page.locator('html')).toHaveAttribute('data-telegram-fullscreen','');
 await expect.poll(async()=> (await header.boundingBox())?.y??0).toBeGreaterThanOrEqual(108);
 await page.evaluate(()=>{const app=Reflect.get(window,'Telegram').WebApp;const back=Reflect.get(window,'__testNativeBack');app.isActive=false;back.emit('deactivated');app.isFullscreen=false;app.safeAreaInset={top:0,bottom:0};app.contentSafeAreaInset={top:0,bottom:0};back.emit('viewportChanged');app.isActive=true;back.activate();back.emit('fullscreenChanged');back.emit('safeAreaChanged')});
 await expect(page.locator('html')).toHaveAttribute('data-telegram-fullscreen','');
 await expect.poll(()=>page.evaluate(()=>document.documentElement.style.getPropertyValue('--am-tg-safe-top'))).toBe('54px');
 // Cover both existing bounded resume follow-ups, not only the first frame.
 await page.waitForTimeout(1600);
 await expect.poll(async()=> (await header.boundingBox())?.y??0).toBeGreaterThanOrEqual(108);
 await expect(page.locator('html')).toHaveAttribute('data-telegram-fullscreen','');
 await page.evaluate(()=>{const app=Reflect.get(window,'Telegram').WebApp;app.isFullscreen=true;app.safeAreaInset={top:62,bottom:20};app.contentSafeAreaInset={top:46,bottom:0};Reflect.get(window,'__testNativeBack').emit('fullscreenChanged')});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.style.getPropertyValue('--am-tg-safe-top'))).toBe('62px');
 await page.evaluate(()=>{const app=Reflect.get(window,'Telegram').WebApp;app.isFullscreen=false;Reflect.get(window,'__testNativeBack').emit('fullscreenChanged')});
 await expect(page.locator('html')).not.toHaveAttribute('data-telegram-fullscreen');
});

 // Exercise Telegram's native window contract, not the browser Fullscreen API.
for(const scenario of [
 {name:'Telegram Desktop normal launch',platform:'tdesktop',initialFullscreen:false,supported:true,late:false},
 {name:'Telegram Desktop fullscreen launch',platform:'tdesktop',initialFullscreen:true,supported:true,late:false},
 {name:'native macOS fullscreen launch',platform:'macos',initialFullscreen:true,supported:true,late:false},
 {name:'late desktop platform',platform:'tdesktop',initialFullscreen:true,supported:true,late:true},
 {name:'legacy desktop fullscreen',platform:'tdesktop',initialFullscreen:true,supported:false,late:false}
]){
 test(scenario.name+' respects window policy and manual fullscreen changes',async({page})=>{
  await mockApi(page);
  await page.setViewportSize({width:420,height:720});
  await page.addInitScript(({platform,initialFullscreen,supported,late})=>{
   const events=new Map<string,Set<()=>void>>(),calls:string[]=[];
   const emit=(name:string)=>{for(const fn of events.get(name)??[])fn()};
   const app={platform:late?'unknown':platform,initData:'test-only',isActive:true,isFullscreen:initialFullscreen,safeAreaInset:{top:48,bottom:0},contentSafeAreaInset:{top:44,bottom:0},
    ready(){calls.push('ready')},expand(){calls.push('expand')},isVersionAtLeast(){return supported},
    disableVerticalSwipes(){calls.push('disableVerticalSwipes')},
    requestFullscreen(){calls.push('request');app.isFullscreen=true;emit('fullscreenChanged')},
    exitFullscreen(){calls.push('exit');app.isFullscreen=false;emit('fullscreenChanged')},
    onEvent(name:string,fn:()=>void){if(!events.has(name))events.set(name,new Set());events.get(name)!.add(fn)},
    offEvent(name:string,fn:()=>void){events.get(name)?.delete(fn)}
   };
   Object.defineProperty(window,'Telegram',{value:{WebApp:app},configurable:true});
   Reflect.set(window,'__testWindowPolicy',{app,calls,emit});
  },scenario);
  await page.goto('/#/home');
  const nativeCalls=()=>page.evaluate(()=>Reflect.get(window,'__testWindowPolicy').calls as string[]);
  const commands=async()=> (await nativeCalls()).filter(c=>c==='expand'||c==='request'||c==='exit');
  await expect.poll(nativeCalls).toContain('ready');
  if(scenario.late){
   expect(await commands()).toEqual([]);
   await page.evaluate(platform=>{const p=Reflect.get(window,'__testWindowPolicy');p.app.platform=platform;p.emit('activated')},scenario.platform);
  }
  const expected=scenario.initialFullscreen&&scenario.supported?['exit']:[];
  await expect.poll(commands).toEqual(expected);
  const html=page.locator('html');
  if(scenario.supported){
   await expect(html).not.toHaveAttribute('data-telegram-fullscreen');
   await expect(page.locator('.app>.content')).toHaveCSS('padding-top','18px');
  }else await expect(html).toHaveAttribute('data-telegram-fullscreen','');
  // A native fullscreen selection and subsequent SDK gap are not a fresh launch.
  await page.evaluate(()=>{const p=Reflect.get(window,'__testWindowPolicy');p.app.isFullscreen=true;p.emit('fullscreenChanged');p.app.platform='unknown';p.emit('activated')});
  await expect(html).toHaveAttribute('data-telegram-fullscreen','');
  await expect(page.locator('.app>.content')).toHaveCSS('padding-top','110px');
  await page.waitForTimeout(1100); // both bounded resume follow-ups
  expect(await commands()).toEqual(expected);
  // A genuine desktop exit event is accepted even during the activation window.
  await page.evaluate(()=>{const p=Reflect.get(window,'__testWindowPolicy');p.app.isFullscreen=false;p.emit('fullscreenChanged');p.emit('activated')});
  await expect(html).not.toHaveAttribute('data-telegram-fullscreen');
  await expect(page.locator('.app>.content')).toHaveCSS('padding-top','18px');
  await page.waitForTimeout(1100);
  expect(await commands()).toEqual(expected);
 });
}
