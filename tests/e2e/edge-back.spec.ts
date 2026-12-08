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
 await swipe(page,180);await expect(page.locator('html')).toHaveAttribute('data-edge-preview','true');await expect(page.locator('.ds-back-preview')).toHaveCount(0);await expect(page).toHaveURL(/#\/search/);await expect(page.getByRole('textbox',{name:'Поиск песни'})).toHaveValue('');await expect(page.locator('.track-row')).toHaveCount(0);
 await swipe(page,180);await expect(page).toHaveURL(/#\/search/);
});
test('edge swipe exits karaoke to its Home origin',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await swipe(page,180,0,12,'.karaoke-screen');await expect(page).toHaveURL(/#\/home$/);await expect(page.getByRole('button',{name:'Найти песню'})).toBeVisible();
});

async function nativeVisible(page:Page){return page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible as boolean)}
async function pressNativeBack(page:Page){await page.evaluate(()=>Reflect.get(window,'__testNativeBack').press())}
test('Telegram native back follows the existing tab stack and restores close at root',async({page})=>{
 await mockApi(page,'accepted',false,undefined,'supported');
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');await expect.poll(()=>nativeVisible(page)).toBe(false);
 await page.getByRole('button',{name:'Заявки на тексты',exact:true}).click();await expect.poll(()=>nativeVisible(page)).toBe(true);await expect(page.getByRole('button',{name:'Назад',exact:true})).toHaveCount(0);
 await pressNativeBack(page);await expect(page).toHaveURL(/#\/profile$/);await expect.poll(()=>nativeVisible(page)).toBe(false);
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect.poll(()=>nativeVisible(page)).toBe(true);await expect(page.getByRole('button',{name:'Назад',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Поделиться песней',exact:true}).click();await expect(page.getByRole('dialog',{name:'Поделиться песней'})).toBeVisible();await pressNativeBack(page);await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page).toHaveURL(/#\/track\/101/);
 await pressNativeBack(page);await expect(page).toHaveURL(/#\/home$/);await expect(page.getByRole('button',{name:'Найти песню'})).toBeVisible();await expect.poll(()=>nativeVisible(page)).toBe(false);
});
for(const sdk of ['legacy','throws'] as const)test('Telegram never shows an in-page back arrow when native SDK is '+sdk,async({page})=>{
 await mockApi(page,'accepted',false,undefined,sdk);await page.goto('/#/lyrics-notifications');
 await expect(page.getByText('Пока пусто.',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:/^Назад(?: к плейлистам)?$/})).toHaveCount(0);await expect.poll(()=>nativeVisible(page)).toBe(false);
 await page.getByRole('navigation').getByRole('button',{name:'Профиль',exact:true}).click();
 await expect(page).toHaveURL(/#\/profile$/);
});
test('Mini App settings and nested profile routes have one title and native-only back',async({page})=>{
 await mockApi(page,'accepted',false,undefined,'supported');await page.setViewportSize({width:390,height:844});
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 for(const [button,route,title] of [['Настройки','settings','Настройки'],['Открыть спетые песни','history','Недавно пели'],['Заявки на тексты','lyrics-notifications','Заявки на тексты']]){
  await page.getByRole('button',{name:button,exact:true}).click();await expect(page).toHaveURL(new RegExp('#/'+route+'$'));await expect.poll(()=>nativeVisible(page)).toBe(true);
  await expect(page.locator('.content h1')).toHaveCount(1);await expect(page.getByRole('heading',{name:title,exact:true})).toHaveCount(1);await expect(page.locator('.content').getByText(title,{exact:true})).toHaveCount(1);
  await expect(page.getByRole('button',{name:/^Назад(?: к плейлистам)?$/})).toHaveCount(0);
  if(route==='settings')await expect(page.getByRole('button',{name:'Готово',exact:true})).toHaveCount(0);
  await pressNativeBack(page);await expect(page).toHaveURL(/#\/profile$/);
 }
});
test('browser settings preserve back navigation with a single title',async({page})=>{
 await mockApi(page);await page.goto('/#/profile');await page.getByRole('button',{name:'Настройки',exact:true}).click();
 await expect(page.locator('.content h1')).toHaveCount(1);await expect(page.locator('.content').getByText('Настройки',{exact:true})).toHaveCount(1);
 await expect(page.getByRole('button',{name:'Назад',exact:true})).toBeVisible();await page.getByRole('button',{name:'Назад',exact:true}).click();await expect(page).toHaveURL(/#\/profile$/);
});

test('long previous list remains visible during the edge gesture',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:390,height:844});
 const headers={'Access-Control-Allow-Origin':'*'};
 await page.route(/\/demo\/search(?:\?|$)/,r=>r.fulfill({json:{items:Array.from({length:80},(_,i)=>({providerTrackId:String(2000+i),title:'Long result '+i,artist:'Test artist',durationMs:8000,providerLyricsFormat:'TEXT'})),nextCursor:null},headers}));
 await page.route(/\/demo\/karaoke\/status(?:\?|$)/,r=>r.fulfill({json:{state:'none'},headers}));
 await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Long result');
 const row=page.getByRole('button',{name:'Long result 24',exact:true});await expect(row).toBeVisible();await row.scrollIntoViewIfNeeded();
 await expect.poll(()=>page.locator('.content *').count()).toBeGreaterThan(450);
 await page.evaluate(()=>{const row=Array.from(document.querySelectorAll('.track-title')).find(e=>e.textContent==='Long result 24');if(row)window.scrollBy(0,row.getBoundingClientRect().top-300)});
 const oldY=await row.evaluate(el=>el.getBoundingClientRect().top);
 await row.click();await expect(page).toHaveURL(/#\/track\/2024$/);await expect(page.locator('.ds-song-detail')).toBeVisible();await expect(page.getByText('Караоке ещё не создано',{exact:true})).toBeVisible();
 await page.evaluate(()=>{const target=document.querySelector('.app > .content')!;const y=target.getBoundingClientRect().top+200;const touch=(x:number)=>new Touch({identifier:9,target,clientX:x,clientY:y});for(const [type,x] of [['touchstart',12],['touchmove',190]] as const){const t=touch(x);target.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:[t],targetTouches:[t],changedTouches:[t]}))}});
 const preview=page.locator('.ds-back-preview');
 await expect(preview).toBeVisible();await expect(preview).toHaveAttribute('aria-hidden','true');
 const previous=preview.getByText('Long result 24',{exact:true});await expect(previous).toBeVisible();expect(Math.abs(await previous.evaluate(el=>el.getBoundingClientRect().top)-oldY)).toBeLessThan(12);
 await expect(preview.locator('audio,video,canvas,input,[id]')).toHaveCount(0);
 await page.evaluate(()=>{const target=document.querySelector('.app > .content')!;const t=new Touch({identifier:9,target,clientX:190,clientY:target.getBoundingClientRect().top+200});target.dispatchEvent(new TouchEvent('touchend',{bubbles:true,cancelable:true,changedTouches:[t]}))});
 await expect(page).toHaveURL(/#\/search$/);await expect(preview).toHaveCount(0);await expect(page.getByRole('textbox',{name:'Поиск песни'})).toHaveValue('');
});

 test('browser player Back on a cold song link falls back to Home',async({page})=>{
  await mockApi(page);await page.goto('/#/track/101');await expect(page.getByRole('region',{name:'Плеер караоке'})).toBeVisible();
  await page.getByRole('button',{name:'Назад',exact:true}).click();await expect(page).toHaveURL(/#\/home$/);await expect(page.getByRole('button',{name:'Найти песню'})).toBeVisible();await expect(page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true})).toHaveAttribute('aria-current','page');
 });


for(const method of ['arrow','swipe'] as const)test('player chain returns to its artist origin via '+method,async({page})=>{
 await mockApi(page,'guest',true);await page.setViewportSize({width:390,height:844});await page.goto('/#/artist/Test%20artist?author_id=42');
 await expect(page.getByRole('heading',{name:'Test artist',exact:true})).toBeVisible();
 for(const id of ['101','102','103','101']){
  await page.evaluate(id=>{location.hash='#/track/'+id},id);
  await expect(page.getByRole('region',{name:'Плеер караоке'})).toBeVisible();
  await expect(page.getByRole('heading',{name:id==='101'?'Test song one':id==='102'?'Test song two':'Test song three',exact:true})).toBeVisible();
 }
 if(method==='arrow')await page.getByRole('button',{name:'Назад',exact:true}).click();else await swipe(page,180,0,12,'.karaoke-screen');
 await expect(page).toHaveURL(/#\/artist\/Test%20artist\?author_id=42$/);
 await expect(page.getByRole('heading',{name:'Test artist',exact:true})).toBeVisible();
 await expect(page.getByRole('region',{name:'Плеер караоке'})).toHaveCount(0);
 await page.getByRole('button',{name:'Назад',exact:true}).click();await expect(page).toHaveURL(/#\/home$/);
});
