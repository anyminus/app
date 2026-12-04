import {test,expect} from '@playwright/test';
import {mockApi,songs,createMockProfileState} from './fixture';
test('ready notification header opens the complete list and dismisses grouped popups without removing songs',async({page})=>{
 await mockApi(page);
 await page.addInitScript(items=>{
  const key='anyminus:karaoke-notifications';
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(Object.fromEntries(items.map((s,i)=>[s.providerTrackId,{track:{...s,durationMs:8000},state:'ready',requestedAt:i+1}]))));
 },songs.slice(0,2));
 await page.goto('/');
 const push=page.locator('.karaoke-ready-notification');
 await expect(push).toBeVisible();
 await expect(push.getByRole('button',{name:'Все новые караоке'})).toContainText('ещё 1');
 await push.getByRole('button',{name:'Закрыть уведомление о караоке'}).click();
 await expect(push.getByRole('button',{name:'Все новые караоке'})).not.toContainText('ещё');
 await push.getByRole('button',{name:'Все новые караоке'}).click();
 await expect(page).toHaveURL(/#\/karaoke-ready$/);
 await expect(page.getByRole('heading',{name:'Новые караоке'})).toBeVisible();
 await expect(page.locator('.ds-notification-list .track-title')).toHaveCount(2);
 await expect(push).toHaveCount(0);
 await page.reload();
 await expect(page.locator('.ds-notification-list .track-title')).toHaveCount(2);
 await expect(push).toHaveCount(0);
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page).toHaveURL(/#\/track\/101$/);
});

test('authenticated ready list remains free of popups when cloud sync completes more orders',async({page})=>{
 const profile=createMockProfileState(),key='anyminus:karaoke-notifications';
 const entry=(i:number,state:'ready'|'waiting'='ready')=>({track:{...songs[i],durationMs:8000},state,requestedAt:i+100});
 profile.exists=true;profile.revision=1;profile.values[key]=JSON.stringify({'101':entry(0),'102':entry(1)});
 await mockApi(page,'accepted',false,undefined,undefined,profile);
 await page.goto('/#/profile');
 const popup=page.locator('.karaoke-ready-notification');
 await expect(popup).toBeVisible();
 await popup.getByRole('button',{name:'Все новые караоке'}).click();
 await expect(page).toHaveURL(/#\/karaoke-ready$/);await expect(popup).toHaveCount(0);
 await expect.poll(()=>Object.values(JSON.parse(profile.values[key]) as Record<string,{seen?:boolean}>).every(n=>n.seen===true)).toBe(true);
 // Simulate an independent server-side completion after entering the list.
 profile.values[key]=JSON.stringify({...JSON.parse(profile.values[key]),'103':entry(2)});
 profile.revision++;
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await expect(page.locator('.ds-notification-list .track-title')).toHaveCount(3);
 await expect(popup).toHaveCount(0);
 await expect.poll(()=>JSON.parse(profile.values[key])['103']?.seen).toBe(true);
 // The marker is persisted across account reload, not merely held in the UI.
 await page.reload();
 await expect(page.locator('.ds-notification-list .track-title')).toHaveCount(3);
 await expect(popup).toHaveCount(0);
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();
 await expect(popup).toHaveCount(0);
});
test('direct navigation to ready inbox reads the group without an overlay',async({page})=>{
 await mockApi(page);
 await page.addInitScript(items=>{const key='anyminus:karaoke-notifications';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(Object.fromEntries(items.map((s,i)=>[s.providerTrackId,{track:{...s,durationMs:8000},state:'ready',requestedAt:i+1}]))))},songs.slice(0,2));
 await page.goto('/#/karaoke-ready');
 await expect(page.locator('.ds-notification-list .track-title')).toHaveCount(2);
 await expect(page.locator('.karaoke-ready-notification')).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('anyminus:karaoke-notifications')??'{}') as Record<string,{seen?:boolean}>).every(n=>n.seen===true))).toBe(true);
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();
 await expect(page.locator('.karaoke-ready-notification')).toHaveCount(0);
});
