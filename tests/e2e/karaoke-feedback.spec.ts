import {test,expect} from '@playwright/test';
import {mockApi,pair} from './fixture';
test('ordinary synced song can report karaoke to the support bot with explicit consent',async({page})=>{
 await mockApi(page,'accepted');let posts=0;
 await page.route(/\/demo\/karaoke\/feedback$/,async route=>{
  const req=route.request();
  const headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  posts++;expect(req.headers().authorization).toBeTruthy();
  const data=req.postDataJSON();
  expect(data).toMatchObject({trackId:'101',pairId:pair,rating:2,reasons:['text_behind'],comment:'Test report',positionMs:null});
  expect(data.idempotencyKey).toMatch(/^[a-f0-9-]{36}$/);
  return route.fulfill({headers,json:{accepted:true,number:42}});
 });
 await page.setViewportSize({width:320,height:844});await page.goto('/#/track/101');
 const entry=page.locator('.karaoke-screen').getByRole('button',{name:'Сообщить о проблеме караоке',exact:true});
 await expect(entry).toBeVisible();const box=(await entry.boundingBox())!;expect(box.width).toBeGreaterThanOrEqual(44);expect(box.x+box.width).toBeLessThanOrEqual(320);
 await entry.click();
 const report=page.getByRole('dialog',{name:'Сообщить о проблеме караоке',exact:true});
 await expect(report).toBeVisible();expect(posts).toBe(0);
 await expect(report.locator('.ds-dialog-heading button')).toHaveCount(0);
 await expect(report.locator('.karaoke-feedback-footer').getByRole('button',{name:'Закрыть',exact:true})).toBeInViewport();
 await expect(report.getByText('Обращение увидят сотрудники поддержки AnyMinus в Telegram.')).toBeVisible();
 await expect(report.getByRole('checkbox',{name:/Приложить позицию песни/})).not.toBeChecked();
 const stars=report.locator('.karaoke-feedback-stars label');
 expect(await stars.count()).toBe(5);
 const first=(await stars.first().boundingBox())!,last=(await stars.last().boundingBox())!;
 expect(Math.abs(first.y-last.y)).toBeLessThan(2);
 expect(first.height).toBeGreaterThanOrEqual(44);
 await report.getByRole('radio',{name:'2 ★',exact:true}).check();
 await expect(report.getByText('Петь неудобно',{exact:true})).toBeVisible();
 await report.getByRole('checkbox',{name:'Текст отстаёт от музыки',exact:true}).check();
 await expect(report.getByRole('textbox',{name:'Комментарий'})).toBeHidden();
 await expect(report.getByRole('button',{name:'Отправить в поддержку',exact:true})).toBeInViewport();
 await report.getByRole('button',{name:'Добавить комментарий'}).click();
 await report.getByRole('textbox',{name:'Комментарий'}).fill('Test report');
 await report.getByRole('button',{name:'Отправить в поддержку',exact:true}).click();
 await expect(report.getByRole('status')).toHaveText('Спасибо за обратную связь! Служба поддержки обязательно проверит информацию.');
 await expect(report).not.toContainText('#42');
 await expect(report.locator('.ds-dialog-heading button')).toHaveCount(0);
 await expect(report.locator('.karaoke-feedback-footer')).toHaveCount(0);
 const close=report.getByRole('button',{name:'Закрыть',exact:true});await expect(close).toHaveClass('ds-dismiss-handle');
 await expect(close).toBeInViewport();
 await expect(close).toBeFocused();
 await page.keyboard.press('Tab');await expect(close).toBeFocused();
 await page.keyboard.press('Shift+Tab');await expect(close).toBeFocused();
 const closeBox=(await close.boundingBox())!;expect(closeBox.height).toBeGreaterThanOrEqual(48);
 await page.keyboard.press('Enter');await expect(report).toBeHidden();await expect(entry).toBeFocused();
 await entry.click();await expect(report.getByRole('radio',{name:'2 ★',exact:true})).not.toBeChecked();
 await expect(report.getByRole('button',{name:'Отправить в поддержку',exact:true})).toBeDisabled();
 await report.getByRole('button',{name:'Закрыть',exact:true}).click();await expect(report).toBeHidden();
 expect(posts).toBe(1);
});

