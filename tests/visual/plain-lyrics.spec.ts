import {test,expect} from '@playwright/test';
for(const story of ['interactive','interactive-light'])test('untimed lyrics Storybook '+story,async({page})=>{
 await page.goto('/storybook/iframe.html?id=player-untimed-lyrics--'+story+'&viewMode=story');const lyrics=page.getByLabel('Lyrics',{exact:true}),slider=page.getByRole('slider',{name:'Song position'});await expect(lyrics.locator('[data-plain-line]')).toHaveCount(30);const marker=lyrics.locator('.plain-lyric-position');await expect(marker).toHaveCSS('border-top-width','1px');await expect(marker).toHaveCSS('opacity','0.4');
 const centerError=()=>lyrics.evaluate(el=>{const r=el.getBoundingClientRect(),first=el.querySelector('[data-plain-line]')!.getBoundingClientRect();return Math.abs(first.top+first.height/2-(r.top+el.clientTop+el.clientHeight/2));});
 await expect.poll(centerError).toBeLessThan(2);
 const y=()=>marker.evaluate(el=>parseFloat((el as HTMLElement).style.top));
 const start=await y();await slider.fill('1');await expect.poll(y).toBeGreaterThan(start);await expect(marker).toHaveAttribute('data-line','0');const quarter=await y();await slider.fill('2');await expect.poll(y).toBeGreaterThan(quarter);await expect(marker).toHaveAttribute('data-line','0');await expect.poll(()=>lyrics.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);await slider.fill('60');await expect.poll(()=>lyrics.evaluate(el=>el.scrollTop)).toBeGreaterThan(100);await slider.fill('0');await expect.poll(()=>lyrics.evaluate(el=>el.scrollTop)).toBe(0);
});
