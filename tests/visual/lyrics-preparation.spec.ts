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
