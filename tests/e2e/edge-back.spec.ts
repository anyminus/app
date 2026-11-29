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
