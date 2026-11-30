import {test,expect,type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../stories/DesignSystem.stories.tsx',import.meta.url),'utf8');
const stories=[...source.matchAll(/^export const (\w+)\s*:/gm)].map(m=>m[1]);
const slug=(name:string)=>name.replace(/([a-z0-9])([A-Z])/g,'$1-$2').toLowerCase();
async function open(page:Page,name:string){
 await page.goto('/storybook/iframe.html?id=design-system-settings-and-navigation--'+slug(name)+'&viewMode=story');
 await expect(page.locator('#storybook-root .app').first()).toBeVisible();
 await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
}
for(const name of stories)test('Storybook '+name,async({page})=>{
 await open(page,name);await expect(page).toHaveScreenshot(slug(name)+'.png',{fullPage:true});
});
test('BottomSheet keyboard and expanded screenshot',async({page})=>{
 await open(page,'SettingsAndSheet');const opener=page.getByRole('button',{name:'Open sheet'});await opener.click();
 const sheet=page.getByRole('dialog',{name:'Example sheet'});await expect(sheet).toBeVisible();
 await page.keyboard.press('Tab');await expect(sheet.getByRole('button',{name:'Done'})).toBeFocused();
 await page.keyboard.press('Tab');await expect(sheet.getByRole('button',{name:'Done'})).toBeFocused();
 await expect(page).toHaveScreenshot('settings-sheet-open.png',{fullPage:true});
 await page.keyboard.press('Escape');await expect(sheet).toHaveCount(0);await expect(opener).toBeFocused();
});
test('sound disclosure opens by keyboard',async({page})=>{
 await open(page,'CollapsedSoundGroups');const details=page.locator('details.ds-settings-disclosure');await expect(details).toHaveCount(5);await expect(page.locator('details[open]')).toHaveCount(0);
 await details.first().locator('summary').press('Enter');await expect(details.first()).toHaveAttribute('open','');await expect(page.locator('details[open]')).toHaveCount(1);
 await expect(page).toHaveScreenshot('sound-group-open.png',{fullPage:true});
});
test('recording survey open state',async({page})=>{
 await open(page,'RecordingHeadphoneSurvey');await page.getByRole('button',{name:'Record video'}).click();await expect(page.getByRole('dialog')).toBeVisible();
 await expect(page).toHaveScreenshot('headphone-survey-open.png',{fullPage:true});
});
