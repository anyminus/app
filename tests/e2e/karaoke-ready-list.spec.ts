import {test,expect} from '@playwright/test';
import {mockApi,songs} from './fixture';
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
