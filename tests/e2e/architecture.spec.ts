import {test,expect} from '@playwright/test';
test('public architecture embeds the generated Archify viewer instead of the card grid',async({page})=>{
  const response=await page.goto('/architecture/');
  expect(response?.ok()).toBeTruthy();
  await expect(page.locator('#stack h2')).toHaveText('Что внутри системы');
  await expect(page.locator('#catalog')).toHaveCount(0);
  const frame=page.locator('#stack iframe');
  await frame.scrollIntoViewIfNeeded();
  await expect(frame).toBeVisible();
  await expect(page.frameLocator('#stack iframe').locator('svg').first()).toBeAttached({timeout:20000});
  expect(await page.request.get('/architecture/archify-license.txt').then(r=>r.ok())).toBeTruthy();
  expect(await page.locator('body').evaluate(el=>el.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await page.locator('#progress button').nth(3).click();
  await expect(page.locator('#sceneCode')).toContainText('INFERENCE');
  await page.locator('#next').click();
  await expect(page.locator('#sceneCode')).toContainText('VERIFY');
});
