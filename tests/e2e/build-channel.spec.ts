import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const {anyminusChannel}=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8')) as {anyminusChannel:string};
import {mockApi} from './fixture';
test('build channel marker follows the application into karaoke',async({page})=>{
 await mockApi(page);await page.goto('/');const experimental=anyminusChannel==='experimental';
 await expect(page.locator('.app')).toHaveAttribute('data-channel',anyminusChannel);
 await expect(page.locator('.experimental-label')).toHaveCount(experimental?1:0);
 const stripe=()=>page.evaluate(()=>getComputedStyle(document.documentElement,'::after').content);
 expect(await stripe()).toBe(experimental?'""':'none');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.locator('.karaoke-screen')).toBeVisible();
 expect(await stripe()).toBe(experimental?'""':'none');
});