test('unconfirmed karaoke report never shows the success message',async({page})=>{
 await mockApi(page,'accepted');
 await page.route(/\/demo\/karaoke\/feedback$/,async route=>{
  const req=route.request();
  const headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  return route.fulfill({headers,json:{accepted:true}});
 });
 await page.goto('/#/track/101');
 await page.locator('.karaoke-screen').getByRole('button',{name:'Сообщить о проблеме караоке',exact:true}).click();
 const report=page.getByRole('dialog',{name:'Сообщить о проблеме караоке',exact:true});
 await report.getByRole('radio',{name:'2 ★',exact:true}).check();
 await report.getByRole('button',{name:'Отправить в поддержку',exact:true}).click();
 await expect(report.getByRole('alert')).toHaveText('Не удалось подтвердить отправку в поддержку.');
 await expect(report.getByText('Спасибо за обратную связь!',{exact:false})).toHaveCount(0);
 await expect(report.getByRole('radio',{name:'2 ★',exact:true})).toBeChecked();
 await expect(report.getByRole('button',{name:'Отправить в поддержку',exact:true})).toBeEnabled();
});

test('player onboarding stays below the karaoke quality modal and returns after closing',async({page})=>{
 await mockApi(page,'accepted');await page.setViewportSize({width:390,height:844});await page.goto('/#/track/101');
 const coach=page.locator('.player-coach-help');
 const entry=page.locator('.karaoke-screen').getByRole('button',{name:'Сообщить о проблеме караоке',exact:true});
 await expect(coach).toBeVisible();await expect(entry).toBeVisible();
 // Keep the stacking-order fallback for older WebKit without :has().
 expect(await page.locator('.player-coach-layer').evaluate(el=>Number(getComputedStyle(el).zIndex))).toBeLessThan(await page.locator('.karaoke-header').evaluate(el=>Number(getComputedStyle(el).zIndex)));
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});
  await expect(page.locator('.karaoke-header .karaoke-report-action')).toHaveCount(0);
  const lyrics=page.locator('.karaoke-lyrics');
  // Wait for the existing coach ResizeObserver to settle after each resize.
  await expect.poll(async()=>{const h=await coach.boundingBox(),r=await entry.boundingBox();return !!h&&!!r&&Math.abs(h.x-r.x)<1&&Math.abs(r.y-h.y-h.height-4)<1}).toBe(true);
  const h=(await coach.boundingBox())!,r=(await entry.boundingBox())!,l=(await lyrics.boundingBox())!;
  expect(h.width).toBeGreaterThanOrEqual(44);expect(h.height).toBeGreaterThanOrEqual(44);
  expect(r.width).toBeGreaterThanOrEqual(44);expect(r.height).toBeGreaterThanOrEqual(44);
  expect(h.y).toBeGreaterThanOrEqual(l.y);expect(r.y+r.height).toBeLessThanOrEqual(l.y+l.height);
  expect(r.x+r.width).toBeLessThanOrEqual(l.x+l.width);
  const style=(el:Element)=>{const s=getComputedStyle(el);return {color:s.color,background:s.backgroundColor,shadow:s.boxShadow}};
  const helpStyle=await coach.evaluate(style),reportStyle=await entry.evaluate(style);
  expect(reportStyle).toEqual(helpStyle);expect(helpStyle.background).toBe('rgba(0, 0, 0, 0)');expect(helpStyle.shadow).toBe('none');
  await entry.click();
  const report=page.getByRole('dialog',{name:'Сообщить о проблеме караоке',exact:true});
  await expect(report).toBeVisible();await expect(coach).toBeHidden();
  await report.getByRole('button',{name:'Закрыть',exact:true}).click();
  await expect(report).toHaveCount(0);await expect(coach).toBeVisible();
 }
 await coach.click();await expect(page.locator('.player-coach-panel')).toBeVisible();
 await page.getByRole('button',{name:'Закрыть подсказки',exact:true}).click();await expect(coach).toBeVisible();
});

