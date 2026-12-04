import {test,expect} from '@playwright/test';
for(const story of ['states','states-light'])test('unified lyrics statuses '+story,async({page})=>{
 await page.goto('/storybook/iframe.html?id=player-lyrics-preparation--'+story+'&viewMode=story');
 await expect(page.locator('.track-ready')).toHaveCount(5);
 const status=page.locator('.track-ready').first();
 await expect(status).toHaveAttribute('role','status');
 await expect(status).toHaveClass(/track-ready-unverified/);
 await expect(page.locator('.track-ready-plain')).toHaveCount(0);
 const labels=await page.locator('.track-ready').allTextContents();expect(labels[3]).toBe(labels[4]);
});

for(const story of ['external-text-beta','external-text-beta-light'])test('external lyrics beta states '+story,async({page})=>{
 await page.goto('/storybook/iframe.html?id=player-lyrics-preparation--'+story+'&viewMode=story');
 await expect(page.locator('[data-beta-state]')).toHaveCount(5);
 await expect(page.locator('[data-beta-state="found"] button')).toHaveCount(0);
 await expect(page.locator('[data-beta-state="not_found"] button')).toBeVisible();
 await expect(page.locator('[data-beta-state="unavailable"] button')).toBeVisible();
 await expect(page.locator('[data-beta-state="disabled"] button')).toHaveCount(0);
});
