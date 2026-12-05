import {test,expect,type Page} from '@playwright/test';import {mockApi} from './fixture';
async function swipe(page:Page,dy:number,dx=0,selector='.content'){
 await page.evaluate(({dy,dx,selector})=>{const target=document.querySelector(selector)!;const t=(x:number,y:number)=>new Touch({identifier:9,target,clientX:x,clientY:y});const emit=(type:string,touch:Touch,end=false)=>target.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:end?[]:[touch],targetTouches:end?[]:[touch],changedTouches:[touch]}));const y=target.getBoundingClientRect().top+100;emit('touchstart',t(150,y));emit('touchmove',t(150+dx,y+dy));emit('touchend',t(150+dx,y+dy),true)},{dy,dx,selector})
}
for(const mode of ['guest','accepted'] as const)test('downward gestures do not refresh '+mode+' pages',async({page})=>{
 await mockApi(page,mode,false,undefined,mode==='accepted'?'supported':undefined);await page.setViewportSize({width:390,height:700});
 for(const route of ['home','search','profile','settings']){
  await page.goto('/#/'+route);
  if(mode==='accepted'&&route==='profile')await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
  await expect(page.locator('.content')).toBeVisible();
  await page.evaluate(()=>{window.scrollTo(0,0);Reflect.set(window,'__pullBeforeReload',true)});
  await swipe(page,50);await swipe(page,220);await swipe(page,10,160);
  await page.waitForTimeout(350);
  expect(await page.evaluate(()=>Reflect.get(window,'__pullBeforeReload'))).toBe(true);
  await expect(page.locator('.ds-pull-refresh')).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp('#/'+route+'$'));
 }
});
test('downward gestures do not refresh the karaoke player',async({page})=>{
 await mockApi(page);await page.goto('/#/track/101');await expect(page.getByRole('region',{name:'Плеер караоке'})).toBeVisible();await page.evaluate(()=>Reflect.set(window,'__pullBeforeReload',true));await swipe(page,200,0,'.karaoke-screen');await page.waitForTimeout(350);expect(await page.evaluate(()=>Reflect.get(window,'__pullBeforeReload'))).toBe(true);await expect(page.locator('.ds-pull-refresh')).toHaveCount(0);
});
