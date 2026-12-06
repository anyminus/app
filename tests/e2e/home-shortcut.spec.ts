import {test,expect,type Page} from '@playwright/test';
import {mockApi} from './fixture';
async function installShortcutMock(page:Page){
 await page.evaluate(()=>{
  const app=Reflect.get(window,'Telegram').WebApp;
  let status='missed',requests=0,checks=0;
  const events=new Map<string,()=>void>();
  Object.assign(app,{checkHomeScreenStatus:(cb:(status:string)=>void)=>{checks++;if(status!=='silent')cb(status)},addToHomeScreen:()=>{requests++},onEvent:(name:string,cb:()=>void)=>{events.set(name,cb)},offEvent:(name:string,cb:()=>void)=>{if(events.get(name)===cb)events.delete(name)}});
  Reflect.set(window,'__shortcutTest',{get requests(){return requests},get checks(){return checks},setStatus:(next:string)=>{status=next;window.dispatchEvent(new Event('focus'))},added:()=>{status='added';events.get('homeScreenAdded')?.()}});
 });
}
test('profile shortcut follows native device status and never claims installation on request',async({page})=>{
 await mockApi(page,'accepted');await page.goto('/');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 await installShortcutMock(page);await page.evaluate(()=>location.hash='#/profile');
 const entry=page.getByRole('button',{name:'Добавить на главный экран',exact:true});await expect(entry).toBeVisible();await entry.click();
 const sheet=page.getByRole('dialog',{name:'Твоё караоке всегда под рукой'});
 await expect(sheet).toBeVisible();await expect(sheet.locator('.home-shortcut-illustration img')).toBeVisible();
 expect(await page.evaluate(()=>Reflect.get(window,'__shortcutTest').requests)).toBe(0);
 await sheet.getByRole('button',{name:'Позже',exact:true}).click();await expect(sheet).toHaveCount(0);await expect(entry).toBeFocused();
 await entry.click();await expect(sheet).toBeVisible();await sheet.getByRole('button',{name:'Добавить на экран',exact:true}).click();
 await expect(sheet).toHaveCount(0);expect(await page.evaluate(()=>Reflect.get(window,'__shortcutTest').requests)).toBe(1);await expect(entry).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('anyminus:home-shortcut-offer-v5'))).toBeNull();
 await page.evaluate(()=>Reflect.get(window,'__shortcutTest').added());await expect(entry).toHaveCount(0);
 await page.evaluate(()=>Reflect.get(window,'__shortcutTest').setStatus('unknown'));await expect(entry).toBeVisible();
 await page.evaluate(()=>Reflect.get(window,'__shortcutTest').setStatus('silent'));await expect(entry).toBeVisible({timeout:5000});await page.evaluate(()=>Reflect.get(window,'__shortcutTest').setStatus('unsupported'));await expect(entry).toHaveCount(0);
});
test('shortcut offer requires actual natural completion and appears only once per device',async({page})=>{
 await mockApi(page,'accepted');await page.goto('/');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();await installShortcutMock(page);
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await page.getByRole('button',{name:'Пауза',exact:true}).click();
 await page.getByRole('slider',{name:'Позиция песни'}).press('End');
 const again=page.getByRole('button',{name:'Спеть песню заново',exact:true}),offer=page.getByRole('region',{name:'Твоё караоке всегда под рукой'});
 await expect(again).toBeVisible();await expect(offer).toHaveCount(0);
 await again.click();await expect(offer).toBeVisible({timeout:20000});await offer.getByRole('button',{name:'Позже',exact:true}).click();await expect(offer).toHaveCount(0);
 expect(await page.evaluate(()=>localStorage.getItem('anyminus:home-shortcut-offer-v5'))).toBe('1');
 await page.evaluate(()=>location.hash='#/profile');await expect(page.getByRole('button',{name:'Добавить на главный экран',exact:true})).toBeVisible();
});

