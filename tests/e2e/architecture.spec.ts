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
  await expect(page.locator('#sceneCode')).toContainText('ALIGN');
  await page.locator('#next').click();
  await expect(page.locator('#sceneCode')).toContainText('VERIFY');
});

test('all twelve public journey chapters are navigable with reduced motion',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/architecture/');
 await expect(page.locator('#progress button')).toHaveCount(12);
 const segments=await page.locator('#progress button').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,height:r.height}}));
 expect(segments.every((r,i)=>r.y===segments[0].y&&r.height>=24&&(i===0||r.x>=segments[i-1].right))).toBe(true);
 for(let i=0;i<12;i++){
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
  await page.addInitScript(()=>{Object.defineProperty(document,'fullscreenEnabled',{configurable:true,get:()=>false});Object.defineProperty(Element.prototype,'requestFullscreen',{configurable:true,value:()=>Promise.reject(new Error('Native fullscreen unsupported'))})});
  await page.goto('/architecture/#stack');
  const atlas=page.locator('#systemAtlas'),button=page.getByRole('button',{name:'На весь экран',exact:true});
  await expect(button).toBeVisible();
  expect(await page.evaluate(()=>document.fullscreenEnabled)).toBe(false);
  await button.click();
  await expect(atlas).toHaveClass(/atlas-expanded/);
  await page.keyboard.press('Escape');
  await expect(atlas).not.toHaveClass(/atlas-expanded/);
  await expect(button).toHaveAttribute('aria-pressed','false');
 });
});

test('architecture language selector localizes page, map, chapters and remembers choice',async({page})=>{
 test.setTimeout(90000);
 await page.goto('/architecture/');
 const picker=page.locator('#languagePicker');
 await expect(picker.locator('option')).toHaveCount(5);
 const cases=[
 ['en','Inside the system','AnyMinus — inside the system','One tap sets an entire system in motion.'],
 ['de','Das System im Inneren','AnyMinus — das System im Inneren','Ein Tippen setzt ein ganzes System in Gang.'],
 ['es','Dentro del sistema','AnyMinus — dentro del sistema','Un toque pone en marcha todo un sistema.'],
 ['el','Μέσα στο σύστημα','AnyMinus — μέσα στο σύστημα','Ένα άγγιγμα ενεργοποιεί ολόκληρο το σύστημα.'],
 ['ru','Что внутри системы','AnyMinus — что внутри системы','Один тап запускает целую систему.']
 ];
 for(const [lang,heading,mapTitle,chapter] of cases){
  await picker.selectOption(lang);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(page.locator('#stack h2')).toHaveText(heading);
  await expect(page.locator('#chapterTitle')).toHaveText(chapter);
  const frame=page.locator('#systemAtlas iframe');
  await frame.scrollIntoViewIfNeeded();
  await expect.poll(()=>frame.evaluate(el=>(el as HTMLIFrameElement).contentDocument?.title||'')).toContain(mapTitle);
  expect(await page.locator('body').evaluate(el=>el.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
 }
 await picker.selectOption('en');
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await page.goto('/architecture/');
 await expect(page.locator('html')).toHaveAttribute('lang','en');
});

 test('new chapters expose AI timing, native sharing and audience growth',async({page})=>{
  await page.goto('/architecture/?chapter=4');
  await expect(page.locator('#sceneCode')).toContainText('ALIGN');
  await expect(page.locator('#chapterLead')).toContainText('W2V-BERT');
  await page.locator('#chapterList button').nth(9).click();
  await expect(page.locator('#sceneCode')).toContainText('STORIES');
  await expect(page.locator('#chapterLead')).toContainText('Telegram Premium');
  await page.locator('#chapterList button').nth(10).click();
  await expect(page.locator('#sceneCode')).toContainText('GROWTH');
  await page.locator('#languagePicker').selectOption('en');
  await expect(page.locator('#sceneCode')).toContainText('GROWTH');
  await expect(page.locator('#chapterTitle')).toContainText('new singer');
 });
