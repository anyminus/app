import {test,expect,type Page} from '@playwright/test';import {mockApi} from './fixture';
async function swipe(page:Page,dy:number,dx=0,selector='.content'){
 await page.evaluate(({dy,dx,selector})=>{const target=document.querySelector(selector)!;const t=(x:number,y:number)=>new Touch({identifier:9,target,clientX:x,clientY:y});const emit=(type:string,touch:Touch,end=false)=>target.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:end?[]:[touch],targetTouches:end?[]:[touch],changedTouches:[touch]}));const y=target.getBoundingClientRect().top+100;emit('touchstart',t(150,y));emit('touchmove',t(150+dx,y+dy));emit('touchend',t(150+dx,y+dy),true)},{dy,dx,selector})
}
test('pull refresh reloads only after a deliberate top-edge downward gesture',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:390,height:700});await page.goto('/#/home');await expect(page.locator('.brand-header')).toBeVisible();await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 await page.evaluate(()=>Reflect.set(window,'__pullBeforeReload',true));await swipe(page,50);await swipe(page,10,160);await page.waitForTimeout(300);expect(await page.evaluate(()=>Reflect.get(window,'__pullBeforeReload'))).toBe(true);
 await Promise.all([page.waitForEvent('load'),swipe(page,170)]);await expect(page.locator('.brand-header')).toBeVisible();await expect(page).toHaveURL(/#\/home$/);expect(await page.evaluate(()=>Reflect.get(window,'__pullBeforeReload'))).toBeUndefined();
});
test('pull refresh is disabled in karaoke player',async({page})=>{
 await mockApi(page);await page.goto('/#/track/101');await expect(page.getByRole('region',{name:'Плеер караоке'})).toBeVisible();await page.evaluate(()=>Reflect.set(window,'__pullBeforeReload',true));await swipe(page,200,0,'.karaoke-screen');await page.waitForTimeout(350);expect(await page.evaluate(()=>Reflect.get(window,'__pullBeforeReload'))).toBe(true);await expect(page.locator('.ds-pull-refresh')).toHaveCount(0);
});
