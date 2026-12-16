import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';
const endpoint='https://anyminus-demo-search-dev.demo-search.workers.dev/admin/session';
test('explicit admin entry transfers verified Telegram token in POST body only',async({page})=>{
 await mockApi(page,'accepted');
 let posts=0;
 await page.route(endpoint,async route=>{
  const request=route.request();posts++;
  expect(request.method()).toBe('POST');
  expect(request.url()).toBe(endpoint);
  expect(new URLSearchParams(request.postData()??'').get('token')).toBe('test-telegram-only');
  await route.fulfill({status:403,contentType:'text/plain',body:'admin_required'});
 });
 await page.goto('/#/admin-access');
 await expect(page.getByText('admin_required')).toBeVisible();
 expect(posts).toBe(1);
});
test('normal profile never transfers token to admin endpoint',async({page})=>{
 await mockApi(page,'accepted');
 let posts=0;
 await page.route(endpoint,async route=>{posts++;await route.abort()});
 await page.goto('/#/profile');
 await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 expect(posts).toBe(0);
});
test('guest admin entry shows existing profile login without transmitting a token',async({page})=>{
 await mockApi(page,'guest');
 let posts=0;
 await page.route(endpoint,async route=>{posts++;await route.abort()});
 await page.goto('/#/admin-access');
 await expect(page.getByRole('button',{name:'Войти через Telegram',exact:true})).toBeVisible();
 expect(posts).toBe(0);
});
for(const storedTemplate of ['tablet','liquid'])test('architecture profile link is hidden from guests: '+storedTemplate,async({page})=>{
 await mockApi(page,'guest');
 await page.addInitScript(id=>localStorage.setItem('anyminus:interface-template-v1',id),storedTemplate);
 await page.goto('/#/profile');
 await expect(page.getByRole('button',{name:'Войти через Telegram',exact:true})).toBeVisible();
 await expect(page.getByText('Архитектура проекта',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Шаблоны интерфейса',exact:true})).toHaveCount(0);
 await expect(page.locator('.app')).toHaveAttribute('data-interface-template','default');
});
for(const admin of [false,true]){
 test('architecture profile link follows server admin permission: '+admin,async({page})=>{
  await mockApi(page,'accepted');
  await page.addInitScript(({admin})=>{if(localStorage.getItem('anyminus:interface-template-v1')===null)localStorage.setItem('anyminus:interface-template-v1',admin?'unregistered-template':'liquid')},{admin});
  let checks=0;
  await page.route(/^https:\/\/[^/]+\/v1\/recording-story\/access$/,async route=>{
   const req=route.request();const headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'GET, OPTIONS'};
   if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
   expect(req.headers().authorization).toBe('Bearer test-telegram-only');checks++;
   await route.fulfill({json:{admin},headers});
  });
  await page.goto('/#/profile');
  await expect.poll(()=>checks).toBeGreaterThan(0);
  const link=page.getByText('Архитектура проекта',{exact:true});
  const picker=page.getByRole('button',{name:'Шаблоны интерфейса',exact:true});
  await expect(page.locator('.app')).toHaveAttribute('data-interface-template','default');
  if(admin){
   await expect(link).toBeVisible();await expect(picker).toBeVisible();
   await expect(picker).toHaveAttribute('aria-description','default');
   await picker.click();
   const dialog=page.getByRole('dialog',{name:'Шаблоны интерфейса',exact:true});
   const baseline=dialog.getByRole('button',{name:'default',exact:true});
   await expect(dialog).toBeVisible();
   await expect(dialog.locator('button[aria-pressed]')).toHaveCount(3);
   await expect(baseline).toHaveAttribute('aria-pressed','true');
   const tablet=dialog.getByRole('button',{name:'Tablet',exact:true});
   const root=await page.locator('.app').elementHandle();
   if(!root)throw Error('Missing host');
   await expect(tablet).toHaveAttribute('aria-pressed','false');
   await tablet.click();
   await expect(dialog).toHaveCount(0);
   await expect(page.locator('.app')).toHaveAttribute('data-interface-template','tablet');
   await expect(page.locator('head style[data-interface-style="tablet"]')).toHaveCount(1);
   expect(await root.evaluate(el=>el.isConnected&&el===document.querySelector('.app'))).toBe(true);
   expect(await page.evaluate(()=>localStorage.getItem('anyminus:interface-template-v1'))).toBe('tablet');
   await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();
   await expect(page.locator('.app')).toHaveAttribute('data-interface-template','tablet');
   await expect(picker).toHaveCount(0);
   await page.reload();
   await expect(page.locator('.app')).toHaveAttribute('data-interface-template','tablet');
   await page.getByRole('navigation').getByRole('button',{name:'Профиль',exact:true}).click();
   await expect(picker).toBeVisible();
   await picker.click();
   await expect(dialog).toBeVisible();
   await expect(dialog.getByRole('button',{name:'Tablet',exact:true})).toHaveAttribute('aria-pressed','true');
   await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();
   await expect(dialog).toHaveCount(0);
   await expect(page.locator('.app')).toHaveAttribute('data-interface-template','tablet');
   await picker.click();
   const liquidRoot=await page.locator('.app').elementHandle();
   if(!liquidRoot)throw Error('Missing host before Liquid selection');
   const liquid=dialog.getByRole('button',{name:'Liquid',exact:true});
   await expect(liquid).toHaveAttribute('aria-pressed','false');
   await liquid.click();
   await expect(page.locator('.app')).toHaveAttribute('data-interface-template','liquid');
   await expect(page.locator('head style[data-interface-style="liquid"]')).toHaveCount(1);
   await expect(page.locator('head style[data-interface-style="tablet"]')).toHaveCount(0);
   await expect(page.locator('.ds-profile-summary')).toBeVisible();
   await expect(page.locator('.ds-profile-summary[data-glass-host]')).toHaveCount(0);
   await expect(page.locator('.app .icon-button[data-glass-host]')).toHaveCount(0);
   expect(await liquidRoot.evaluate(el=>el.isConnected&&el===document.querySelector('.app'))).toBe(true);
   expect(await page.evaluate(()=>localStorage.getItem('anyminus:interface-template-v1'))).toBe('liquid');
   await page.reload();
   await expect(page.locator('.app')).toHaveAttribute('data-interface-template','liquid');
   await expect(picker).toBeVisible();
   await picker.click();
   await expect(liquid).toHaveAttribute('aria-pressed','true');
   await baseline.click();
   await expect(page.locator('head style[data-interface-style="liquid"]')).toHaveCount(0);
   await expect(page.locator('.app [data-glass-host]')).toHaveCount(0);
   await expect(page.locator('.app')).toHaveAttribute('data-interface-template','default');
   await expect(page.locator('head style[data-interface-style="tablet"]')).toHaveCount(0);
   expect(await page.evaluate(()=>localStorage.getItem('anyminus:interface-template-v1'))).toBe('default');
  }else{
   await expect(link).toHaveCount(0);
   await expect(picker).toHaveCount(0);
  }
 });
}

for(const storedTemplate of ['tablet','liquid'])test('template picker fails closed when the server role cannot be verified: '+storedTemplate,async({page})=>{
 await mockApi(page,'accepted');
 await page.addInitScript(id=>localStorage.setItem('anyminus:interface-template-v1',id),storedTemplate);
 await page.route('**/v1/recording-story/access',async route=>{
  const req=route.request(),headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'GET, OPTIONS'};
  if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return}
  await route.fulfill({status:503,json:{admin:true},headers});
 });
 const response=page.waitForResponse(r=>r.url().endsWith('/v1/recording-story/access')&&r.request().method()==='GET');
 await page.goto('/#/profile');
 expect((await response).status()).toBe(503);
 await expect(page.getByRole('heading',{name:'Профиль',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Шаблоны интерфейса',exact:true})).toHaveCount(0);
 await expect(page.locator('.app')).toHaveAttribute('data-interface-template','default');
});

test('default template keeps the same mounted host and styles across ordinary routes',async({page})=>{
 await mockApi(page,'guest');
 await page.goto('/#/home');
 const host=page.locator('.app[data-interface-template="default"]');
 await expect(host).toHaveCount(1);
 await expect(host).toHaveAttribute('data-am-host','true');
 await expect(host.locator('[data-am-surface="content"]')).toHaveCount(1);
 await expect(page.locator('head [data-interface-style="default"]').first()).toHaveCount(1);
 const root=await host.elementHandle();
 if(!root)throw Error('Missing template host');
 for(const name of ['Поиск','Профиль','Главная']){
  await page.getByRole('navigation').getByRole('button',{name,exact:true}).click();
  await expect(host).toHaveCount(1);
  await expect(host.locator('[data-am-surface="content"]')).toHaveCount(1);
  expect(await root.evaluate(el=>el.isConnected&&el===document.querySelector('.app'))).toBe(true);
 }
 await expect(page.getByRole('button',{name:'Шаблоны интерфейса',exact:true})).toHaveCount(0);
});

for(const templateId of ['tablet','liquid'])test('verified '+templateId+' admin can play in landscape and rotate without replacing the player',async({page})=>{
 await mockApi(page,'accepted');
 // The general fixture intentionally returns a transient lyric error first;
 // this geometry test requires a deterministic timed lyric payload.
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'Tablet first timed line',startMs:0,endMs:4000,startOrigin:'source'},{text:'Tablet second timed line',startMs:4000,endMs:8000,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.route('**/v1/recording-story/access',async route=>{
  const req=route.request(),headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'GET, OPTIONS'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  await route.fulfill({json:{admin:true},headers});
 });
 await page.addInitScript(id=>{
  Object.defineProperty(navigator,'platform',{configurable:true,value:'MacIntel'});
  Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'});
  Object.defineProperty(navigator,'maxTouchPoints',{configurable:true,value:5});
  localStorage.setItem('anyminus:interface-template-v1',id);
 },templateId);
 await page.setViewportSize({width:1180,height:820});await page.goto('/#/profile');
 await expect(page.locator('.app')).toHaveAttribute('data-interface-template',templateId);
 await expect(page.locator('.portrait-notice')).toHaveCount(0);
 const nav=page.getByRole('navigation',{name:'Навигация'}),nb=(await nav.boundingBox())!;
 expect(nb.height).toBeGreaterThan(nb.width);
 await nav.getByRole('button',{name:'Главная',exact:true}).click();
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 const play=page.getByRole('button',{name:'Пауза',exact:true});await expect(play).toBeVisible();await play.click();
 const player=page.locator('.karaoke-screen'),lyrics=player.locator('.karaoke-lyrics'),cover=player.locator('.karaoke-cover'),dock=player.locator('.karaoke-dock');
 const handle=await player.elementHandle();if(!handle)throw Error('Missing player');
 await expect(cover).toBeVisible();await expect(lyrics).toBeVisible();
 const a=(await cover.boundingBox())!,b=(await lyrics.boundingBox())!,d=(await dock.boundingBox())!;
 expect(a.x+a.width).toBeLessThan(b.x);expect(d.x+d.width).toBeLessThan(b.x);
 const vocals=player.getByRole('slider',{name:'Голос артиста',exact:true});await vocals.fill('100');
 const checkGainLine=async()=>{
  const row=player.locator('.gain').filter({has:page.getByRole('slider',{name:'Голос артиста',exact:true})}).locator('.gain-label');
  await expect(row.locator('output')).toHaveText('100%');
  expect(await row.evaluate(el=>{
   const range=document.createRange(),label=el.querySelector('span')!,value=el.querySelector('output')!;
   range.selectNodeContents(label);const lr=Array.from(range.getClientRects());range.selectNodeContents(value);const vr=Array.from(range.getClientRects());const b=el.getBoundingClientRect();
   return lr.length===1&&vr.length===1&&Math.abs(lr[0].top-vr[0].top)<=1&&lr[0].left>=b.left-1&&lr[0].right<=vr[0].left+1&&vr[0].right<=b.right+1;
  })).toBe(true);
 };
 await checkGainLine();
 const summary=dock.locator('.player-parameters');
 await expect(summary).toHaveCount(0);
 await expect(dock.locator('.compact-studio [data-glass-host]')).toHaveCount(0);
 await player.getByRole('button',{name:'Свернуть микшер',exact:true}).click();
 await expect(summary).toBeVisible();
 await expect(summary.locator('[data-parameter="vocals"] dd')).toHaveText('100%');
 await player.getByRole('button',{name:'Показать микшер',exact:true}).click();
 await expect(summary).toHaveCount(0);
 const slider=player.getByRole('slider',{name:'Позиция песни'});await slider.press('Home');const pos=await slider.inputValue();
 await expect(lyrics.getByRole('button',{name:'Tablet first timed line',exact:true})).toBeAttached();
 await expect(player.locator(':scope > .lyric-seek-hint-wrap')).toBeVisible();
 await page.setViewportSize({width:820,height:1180});
 await expect(page.locator('.portrait-notice')).toHaveCount(0);await expect(player).toBeVisible();
 expect(await handle.evaluate(el=>el.isConnected&&el===document.querySelector('.karaoke-screen'))).toBe(true);
 await expect(slider).toHaveValue(pos);await checkGainLine();await expect(summary).toHaveCount(0);
 await player.getByRole('button',{name:'Свернуть микшер',exact:true}).click();
 await expect(summary).toBeVisible();await expect(summary.locator('[data-parameter="vocals"] dd')).toHaveText('100%');
 await player.getByRole('button',{name:'Показать микшер',exact:true}).click();
 await expect(summary).toHaveCount(0);
 await page.setViewportSize({width:1180,height:820});
 await expect(page.locator('.portrait-notice')).toHaveCount(0);
 await expect(player.getByRole('button',{name:'Воспроизвести',exact:true})).toBeVisible();await checkGainLine();
});

for(const mode of ['unavailable','software'] as const)test('Liquid keeps native accessible controls when WebGL2 is '+mode,async({page})=>{
 await mockApi(page,'accepted');
 await page.route('**/v1/recording-story/access',async route=>{
  const req=route.request(),headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'GET, OPTIONS'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  await route.fulfill({json:{admin:true},headers});
 });
 await page.addInitScript(mode=>{
  localStorage.setItem('anyminus:interface-template-v1','liquid');
  const getContext=HTMLCanvasElement.prototype.getContext;
  Reflect.set(window,'__liquidContextAttempts',[]);
  Reflect.set(window,'__liquidSoftwareShaderStarted',false);
  Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{configurable:true,value:function(kind:string,...args:unknown[]){
   if(kind==='webgl2'){
    Reflect.get(window,'__liquidContextAttempts').push(args[0]);
    if(mode==='unavailable')return null;
    // Simulate a browser that returns a software context despite the caveat flag.
    return {
     getExtension:(name:string)=>name==='WEBGL_debug_renderer_info'?{UNMASKED_RENDERER_WEBGL:0x9246}:null,
     getParameter:()=> 'ANGLE (Google, Vulkan, SwiftShader Device (Subzero))',
     createShader:()=>{Reflect.set(window,'__liquidSoftwareShaderStarted',true);throw Error('Software shader must not start')},
    };
   }
   return Reflect.apply(getContext,this,[kind,...args]);
  }});
 },mode);
 await page.goto('/#/profile');
 const host=page.locator('.app[data-interface-template="liquid"]');
 await expect(host).toBeVisible();
 const nav=host.getByRole('navigation');
 await expect(nav).toHaveAttribute('data-glass-host','');
 await expect(nav.locator('canvas[aria-hidden="true"]')).toHaveCount(1);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__liquidContextAttempts').length)).toBe(1);
 expect(await page.evaluate(()=>Reflect.get(window,'__liquidContextAttempts')[0].failIfMajorPerformanceCaveat)).toBe(true);
 expect(await page.evaluate(()=>Reflect.get(window,'__liquidSoftwareShaderStarted'))).toBe(false);
 await expect(nav).not.toHaveAttribute('data-glass-ready',/.*/);
 await nav.getByRole('button',{name:'Поиск',exact:true}).click();
 const search=host.locator('.ds-search-field input');
 await expect(search).toBeVisible();
 await search.fill('Test song');
 await expect(search).toHaveValue('Test song');
 await nav.getByRole('button',{name:'Профиль',exact:true}).click();
 await host.getByRole('button',{name:'Шаблоны интерфейса',exact:true}).click();
 await host.getByRole('button',{name:'default',exact:true}).click();
 await expect(page.locator('.app')).toHaveAttribute('data-interface-template','default');
 await expect(page.locator('.app [data-glass-host]')).toHaveCount(0);
});

test('Liquid uses one quiet card material and no glass on compact actions',async({page})=>{
 await mockApi(page,'accepted');
 await page.route('**/v1/recording-story/access',async route=>{
  const req=route.request(),headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'GET, OPTIONS'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  await route.fulfill({json:{admin:true},headers});
 });
 await page.addInitScript(()=>localStorage.setItem('anyminus:interface-template-v1','liquid'));
 await page.setViewportSize({width:390,height:844});
 await page.goto('/#/profile');
 const host=page.locator('.app[data-interface-template="liquid"]');
 await expect(host).toBeVisible();
 const summary=host.locator('.ds-profile-summary'),progress=host.locator('.ds-practice');
 await expect(progress).toBeVisible();
 const material=await summary.evaluate(el=>{const s=getComputedStyle(el);return [s.backgroundColor,s.borderTopColor,s.borderTopWidth,s.borderTopLeftRadius,s.boxShadow]});
 const consistent=async(selector:string)=>{
  const el=host.locator(selector).first();
  await expect(el).toBeVisible();
  await expect(el).not.toHaveAttribute('data-glass-host',/.*/);
  expect(await el.evaluate(node=>{const s=getComputedStyle(node);return [s.backgroundColor,s.borderTopColor,s.borderTopWidth,s.borderTopLeftRadius,s.boxShadow]})).toEqual(material);
 };
 await consistent('.ds-practice');
 await expect(host.locator('.icon-button[data-glass-host]')).toHaveCount(0);
 await host.getByRole('button',{name:'Настройки',exact:true}).click();
 await consistent('.ds-settings-surface');
 await consistent('.ds-storage-disclosure');
 await host.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();
 await expect(host.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 await consistent('.ds-track-row');
 await host.getByRole('button',{name:'Поделиться Test song one',exact:true}).click();
 const sheet=host.getByRole('dialog',{name:'Поделиться песней',exact:true});
 await expect(sheet).toBeVisible();
 await expect(sheet).not.toHaveAttribute('data-glass-host',/.*/);
 await consistent('.song-spotlight');
 await sheet.getByRole('button',{name:'Закрыть',exact:true}).click();
 await expect(sheet).toHaveCount(0);
 await page.route(/^https:\/\/[^/]+\/demo\/artists\/popular(?:\?|$)/,r=>r.fulfill({json:{artistId:'42',name:'Test',items:[{providerTrackId:'102',title:'Plain preview',artist:'Test',durationMs:8000,providerLyricsFormat:'TEXT'}],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.route(/^https:\/\/[^/]+\/demo\/karaoke\/status(?:\?|$)/,r=>r.fulfill({json:{state:'none'},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.goto('/#/artist/Test?author_id=42');
 await host.getByRole('button',{name:'Популярные песни'}).click();
 const action=host.locator('.track-row').filter({hasText:'Plain preview'}).getByRole('button',{name:'Создать караоке',exact:true});
 await expect(action).toBeVisible();
 await expect(action).toHaveCSS('box-shadow','none');
 await expect(action).toHaveCSS('border-top-left-radius','0px');
 await expect(action).toHaveCSS('border-top-width','0px');
 await expect(action).toHaveCSS('backdrop-filter','none');
 await expect(action).toHaveCSS('appearance','none');
 await expect(action).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 await expect(host.locator('.icon-button[data-glass-host],.track-queue-action[data-glass-host]')).toHaveCount(0);
});
