import {test,expect,type Page} from '@playwright/test';
import {mockApi} from './fixture';
async function installShortcutMock(page:Page){
 await page.evaluate(()=>{
  const app=Reflect.get(window,'Telegram').WebApp;
  let status='missed',requests=0;
  const events=new Map<string,()=>void>();
  Object.assign(app,{checkHomeScreenStatus:(cb:(status:string)=>void)=>cb(status),addToHomeScreen:()=>{requests++},onEvent:(name:string,cb:()=>void)=>{events.set(name,cb)},offEvent:(name:string,cb:()=>void)=>{if(events.get(name)===cb)events.delete(name)}});
  Reflect.set(window,'__shortcutTest',{get requests(){return requests},setStatus:(next:string)=>{status=next;window.dispatchEvent(new Event('focus'))},added:()=>{status='added';events.get('homeScreenAdded')?.()}});
 });
}
test('profile shortcut follows native device status and never claims installation on request',async({page})=>{
 await mockApi(page,'accepted');await page.goto('/');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 await installShortcutMock(page);await page.evaluate(()=>location.hash='#/profile');
 const entry=page.getByRole('button',{name:'Добавить на главный экран',exact:true});await expect(entry).toBeVisible();await entry.click();
 expect(await page.evaluate(()=>Reflect.get(window,'__shortcutTest').requests)).toBe(1);await expect(entry).toBeVisible();
 await page.evaluate(()=>Reflect.get(window,'__shortcutTest').added());await expect(entry).toHaveCount(0);
 await page.evaluate(()=>Reflect.get(window,'__shortcutTest').setStatus('unknown'));await expect(entry).toBeVisible();
 await page.evaluate(()=>Reflect.get(window,'__shortcutTest').setStatus('unsupported'));await expect(entry).toHaveCount(0);
});
test('shortcut offer requires actual natural completion and appears only once per device',async({page})=>{
 await mockApi(page,'accepted');await page.goto('/');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();await installShortcutMock(page);
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await page.getByRole('button',{name:'Пауза',exact:true}).click();
 await page.getByRole('slider',{name:'Позиция песни'}).press('End');
 const again=page.getByRole('button',{name:'Спеть песню заново',exact:true}),offer=page.getByRole('region',{name:'Твоё караоке всегда под рукой'});
 await expect(again).toBeVisible();await expect(offer).toHaveCount(0);
 await again.click();await expect(offer).toBeVisible({timeout:20000});await offer.getByRole('button',{name:'Позже',exact:true}).click();await expect(offer).toHaveCount(0);
 expect(await page.evaluate(()=>localStorage.getItem('anyminus:home-shortcut-offer-v1'))).toBe('1');
 await page.evaluate(()=>location.hash='#/profile');await expect(page.getByRole('button',{name:'Добавить на главный экран',exact:true})).toBeVisible();
});