test('player tour explains the quality report at the triangle without submitting feedback',async({page})=>{
 await mockApi(page,'accepted');await page.setViewportSize({width:390,height:844});await page.goto('/#/track/101');
 const entry=page.locator('.karaoke-report-action'),coach=page.locator('.player-coach-help'),tip=page.locator('.player-coach-panel');
 await expect(entry).toBeVisible();await coach.click();await expect(tip).toBeVisible();
 for(let i=0;i<8&&await tip.getAttribute('data-step')!=='quality';i++)await tip.getByRole('button',{name:'Далее',exact:true}).click();
 await expect(tip).toHaveAttribute('data-step','quality');
 await expect(entry).toHaveAttribute('data-player-coach-target','true');
 await expect(tip.getByText('Сообщить о проблеме караоке',{exact:true})).toBeVisible();
 await expect(tip.getByRole('status')).toContainText(/Нажмите\s+на\s+треугольник/);
 await expect(tip.locator('.help-bubble-tail')).toBeVisible();
 await expect(page.getByRole('dialog',{name:'Сообщить о проблеме караоке',exact:true})).toHaveCount(0);
 await tip.getByRole('button',{name:'Далее',exact:true}).click();
 await expect(tip).toHaveAttribute('data-step','transport');
 await expect(entry).not.toHaveAttribute('data-player-coach-target','true');
 await tip.getByRole('button',{name:'Закрыть подсказки',exact:true}).click();
 await expect(coach).toBeVisible();await entry.click();
 await expect(page.getByRole('dialog',{name:'Сообщить о проблеме караоке',exact:true})).toBeVisible();
});

for(const reducedMotion of ['no-preference','reduce'] as const)test('karaoke reasons follow the rating and never leak into five-star feedback ('+reducedMotion+')',async({page})=>{
 await page.emulateMedia({reducedMotion});
 await mockApi(page,'accepted');let posts=0;
 await page.route(/\/demo\/karaoke\/feedback$/,async route=>{
  const req=route.request();
  const headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  posts++;expect(req.postDataJSON()).toMatchObject({trackId:'101',pairId:pair,rating:5,reasons:[],comment:'Excellent',positionMs:null});
  return route.fulfill({headers,json:{accepted:true,number:42}});
 });
 await page.setViewportSize({width:320,height:844});await page.goto('/#/track/101');
 const entry=page.locator('.karaoke-screen').getByRole('button',{name:'Сообщить о проблеме караоке',exact:true});
 await entry.click();
 const report=page.getByRole('dialog',{name:'Сообщить о проблеме караоке',exact:true});
 const wrap=report.locator('.karaoke-feedback-reasons-wrap'),fieldset=wrap.locator('fieldset');
 const reason=report.getByRole('checkbox',{name:'Текст отстаёт от музыки',exact:true});
 const selectRating=(n:number)=>report.getByRole('radio',{name:n+' ★',exact:true}).check();
 await expect(wrap).toBeHidden();await expect(wrap).toHaveAttribute('aria-hidden','true');
 await expect(fieldset).toHaveAttribute('disabled','');await expect(fieldset.locator('input[type=checkbox]').first()).toBeDisabled();await expect(reason).toHaveCount(0);
 await expect.poll(()=>wrap.evaluate(el=>el.getBoundingClientRect().height)).toBe(0);
 await expect(report.getByRole('button',{name:'Отправить в поддержку',exact:true})).toBeDisabled();
 await selectRating(5);await expect(wrap).toBeHidden();
 await expect(report.getByRole('button',{name:'Отправить в поддержку',exact:true})).toBeEnabled();
 for(const n of [1,2,3,4]){await selectRating(n);await expect(wrap).toBeVisible();await expect(wrap).toHaveAttribute('aria-hidden','false');await expect(reason).toBeEnabled()}
 await expect.poll(()=>wrap.evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThan(0);
 const duration=await wrap.evaluate(el=>getComputedStyle(el).transitionDuration);
 expect(reducedMotion==='reduce'?duration.split(',').every(x=>parseFloat(x)===0):duration.split(',').some(x=>parseFloat(x)>0)).toBe(true);
 await reason.check();await selectRating(5);await expect(wrap).toHaveAttribute('aria-hidden','true');await expect(fieldset).toHaveAttribute('disabled','');await expect(fieldset.locator('input[type=checkbox]').first()).toBeDisabled();await expect(wrap).toBeHidden();
 await expect.poll(()=>wrap.evaluate(el=>el.getBoundingClientRect().height)).toBe(0);
 await selectRating(2);await expect(reason).not.toBeChecked();
 await reason.check();await selectRating(5);await expect(wrap).toBeHidden();
 await report.getByRole('button',{name:'Добавить комментарий'}).click();
 await report.getByRole('textbox',{name:'Комментарий'}).fill('Excellent');
 await report.getByRole('button',{name:'Отправить в поддержку',exact:true}).click();
 await expect(report.getByRole('status')).toHaveText('Спасибо за обратную связь! Служба поддержки обязательно проверит информацию.');
 expect(posts).toBe(1);
 const handle=report.getByRole('button',{name:'Закрыть',exact:true});await expect(handle).toHaveClass('ds-dismiss-handle');
 const b=(await handle.boundingBox())!,x=b.x+b.width/2,y=b.y+b.height/2;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-24,{steps:4});await page.mouse.up();await expect(report).toBeVisible();
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+100,{steps:8});await page.mouse.up();await expect(report).toHaveCount(0);await expect(entry).toBeFocused();await entry.click();
 await expect(wrap).toBeHidden();await expect(fieldset).toHaveAttribute('disabled','');await expect(fieldset.locator('input[type=checkbox]').first()).toBeDisabled();
});

