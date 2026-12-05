import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

test('Mini App retains native back after reload without launch data or auth session, even with late SDK',async({page})=>{
 await mockApi(page,'accepted',false,undefined,'delayed');
 await page.setViewportSize({width:390,height:844});
 await page.goto('/#/profile');
 await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.getByRole('button',{name:'Настройки',exact:true}).click();
 await expect(page).toHaveURL(/#\/settings$/);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 // Simulate reload after the SPA consumed Telegram's initial launch fragment
 // and the independent verified session is absent. Only the UI marker survives.
 await page.evaluate(()=>{sessionStorage.removeItem('anyminus:telegram-mini-session-v1');});
 await page.reload();
 await expect(page).toHaveURL(/#\/settings$/);
 await expect(page.getByRole('heading',{name:'Настройки',exact:true})).toHaveCount(1);
 await expect(page.getByRole('button',{name:'Назад',exact:true})).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 await page.evaluate(()=>Reflect.get(window,'__testNativeBack').press());
 await expect(page).toHaveURL(/#\/profile$/);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(false);
});


test('native activation restores a stale visible SDK button and its lost listener without a browser lifecycle event',async({page})=>{
 await mockApi(page,'accepted',false,undefined,'supported');
 await page.setViewportSize({width:390,height:844});await page.goto('/#/profile');
 await page.getByRole('button',{name:'Настройки',exact:true}).click();await expect(page).toHaveURL(/#\/settings$/);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 // Allow the initial bounded synchronization to settle before simulating a
 // Telegram-only minimize/reopen with no focus or visibilitychange.
 await page.waitForTimeout(350);
 await page.evaluate(()=>{const back=Reflect.get(window,'__testNativeBack');back.loseBridge();back.activate()});
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 await page.evaluate(()=>Reflect.get(window,'__testNativeBack').press());
 await expect(page).toHaveURL(/#\/profile$/);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(false);
 await page.getByRole('button',{name:'Настройки',exact:true}).click();await expect(page).toHaveURL(/#\/settings$/);
 await page.waitForTimeout(350);
 await page.evaluate(()=>{const back=Reflect.get(window,'__testNativeBack');back.loseListener();window.dispatchEvent(new Event('pageshow'))});
 await page.evaluate(()=>Reflect.get(window,'__testNativeBack').press());await expect(page).toHaveURL(/#\/profile$/);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').activationListeners)).toBe(1);
 await expect(page.getByRole('button',{name:'Назад',exact:true})).toHaveCount(0);
});

test('native Back retains search and artist ancestry after reload and activation',async({page})=>{
 await mockApi(page,'accepted',false,undefined,'supported');
 await page.setViewportSize({width:390,height:844});await page.goto('/#/search');
 await expect(page.getByRole('heading',{name:'Поиск',exact:true})).toBeVisible();await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 await page.evaluate(()=>{location.hash='#/artist/Test%20artist?author_id=42'});
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 await expect.poll(()=>page.evaluate(()=>window.history.state?.anyminusNavigation?.current)).toBe('#/artist/Test%20artist?author_id=42');
 await page.evaluate(()=>{location.hash='#/track/101'});
 await expect.poll(()=>page.evaluate(()=>window.history.state?.anyminusNavigation?.stack)).toEqual(['#/search','#/artist/Test%20artist?author_id=42','#/track/101']);
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>window.history.state?.anyminusNavigation?.active)).toBe('search');
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 await page.evaluate(()=>{const back=Reflect.get(window,'__testNativeBack');back.loseBridge();back.activate();back.press()});
 await expect(page).toHaveURL(/#\/artist\/Test%20artist\?author_id=42$/);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').activationListeners)).toBe(1);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(true);
 await page.evaluate(()=>Reflect.get(window,'__testNativeBack').press());
 await expect(page).toHaveURL(/#\/search$/);await expect(page.getByRole('textbox',{name:'Поиск песни'})).toHaveValue('');
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__testNativeBack').visible)).toBe(false);
});