test('native Back offers once after the global reset even with old display and confirmation markers',async({page})=>{
 await mockApi(page,'accepted',false,undefined,'supported');
 await page.addInitScript(()=>{for(const key of ['anyminus:home-shortcut-offer-v1','anyminus:home-shortcut-offer-v2','anyminus:home-shortcut-offer-v3','anyminus:home-shortcut-offer-v4','anyminus:home-shortcut-confirmed-v2','anyminus:home-shortcut-confirmed-v3'])localStorage.setItem(key,'1')});
 await page.goto('/');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 await installShortcutMock(page);await page.evaluate(()=>Reflect.get(window,'__shortcutTest').setStatus('unknown'));
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__shortcutTest').checks)).toBeGreaterThan(0);
 const song=page.getByRole('button',{name:'Test song one',exact:true}),sheet=page.getByRole('dialog',{name:'Твоё караоке всегда под рукой'});
 await song.click();await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});
 await page.evaluate(()=>Reflect.get(window,'__testNativeBack').press());await expect(sheet).toBeVisible();
 const illustration=sheet.locator('.home-shortcut-illustration img');
 await expect(illustration).toBeVisible();
 await expect.poll(()=>illustration.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth===358&&img.currentSrc.includes('home-shortcut-animation-v1'))).toBe(true);
 await page.emulateMedia({reducedMotion:'reduce'});
 await expect(illustration).toHaveAttribute('src',/home-shortcut-poster-v1/);
 await expect.poll(()=>illustration.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth===358&&img.naturalHeight===358&&img.currentSrc.includes('home-shortcut-poster-v1'))).toBe(true);
 await expect(sheet.locator('.home-shortcut-motion-control')).toBeHidden();
 await page.emulateMedia({reducedMotion:'no-preference'});
 await expect(illustration).toHaveAttribute('src',/home-shortcut-animation-v1/);
 await expect(sheet.locator('.home-shortcut-motion-control')).toBeVisible();
 const picture=(await illustration.boundingBox())!,add=(await sheet.getByRole('button',{name:'Добавить на экран',exact:true}).boundingBox())!;
 expect(picture.y+picture.height).toBeLessThanOrEqual(add.y);
 expect(Math.abs(picture.width-add.width)).toBeLessThanOrEqual(1);
 expect(Math.abs(picture.x-add.x)).toBeLessThanOrEqual(1);
 expect(Math.abs(picture.width-picture.height)).toBeLessThanOrEqual(1);
 await sheet.getByRole('button',{name:'Позже',exact:true}).click();await expect(sheet).toHaveCount(0);
 await expect(page).toHaveURL(/#\/search$/);await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();
 await song.click();await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});
 await page.evaluate(()=>Reflect.get(window,'__testNativeBack').press());await expect(page).toHaveURL(/#\/search$/);await expect(sheet).toHaveCount(0);
 expect(await page.evaluate(()=>localStorage.getItem('anyminus:home-shortcut-offer-v5'))).toBe('1');
});
test('confirmed installation suppresses automatic prompts even if later status is unknown',async({page})=>{
 await mockApi(page,'accepted');await page.goto('/');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();await installShortcutMock(page);
 await page.evaluate(()=>Reflect.get(window,'__shortcutTest').setStatus('added'));
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem('anyminus:home-shortcut-confirmed-v4'))).toBe('1');
 await page.evaluate(()=>Reflect.get(window,'__shortcutTest').setStatus('unknown'));
 await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});
 await page.evaluate(()=>location.hash='#/home');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 await expect(page.getByRole('dialog',{name:'Твоё караоке всегда под рукой'})).toHaveCount(0);
 await page.evaluate(()=>location.hash='#/profile');await expect(page.getByRole('button',{name:'Добавить на главный экран',exact:true})).toBeVisible();
});


test('shortcut observation history is independent of reminder reset',async()=>{
 const {observeShortcutStatus}=await import('../../src/shortcutObservation.mjs');
 const first=observeShortcutStatus(null,false,'added');expect(first.events).toEqual([]);
 const unknown=observeShortcutStatus(first.previous,first.everAdded,'unknown');expect(unknown.previous).toBe('added');
 const removed=observeShortcutStatus(unknown.previous,unknown.everAdded,'missed');expect(removed.events).toEqual(['observed_removal']);
 const repeat=observeShortcutStatus(removed.previous,removed.everAdded,'added');expect(repeat.events).toEqual(['observed_reinstall']);
 expect(observeShortcutStatus(repeat.previous,repeat.everAdded,'added').events).toEqual([]);
 expect(observeShortcutStatus('missed',false,'added').events).toEqual(['observed_install']);
});
