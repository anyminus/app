import {mockApi,mockFullAdminAccess} from './fixture';
import {test,expect} from '@playwright/test';
test('bottom navigation is compact and keeps usable touch targets',async({page})=>{
 await mockApi(page);
 for(const size of [{width:390,height:664},{width:320,height:568},{width:540,height:720}]){
 await page.setViewportSize(size);await page.goto('/#/profile');
 const nav=page.getByRole('navigation',{name:'Навигация'});await expect(page.locator('.portrait-notice')).toHaveCount(0);await expect(nav).toBeVisible();await expect(nav.getByRole('button',{name:'Профиль'})).toHaveAttribute('aria-current','page');await expect(page.locator('.ds-profile-summary')).toBeVisible();await expect(page.locator('.ds-profile .ds-settings-group')).toHaveCount(0);await expect(page.locator('.ds-profile-heading').getByRole('button',{name:'Настройки',exact:true})).toBeVisible();
 const b=await nav.boundingBox();expect(b!.height).toBeCloseTo(60,0);expect(b!.y+b!.height).toBeCloseTo(size.height-6,0);expect(b!.x).toBeGreaterThanOrEqual(8);expect(b!.x+b!.width).toBeLessThanOrEqual(size.width-8);
 const buttons=await nav.getByRole('button').all();expect(buttons).toHaveLength(4);
 for(const button of buttons){const r=await button.boundingBox();expect(r!.height).toBeGreaterThanOrEqual(44);expect(r!.width).toBeGreaterThanOrEqual(44)}
 const selected=nav.getByRole('button',{name:'Профиль'});const inactive=nav.getByRole('button',{name:'Главная'});
 await expect(selected).toHaveCSS('border-top-left-radius','999px');await expect(selected).toHaveCSS('background-color','rgba(0, 0, 0, 0)');const highlight=nav.locator('.ds-nav-highlight');await expect(highlight).toHaveCount(1);await expect(highlight.locator('.ds-nav-highlight-fill')).not.toHaveCSS('background-color','rgba(0, 0, 0, 0)');await expect.poll(async()=>{const p=(await highlight.boundingBox())!,b=(await selected.boundingBox())!;return Math.max(Math.abs(p.x-b.x),Math.abs(p.width-b.width),Math.abs(p.y-b.y),Math.abs(p.height-b.height))}).toBeLessThanOrEqual(1);await expect(inactive).toHaveCSS('background-color','rgba(0, 0, 0, 0)');await expect(selected.locator('.ds-nav-indicator')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 const colors=await selected.evaluate(el=>[el,...el.querySelectorAll('span')].map(n=>getComputedStyle(n).color));expect(new Set(colors).size).toBe(1);
 await selected.click();await expect(page.getByRole('heading',{name:'Профиль',exact:true})).toBeVisible();
 }
});

test('floating tab bar respects bottom safe area and five-tab mode',async({page})=>{
 await page.setViewportSize({width:320,height:664});await page.addInitScript(()=>sessionStorage.setItem('anyminus:playlist-mode','1'));await page.goto('/#/profile');
 const nav=page.getByRole('navigation',{name:'Навигация'});await expect(nav.getByRole('button')).toHaveCount(5);
 await page.evaluate(()=>document.documentElement.style.setProperty('--am-tg-safe-bottom','20px'));
 const b=await nav.boundingBox();expect(b!.y+b!.height).toBeCloseTo(638,0);
 for(const button of await nav.getByRole('button').all()){const r=await button.boundingBox();expect(r!.width).toBeGreaterThanOrEqual(44);expect(r!.height).toBeGreaterThanOrEqual(44)}
});

test('glass navigation deforms, magnifies glyphs, retargets and respects reduced motion',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/#/profile');
 const nav=page.getByRole('navigation',{name:'Навигация'}),pill=nav.locator('.ds-nav-highlight'),fill=pill.locator('.ds-nav-highlight-fill'),glass=nav.locator('.ds-nav-glass'),glyphs=nav.locator('.ds-nav-glass-glyphs');
 await expect(pill).toHaveCount(1);await expect(glass).toHaveCSS('pointer-events','none');await expect(glyphs).toHaveCSS('pointer-events','none');
 const aligned=async()=>{const b=(await nav.locator('button[aria-current="page"]').boundingBox())!,p=(await pill.boundingBox())!;return Math.max(Math.abs(p.x-b.x),Math.abs(p.width-b.width))};
 await expect.poll(aligned).toBeLessThanOrEqual(1);
 const motion=await nav.evaluate(async el=>{
  const p=el.querySelector<HTMLElement>('.ds-nav-highlight')!,g=el.querySelector<HTMLElement>('.ds-nav-glass')!,glyph=el.querySelector<HTMLElement>('.ds-nav-glass-glyphs')!;
  const before=p.getBoundingClientRect(),target=el.querySelector<HTMLButtonElement>('button')!;target.click();
  let width=1,height=1,opacity=0,moved=false,clipped=false,lastMoving=0;
  await new Promise<void>(resolve=>{
   const begin=performance.now();const tick=()=>{const r=g.getBoundingClientRect(),alpha=Number(getComputedStyle(g).opacity);if(el.getAttribute('data-lens-moving')==='true'){lastMoving=performance.now()-begin;width=Math.max(width,r.width/before.width);height=Math.max(height,r.height/before.height);opacity=Math.max(opacity,alpha);moved ||= Math.abs(p.getBoundingClientRect().x-before.x)>2;clipped ||= alpha>.5&&getComputedStyle(glyph).clipPath!=='none'&&glyph.style.clipPath!==''}if(performance.now()-begin>600)resolve();else requestAnimationFrame(tick)};requestAnimationFrame(tick);
  });return {width,height,opacity,moved,clipped,lastMoving};
 });
 expect(motion.width).toBeGreaterThan(1.12);expect(motion.height).toBeGreaterThan(1.18);expect(motion.opacity).toBeGreaterThan(.6);expect(motion.moved).toBe(true);expect(motion.clipped).toBe(true);expect(motion.lastMoving).toBeLessThan(500);
 await expect(nav.getByRole('button',{name:'Главная',exact:true})).toHaveAttribute('aria-current','page');await expect(nav).not.toHaveAttribute('data-lens-moving','true');await expect.poll(aligned).toBeLessThanOrEqual(1);
 await nav.getByRole('button',{name:'Любимое',exact:true}).click();await nav.getByRole('button',{name:'Профиль',exact:true}).click();
 await expect(nav.getByRole('button',{name:'Профиль',exact:true})).toHaveAttribute('aria-current','page');await expect(nav).not.toHaveAttribute('data-lens-moving','true');await expect.poll(aligned).toBeLessThanOrEqual(1);await expect(glass).toHaveCSS('opacity','0');
 await page.emulateMedia({reducedMotion:'reduce'});await nav.getByRole('button',{name:'Главная',exact:true}).click();await expect.poll(aligned).toBeLessThanOrEqual(1);await expect(fill).toHaveCSS('transform','none');await expect(glass).toHaveCSS('display','none');await expect(nav).not.toHaveAttribute('data-lens-moving','true');
});

