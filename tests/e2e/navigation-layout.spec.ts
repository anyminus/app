import {mockApi} from './fixture';
import {test,expect} from '@playwright/test';
test('bottom navigation is compact and keeps usable touch targets',async({page})=>{
 for(const size of [{width:390,height:664},{width:320,height:568},{width:667,height:375}]){
 await page.setViewportSize(size);await page.goto('/#/profile');
 const nav=page.getByRole('navigation',{name:'Навигация'});await expect(nav).toBeVisible();await expect(nav.getByRole('button',{name:'Профиль'})).toHaveAttribute('aria-current','page');await expect(page.locator('.ds-settings-group')).toHaveCount(4);
 const b=await nav.boundingBox();expect(b!.height).toBeCloseTo(60,0);expect(b!.y+b!.height).toBeCloseTo(size.height-6,0);expect(b!.x).toBeGreaterThanOrEqual(8);expect(b!.x+b!.width).toBeLessThanOrEqual(size.width-8);
 const buttons=await nav.getByRole('button').all();expect(buttons).toHaveLength(4);
 for(const button of buttons){const r=await button.boundingBox();expect(r!.height).toBeGreaterThanOrEqual(44);expect(r!.width).toBeGreaterThanOrEqual(44)}
 const selected=nav.getByRole('button',{name:'Профиль'});const inactive=nav.getByRole('button',{name:'Главная'});
 await expect(selected).toHaveCSS('border-top-left-radius','999px');await expect(selected).not.toHaveCSS('background-color','rgba(0, 0, 0, 0)');await expect(inactive).toHaveCSS('background-color','rgba(0, 0, 0, 0)');await expect(selected.locator('.ds-nav-indicator')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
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
 await mockApi(page);await page.setViewportSize({width:768,height:1024});await page.goto('/#/profile');
 const nav=page.getByRole('navigation'),app=page.locator('.app');await expect(app).toHaveCSS('max-width','720px');
 for(let i=0;i<2;i++){const b=await nav.boundingBox();expect(b!.x).toBeGreaterThanOrEqual(24);expect(b!.x+b!.width).toBeLessThanOrEqual(744);await page.getByRole('button',{name:'Сменить тему'}).click()}
});

test('profile uses grouped surfaces and accessible settings links on compact screens',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:320,height:664});await page.goto('/#/profile');
 const profile=page.locator('.ds-profile');await expect(profile.locator('.ds-profile-summary')).toBeVisible();await expect(profile.locator('.stats strong')).toHaveCount(2);
 await expect(profile.getByRole('progressbar',{name:'Кеш аудиодорожек'})).toBeVisible();
 for(const button of await profile.locator('.ds-settings-link').all()){const r=await button.boundingBox();expect(r!.height).toBeGreaterThanOrEqual(44)}
 for(const width of [320,390,540]){await page.setViewportSize({width,height:664});await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);await profile.getByRole('button',{name:'Сменить тему'}).click()}
 await profile.getByRole('button',{name:'Настройки',exact:true}).click();await expect(page).toHaveURL(/#\/settings$/);
});

test('lyrics notifications open a separate profile subroute with count and removal',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:320,height:664});
 await page.addInitScript(()=>{localStorage.setItem('anyminus:lyrics-subscriptions',JSON.stringify({'102':{state:'waiting',track:{providerTrackId:'102',title:'Waiting lyrics',artist:'Test artist',durationMs:8000}}}))});
 await page.goto('/#/profile');const link=page.getByRole('button',{name:'Уведомления о текстах',exact:true});await expect(link).toHaveAttribute('aria-description','1');await expect(page.locator('.ds-profile .lyric-notice-row')).toHaveCount(0);await link.click();await expect(page).toHaveURL(/#\/lyrics-notifications$/);await expect(page.getByRole('navigation').getByRole('button',{name:'Профиль',exact:true})).toHaveAttribute('aria-current','page');await expect(page.getByText('Waiting lyrics',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Удалить подписку'}).click();await expect(page.getByText('Пока пусто.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Назад',exact:true}).click();await expect(page).toHaveURL(/#\/profile$/);await expect(link).toHaveCount(0);
});
