import {test,expect,type Page} from '@playwright/test';import {mockApi} from './fixture';
async function swipe(page:Page,dx:number,dy=0,x=12,selector='.content'){
 await page.evaluate(({dx,dy,x,selector})=>{
  const target=document.querySelector(selector)!;const y=target.getBoundingClientRect().top+180;
  const t=(px:number,py:number)=>new Touch({identifier:5,target,clientX:px,clientY:py});
  function emit(type:string,touch:Touch,ended=false){target.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:ended?[]:[touch],targetTouches:ended?[]:[touch],changedTouches:[touch]}))}
  emit('touchstart',t(x,y));emit('touchmove',t(x+dx,y+dy));const preview=document.querySelector('.ds-back-preview');if(preview){document.documentElement.dataset.edgePreview=String(preview.getAttribute('aria-hidden')==='true'&&(preview as HTMLElement).inert&&!preview.querySelector('audio,video,canvas,input,[id]'))}emit('touchend',t(x+dx,y+dy),true);
 },{dx,dy,x,selector});await page.waitForTimeout(230);
}
test('edge swipe navigates back, short/vertical/interior gestures do not',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');await page.getByRole('button',{name:'Test song two',exact:true}).click();await expect(page).toHaveURL(/#\/track\/102/);
 await swipe(page,35);await expect(page).toHaveURL(/#\/track\/102/);
 await swipe(page,20,150);await expect(page).toHaveURL(/#\/track\/102/);
 await swipe(page,180,0,100);await expect(page).toHaveURL(/#\/track\/102/);
 await swipe(page,180);await expect(page.locator('html')).toHaveAttribute('data-edge-preview','true');await expect(page.locator('.ds-back-preview')).toHaveCount(0);await expect(page).toHaveURL(/#\/search/);await expect(page.getByRole('textbox',{name:'Поиск песни'})).toHaveValue('Test song');
 await swipe(page,180);await expect(page).toHaveURL(/#\/search/);
});
test('edge swipe exits karaoke via existing back route',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await swipe(page,180,0,12,'.karaoke-screen');await expect(page).toHaveURL(/#\/home/);
});

async function mockNativeBack(page:Page,legacy=false){
 await page.addInitScript(legacy=>{let callback:(()=>void)|undefined;let visible=false;
  const button={get isVisible(){return visible},show(){visible=true},hide(){visible=false},onClick(fn:()=>void){callback=fn},offClick(fn:()=>void){if(callback===fn)callback=undefined}};
  Object.defineProperty(window,'__testNativeBack',{value:{get visible(){return visible},press(){callback?.()}}});
  Object.defineProperty(window,'Telegram',{configurable:true,value:{WebApp:{initData:'user='+encodeURIComponent(JSON.stringify({id:42,first_name:'Test Telegram'}))+'&hash=test-only',ready(){},isVersionAtLeast(v:string){return v==='6.1'?!legacy:true},BackButton:button}}});
 },legacy);
}
async function nativeVisible(page:Page){return page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible as boolean)}
async function pressNativeBack(page:Page){await page.evaluate(()=>Reflect.get(window,'__testNativeBack').press())}
test('Telegram native back follows the existing tab stack and restores close at root',async({page})=>{
 await mockApi(page,'accepted');await mockNativeBack(page);
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toBeVisible();await expect.poll(()=>nativeVisible(page)).toBe(false);
 await page.getByRole('button',{name:'Заявки на тексты',exact:true}).click();await expect.poll(()=>nativeVisible(page)).toBe(true);await expect(page.getByRole('button',{name:'Назад',exact:true})).toHaveCount(0);
 await pressNativeBack(page);await expect(page).toHaveURL(/#\/profile$/);await expect.poll(()=>nativeVisible(page)).toBe(false);
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect.poll(()=>nativeVisible(page)).toBe(true);await expect(page.getByRole('button',{name:'Назад',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Поделиться песней',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();await pressNativeBack(page);await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page).toHaveURL(/#\/track\/101/);
 await pressNativeBack(page);await expect(page).toHaveURL(/#\/home$/);await expect.poll(()=>nativeVisible(page)).toBe(false);
});
test('legacy Telegram keeps the app back arrow',async({page})=>{
 await mockApi(page,'accepted');await mockNativeBack(page,true);await page.goto('/#/lyrics-notifications');
 await expect(page.getByText('Пока пусто.',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Назад',exact:true})).toBeVisible();await expect.poll(()=>nativeVisible(page)).toBe(false);
 await page.getByRole('button',{name:'Назад',exact:true}).click();await expect(page).toHaveURL(/#\/profile$/);
});