test('shared settings preserve native controls and keyboard operation',async({page})=>{
 await page.setViewportSize({width:320,height:664});await page.goto('/#/settings');
 const auto=page.getByRole('checkbox',{name:'Автопрокрутка'});const before=await auto.isChecked();await auto.focus();await auto.press('Space');expect(await auto.isChecked()).toBe(!before);
 const size=page.getByRole('slider',{name:'Размер текста'});await expect(size).toHaveClass('ds-slider');await size.fill('35');await expect(size).toHaveValue('35');await page.reload();await expect(size).toHaveValue('35');expect(await auto.isChecked()).toBe(!before);
});

test('tabs restore their nested route without reopening playback',async({page})=>{
 await mockApi(page);await page.goto('/#/profile');const nav=page.getByRole('navigation');
 await page.getByRole('button',{name:'Настройки',exact:true}).click();await expect(page).toHaveURL(/#\/settings$/);
 await nav.getByRole('button',{name:'Главная',exact:true}).click();await expect(page).toHaveURL(/#\/home$/);
 await nav.getByRole('button',{name:'Профиль',exact:true}).click();await expect(page).toHaveURL(/#\/settings$/);await expect(nav.getByRole('button',{name:'Профиль',exact:true})).toHaveAttribute('aria-current','page');
 await nav.getByRole('button',{name:'Профиль',exact:true}).click();await expect(page).toHaveURL(/#\/profile$/);
});
test('tablet portrait shell and navigation fit in both themes',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:768,height:1024});await page.goto('/#/settings');
 const nav=page.getByRole('navigation'),app=page.locator('.app');await expect(app).toHaveCSS('max-width','720px');
 for(let i=0;i<2;i++){const b=await nav.boundingBox();expect(b!.x).toBeGreaterThanOrEqual(24);expect(b!.x+b!.width).toBeLessThanOrEqual(744);await page.getByRole('button',{name:'Сменить тему'}).click()}
});

test('compact profile separates account actions and app settings',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:320,height:664});await page.goto('/#/profile');
 const profile=page.locator('.ds-profile');await expect(profile.locator('.ds-profile-summary')).toBeVisible();await expect(profile.locator('.stats strong')).toHaveCount(2);
 await expect(profile.getByRole('progressbar',{name:'Кеш аудиодорожек'})).toHaveCount(0);await expect(profile.getByRole('combobox',{name:'Режим аудиовыхода'})).toHaveCount(0);
 await expect(profile.getByRole('button',{name:'История',exact:true})).toHaveCount(0);
 await profile.getByRole('button',{name:'Открыть спетые песни'}).click();await expect(page).toHaveURL(/#\/history$/);await page.getByRole('button',{name:'Назад',exact:true}).click();
 await profile.getByRole('button',{name:'Открыть любимое'}).click();await expect(page).toHaveURL(/#\/favorites$/);await page.goto('/#/profile');
 for(const button of await profile.locator('.ds-settings-link,.ds-profile-actions button,.ds-stat-action').all()){const r=await button.boundingBox();expect(r!.height).toBeGreaterThanOrEqual(44)}
 await profile.getByRole('button',{name:'Настройки',exact:true}).click();await expect(page).toHaveURL(/#\/settings$/);
 await expect(page.getByRole('progressbar',{name:'Кеш аудиодорожек'})).toBeHidden();await page.locator('[data-settings-group="storage"]>summary').click();await expect(page.getByRole('progressbar',{name:'Кеш аудиодорожек'})).toBeVisible();
 for(const width of [320,390,540]){await page.setViewportSize({width,height:664});await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);await page.getByRole('button',{name:'Сменить тему'}).click()}
});