for(const feedbackRequired of [false,true]){
 test('generated lyrics show only the required synchronization survey (required='+feedbackRequired+')',async({page})=>{
  await mockApi(page,'accepted');
  await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,async route=>{
   const req=route.request(),headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'authorization, content-type, x-anyminus-media-ticket','Access-Control-Allow-Methods':'GET, OPTIONS'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   return route.fulfill({headers,json:{state:'available',format:'LRC',source:'external',timing:'line',timingOrigin:'aligned',reviewRequired:true,modelRevision:'a'.repeat(40),sourceBaseHash:'b'.repeat(64),generatedResultId:pair,sdkLyricsFormatAtGeneration:'NONE',generatedWithoutSdkText:true,reviewState:feedbackRequired?'unreviewed':'works',feedbackRequired,text:'Verified test line',lines:[{text:'Verified test line',startMs:100,endMs:null,startOrigin:'aligned'}]}});
  });
  await page.goto('/#/track/101');
  await expect(page.locator('.karaoke-lyrics').getByText('Verified test line',{exact:true})).toBeVisible();
  const top=page.locator('.karaoke-top'),triangle=page.locator('.karaoke-report-action');
  await expect(triangle).toBeVisible();
  await expect(top.getByRole('button',{name:'Исправить текст и таймкоды',exact:true})).toBeVisible();
  await expect(top.getByRole('button',{name:'Сообщить об ошибке текста',exact:true})).toHaveCount(0);
  await expect(top.getByRole('button',{name:'Оценить синхронизацию',exact:true})).toHaveCount(feedbackRequired?1:0);
  await triangle.click();
  await expect(page.getByRole('dialog',{name:'Сообщить о проблеме караоке',exact:true})).toBeVisible();
 });
}

// Guest must choose explicitly whether to authorize; no report is sent by opening the entry.
test('guest quality triangle opens the shared authorization offer and cancel preserves the player',async({page})=>{
 await mockApi(page,'guest');let posts=0;
 await page.route(/\/demo\/karaoke\/feedback$/,async route=>{if(route.request().method()==='POST')posts++;await route.abort()});
 await page.goto('/#/track/101');const entry=page.locator('.karaoke-screen').getByRole('button',{name:'Сообщить о проблеме караоке',exact:true});
 await expect(entry).toBeVisible();const url=page.url();await entry.click();
 const offer=page.getByRole('dialog',{name:'Необходима авторизация'});
 await expect(offer).toBeVisible();await expect(offer.getByText('Для отправки отзыва о качестве караоке войдите через Telegram.')).toBeVisible();
 await expect(offer.getByRole('button',{name:'Войти через Telegram',exact:true})).toBeVisible();
 await expect(page.getByRole('dialog',{name:'Сообщить о проблеме караоке',exact:true})).toHaveCount(0);
 await offer.getByRole('button',{name:'Отмена',exact:true}).click();await expect(offer).toHaveCount(0);await expect(entry).toBeVisible();expect(page.url()).toBe(url);expect(posts).toBe(0);
});
