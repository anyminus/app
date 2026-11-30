import {test,expect} from '@playwright/test';
for(const story of ['interactive','interactive-light'])test('untimed lyrics Storybook '+story,async({page})=>{
 await page.goto('/storybook/iframe.html?id=player-untimed-lyrics--'+story+'&viewMode=story');const lyrics=page.getByLabel('Lyrics',{exact:true}),slider=page.getByRole('slider',{name:'Song position'});await expect(lyrics.locator('[data-plain-line]')).toHaveCount(30);await slider.fill('1');await expect.poll(()=>lyrics.evaluate(el=>el.scrollTop)).toBe(0);await slider.fill('60');await expect.poll(()=>lyrics.evaluate(el=>el.scrollTop)).toBeGreaterThan(100);await slider.fill('0');await expect.poll(()=>lyrics.evaluate(el=>el.scrollTop)).toBe(0);
});