test('lyrics notifications open a separate profile subroute with count and removal',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:320,height:664});
 await page.addInitScript(()=>{localStorage.setItem('anyminus:lyrics-subscriptions',JSON.stringify({'102':{state:'waiting',track:{providerTrackId:'102',title:'Waiting lyrics',artist:'Test artist',durationMs:8000}}}))});
 await page.goto('/#/profile');const link=page.getByRole('button',{name:'Заявки на тексты',exact:true});await expect(link).toHaveAttribute('aria-description','1');await expect(page.locator('.ds-profile .lyric-notice-row')).toHaveCount(0);await link.click();await expect(page).toHaveURL(/#\/lyrics-notifications$/);await expect(page.getByRole('navigation').getByRole('button',{name:'Профиль',exact:true})).toHaveAttribute('aria-current','page');await expect(page.getByText('Waiting lyrics',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Отменить заявку'}).click();await expect(page.getByText('Пока пусто.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Назад',exact:true}).click();await expect(page).toHaveURL(/#\/profile$/);await expect(link).toHaveAttribute('aria-description','0');
});


test('portrait-only mobile guard blocks landscape interaction and restores portrait navigation',async({page})=>{
 await mockApi(page);
 // Explicit orientation events make this independent of Chromium's emulated
 // screen resize timing. Exercise the actual mobile guard, not a CSS bypass.
 await page.addInitScript(()=>{
  let orientation='portrait-primary';
  Object.defineProperty(screen.orientation,'type',{configurable:true,get:()=>orientation});
  Reflect.set(window,'__setTestOrientation',(type:string)=>{orientation=type;screen.orientation.dispatchEvent(new Event('change'));});
 });
 await page.setViewportSize({width:390,height:664});await page.goto('/#/profile');
 const nav=page.getByRole('navigation',{name:'Навигация'}),selected=nav.getByRole('button',{name:'Профиль',exact:true});
 await expect(selected).toHaveAttribute('aria-current','page');
 // Wait for Telegram/browser mode initialization before rotating.
 await expect(page.getByRole('button',{name:'Войти через Telegram',exact:true})).toBeVisible();
 await page.setViewportSize({width:667,height:375});
 await page.evaluate(()=>Reflect.get(window,'__setTestOrientation')('landscape-primary'));
 const guard=page.locator('.portrait-notice');
 await expect(guard).toBeVisible();
 await expect(guard).toContainText('Поверните телефон вертикально');
 const bounds=(await guard.boundingBox())!;expect(bounds.width).toBeCloseTo(667,0);expect(bounds.height).toBeCloseTo(375,0);
 // Preserve compact geometry checks behind the guard, and verify the
 // overlay intercepts the navigation target instead of trying to click it.
 const bar=(await nav.boundingBox())!;expect(bar.height).toBeCloseTo(60,0);expect(bar.y+bar.height).toBeCloseTo(369,0);
 for(const button of await nav.getByRole('button').all()){const b=(await button.boundingBox())!;expect(b.width).toBeGreaterThanOrEqual(44);expect(b.height).toBeGreaterThanOrEqual(44)}
 expect(await selected.evaluate(el=>{const r=el.getBoundingClientRect();return !!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.portrait-notice')})).toBe(true);
 await page.setViewportSize({width:390,height:664});
 await page.evaluate(()=>Reflect.get(window,'__setTestOrientation')('portrait-primary'));
 await expect(guard).toHaveCount(0);await selected.click();await expect(page.getByRole('heading',{name:'Профиль',exact:true})).toBeVisible();
});

test('verified admin profile architecture link and settings icons are centered',async({page})=>{
 await mockApi(page,'accepted');await mockFullAdminAccess(page);await page.setViewportSize({width:320,height:664});await page.goto('/#/profile');
 const profile=page.locator('.ds-profile'),link=profile.getByRole('link',{name:'Архитектура проекта',exact:true});await expect(link).toHaveAttribute('href','https://anyminus.github.io/app/architecture/');await expect(link).toHaveAttribute('target','_blank');await expect(link).toHaveAttribute('rel','noopener noreferrer');
 await expect(profile.locator('.ds-version')).toBeVisible();await link.scrollIntoViewIfNeeded();const b=(await link.boundingBox())!,v=(await profile.locator('.ds-version').boundingBox())!;expect(b.height).toBeGreaterThanOrEqual(44);expect(b.y+b.height).toBeLessThanOrEqual(v.y);
 for(const icon of await profile.locator('.ds-settings-icon,.ds-stat-icon').all()){const box=(await icon.boundingBox())!,svg=(await icon.locator('svg').boundingBox())!;expect(Math.abs((box.x+box.width/2)-(svg.x+svg.width/2))).toBeLessThan(1);expect(Math.abs((box.y+box.height/2)-(svg.y+svg.height/2))).toBeLessThan(1)}
 await profile.getByRole('button',{name:'Настройки',exact:true}).click();const language=page.getByRole('combobox',{name:'Язык приложения'});await language.selectOption('en');await page.goto('/#/profile');await expect(profile.getByRole('link',{name:'Project architecture',exact:true})).toHaveAttribute('href','https://anyminus.github.io/app/architecture/');
});


test('official app icon is loaded in the home wordmark and platform manifest',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:320,height:664});await page.goto('/#/home');
 const icon=page.locator('.brand-header .ds-app-brand-icon');await expect(icon).toBeVisible();await expect.poll(()=>icon.evaluate((el:HTMLImageElement)=>el.complete&&el.naturalWidth>0)).toBe(true);
 expect((await icon.boundingBox())!.width).toBe(28);
 const res=await page.request.get(new URL('./manifest.webmanifest',page.url()).href);expect(res.ok()).toBe(true);expect((await res.json()).background_color).toBe('#101019');
});

test('theme value uses the same font size as its label in both themes',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:320,height:664});await page.goto('/#/settings');
 const row=page.getByRole('button',{name:'Сменить тему',exact:true});
 const label=row.locator('.ds-settings-copy'),value=row.locator('.ds-settings-value');
 await expect(row).toBeVisible();
 for(const theme of ['Тёмная','Светлая']){
  await expect(value).toHaveText(theme);
  const size=await label.evaluate(el=>getComputedStyle(el).fontSize);
  await expect(value).toHaveCSS('font-size',size);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await row.click();
 }
});
