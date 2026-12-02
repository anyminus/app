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

test('all nine public journey chapters are navigable with reduced motion',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/architecture/');
 for(let i=0;i<9;i++){
  await page.locator('#progress button').nth(i).click();
  await expect(page.locator('#sceneCode')).toContainText(String(i+1).padStart(2,'0'));
  await expect(page.locator('#next')).toBeVisible();
  expect(await page.locator('body').evaluate(el=>el.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
 }
 await page.locator('#next').click();
 await expect(page.locator('#stack')).toBeInViewport();
});

test.describe('desktop architecture fullscreen',()=>{
 test.use({viewport:{width:1440,height:900},isMobile:false,hasTouch:false,deviceScaleFactor:1});
 test('map fills the viewport, preserves the iframe and exits through its own button',async({page})=>{
  await page.goto('/architecture/#stack');
  const atlas=page.locator('#systemAtlas'),button=page.getByRole('button',{name:'На весь экран',exact:true});
  await expect(button).toBeVisible();
  await button.click();
  const exit=page.getByRole('button',{name:'Выйти из полноэкранного режима',exact:true});
  await expect(exit).toHaveAttribute('aria-pressed','true');
  await expect.poll(()=>atlas.evaluate(el=>document.fullscreenElement===el||el.classList.contains('atlas-expanded'))).toBe(true);
  await expect.poll(()=>atlas.evaluate(el=>{const r=el.getBoundingClientRect();return Math.abs(r.width-innerWidth)<=2&&Math.abs(r.height-innerHeight)<=2})).toBe(true);
  await expect(page.frameLocator('#systemAtlas iframe').locator('svg').first()).toBeAttached({timeout:20000});
  await exit.click();
  await expect(button).toHaveAttribute('aria-pressed','false');
  await expect(atlas).not.toHaveClass(/atlas-expanded/);
 });
 test('unsupported native fullscreen uses viewport fallback and Escape closes it',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(Document.prototype,'fullscreenEnabled',{configurable:true,get:()=>false}));
  await page.goto('/architecture/#stack');
  const atlas=page.locator('#systemAtlas'),button=page.getByRole('button',{name:'На весь экран',exact:true});
  await button.click();
  await expect(atlas).toHaveClass(/atlas-expanded/);
  await page.keyboard.press('Escape');
  await expect(atlas).not.toHaveClass(/atlas-expanded/);
  await expect(button).toHaveAttribute('aria-pressed','false');
 });
});
