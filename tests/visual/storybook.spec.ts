import {test,expect,type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
import sharp from 'sharp';
const source=readFileSync(new URL('../../stories/DesignSystem.stories.tsx',import.meta.url),'utf8');
const sharingSource=readFileSync(new URL('../../stories/TelegramSharing.stories.tsx',import.meta.url),'utf8');
const sharingStories=[...sharingSource.matchAll(/^export const (\w+)\s*:/gm)].map(m=>m[1]);
const stories=[...source.matchAll(/^export const (\w+)\s*:/gm)].map(m=>m[1]).concat(sharingStories);
const slug=(name:string)=>name.replace(/([a-z0-9])([A-Z])/g,'$1-$2').toLowerCase();
async function open(page:Page,name:string){
 // Resolve the actual generated story ID, rather than approximating Storybook's
 // casing rules (e.g. AppIconsV13 becomes App Icons V 13).
 const response=await page.request.get('/storybook/index.json');
 expect(response.ok(),'Storybook index is available').toBe(true);
 const index=await response.json() as {entries:Record<string,{id:string;type:string;title:string}>};
 const prefix=sharingStories.includes(name)?'design-system-telegram-sharing--':'design-system-settings-and-navigation--';
 const normalize=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]/g,'');
 const candidates=Object.values(index.entries).filter(entry=>entry.type==='story'&&entry.id.startsWith(prefix)&&normalize(entry.id.slice(prefix.length))===normalize(name));
 expect(candidates.map(entry=>entry.id),'Unique generated Storybook ID for '+name).toHaveLength(1);
 await page.goto('/storybook/iframe.html?id='+encodeURIComponent(candidates[0].id)+'&viewMode=story');
 await expect(page.locator('#storybook-root .app').first()).toBeVisible();
 await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
}
for(const name of stories)test('Storybook '+name,async({page})=>{
 // Explicit page-level emulation: the CI browser can retain its default motion preference despite the context setting.
 if(name==='HomeShortcutExitDark'||name==='HomeShortcutExitLight')await page.emulateMedia({reducedMotion:'reduce'});
 await open(page,name);
 if(['ProfileScreen','ProfileWithoutUsername','ProfileCompactLight','ProfileTablet'].includes(name))await expect(page.getByRole('button',{name:/^(Добавить на главный экран|Add to home screen)$/})).toBeVisible();
 if(name==='HomeShortcutExitDark'||name==='HomeShortcutExitLight'){
  const sheet=page.getByRole('dialog',{name:/^(Твоё караоке всегда под рукой|Your karaoke is always within reach)$/}),image=sheet.locator('.home-shortcut-illustration img');
  await expect(sheet).toBeVisible();
  await expect(image).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  await expect(image).toHaveAttribute('src',/home-shortcut-poster-v1/);
  await expect.poll(()=>image.evaluate((img:HTMLImageElement)=>({complete:img.complete,width:img.naturalWidth,height:img.naturalHeight,poster:img.currentSrc.includes('home-shortcut-poster-v1')}))).toEqual({complete:true,width:358,height:358,poster:true});
  await expect(sheet.locator('.home-shortcut-motion-control')).toBeHidden();
  const illustration=(await image.boundingBox())!,add=(await sheet.getByRole('button',{name:/^(Добавить на экран|Add to home screen)$/}).boundingBox())!;
  expect(illustration.y+illustration.height).toBeLessThanOrEqual(add.y);
  expect(Math.abs(illustration.width-add.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(illustration.x-add.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(illustration.width-illustration.height)).toBeLessThanOrEqual(1);
 }
 if(name==='HomeShortcutOfferDark'||name==='HomeShortcutOfferLight')await expect(page.getByRole('region',{name:/^(Твоё караоке всегда под рукой|Your karaoke is always within reach)$/})).toBeVisible();
 if(name==='Controls'||name==='ControlsLight'){const danger=page.getByRole('button',{name:'Delete playlist',exact:true});await expect(danger).toHaveClass('danger-button');const bounds=await danger.boundingBox();expect(bounds!.height).toBeGreaterThanOrEqual(48);await expect(danger).toHaveCSS('padding-left','16px');await expect(danger).toHaveCSS('padding-right','16px');}

 if(name==='TitleTypography'||name==='TitleTypographyLight'){
  const artist=page.locator('.ds-artist-card-compact .search-artist-info strong');
  await expect(artist).toHaveText('Король и Шут');
  const groupFits=async(selector:string,word:string)=>page.locator(selector).evaluate((el,needle)=>{
   const node=el.firstChild;if(!node||node.nodeType!==3)return false;const raw=node.textContent??'',i=raw.indexOf(needle);if(i<0)return false;const range=document.createRange();range.setStart(node,i);range.setEnd(node,i+needle.length);return Array.from(range.getClientRects()).filter(r=>r.width>0).length===1;
  },word);
  expect(await groupFits('.ds-artist-card-compact .search-artist-info strong','и\u00a0Шут')).toBe(true);
  for(const [i,word] of [[0,'о\u00a0любви'],[1,'и\u00a0ночь']] as const){expect(await groupFits('.typography-example >> nth='+i,word)).toBe(true)}
 }

 if(name==='ProfileAvatarCrop'||name==='ProfileAvatarCropLight'){await expect(page.locator('.ds-avatar-crop-stage')).toBeVisible();await expect(page.locator('.ds-avatar-crop-mask')).toBeVisible();await expect(page.getByRole('slider')).toHaveCount(0);await expect(page.getByRole('button',{name:'Использовать фото',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Отмена',exact:true})).toBeVisible();}

 if(name==='AccessibleLargeText'||name==='AccessibleLargeTextLight'){const content=page.locator('.app[data-text-scale="200"]');await expect(content.getByRole('combobox',{name:'Interface text size'})).toHaveValue('200');const button=content.locator('button.primary,button.secondary').first();await expect(button).toHaveCSS('font-size','32px');expect(await content.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);await expect(content.getByRole('alert')).toBeVisible();}
 if(name==='PlayerControls'||name==='PlayerControlsLight'){for(const button of await page.locator('.ds-stepper .pitch-buttons button,.ds-capture-action,.ds-dialog-heading button').all()){const b=(await button.boundingBox())!;expect(b.height).toBeGreaterThanOrEqual(44);expect(b.width).toBeGreaterThanOrEqual(44);}}

 const actionButtons=page.locator('#storybook-root button:is(.primary,.secondary,.danger-button)');
 for(const button of await actionButtons.all()){if(await button.isVisible()){const inset=await button.evaluate(el=>{const s=getComputedStyle(el);return [parseFloat(s.paddingLeft),parseFloat(s.paddingRight)]});expect(inset[0],name+' left button padding').toBeGreaterThanOrEqual(12);expect(inset[1],name+' right button padding').toBeGreaterThanOrEqual(12);expect(inset[0],name+' symmetric button padding').toBeCloseTo(inset[1],1)}}

 if(name==='SongFinishedWithShare'){await expect(page.locator('.karaoke-end-share')).toBeVisible();await expect(page.locator('.karaoke-end-panel').getByRole('button')).toHaveCount(4);}
 if(name.startsWith('PersonalRecording')){
  const result=page.getByRole('region',{name:'Видео готово!'});
  await expect(result.getByRole('heading',{name:'Видео готово!'})).toBeVisible();
  await expect(result.locator('video[aria-label="Записанное видео"]')).toBeVisible();
  await expect(result.getByRole('button',{name:'Сохранить видео',exact:true})).toBeVisible();
  await expect(result.getByRole('button',{name:'Поделиться',exact:true})).toBeVisible();
  await expect(result.getByRole('button',{name:'Технические параметры записи',exact:true})).toHaveCount(name==='PersonalRecordingResultAdmin'?1:0);
  await expect(page.getByRole('dialog',{name:'Поделиться приложением'})).toHaveCount(0);
  if(name==='PersonalRecordingTransfer'){
   await expect(result.getByRole('progressbar',{name:'Загружаем видео…'})).toHaveAttribute('value','68');
   await expect(result.getByRole('button',{name:'Отменить передачу',exact:true})).toBeVisible();
  }else{
   const publish=result.getByRole('button',{name:'Опубликовать в Stories',exact:true});
   await expect(publish).toBeVisible();
   if(name==='PersonalRecordingWithoutPremium'){
    await expect(publish).toBeDisabled();
    await expect(result.getByRole('link',{name:'Telegram Premium'})).toHaveAttribute('href','tg://premium_offer');
   }else await expect(publish).toBeEnabled();
   if(name==='PersonalRecordingWaitingForTelegram')await expect(result.getByText('Открываем Stories в Telegram…',{exact:true})).toBeVisible();
  }
 }
 if(name.startsWith('ShareInvite')){
  const dialog=page.getByRole('dialog',{name:'Поделиться приложением'});
  if(name==='ShareInviteHomeEntry'){await page.getByRole('button',{name:'Поделиться приложением',exact:true}).first().click();await expect(dialog.getByRole('textbox',{name:'Ссылка для отправки'})).toHaveValue(/^https:\/\/t\.me\/anyminusbot\?startapp=sh1_/);await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();await expect(dialog).toHaveCount(0);}
  else if(name==='ShareInviteVideoEntry'||name==='ShareInviteVideoEntryLight'){const invite=page.getByRole('button',{name:'Поделиться песней',exact:true});await expect(invite).toBeVisible();await invite.click();const songDialog=page.getByRole('dialog',{name:'Поделиться песней',exact:true});await expect(songDialog).toBeVisible();await expect(songDialog.getByRole('textbox',{name:'Ссылка для отправки'})).toHaveValue('https://t.me/anyminusbot?startapp=sh1_0123456789abcdef0123456789abcdef_t_520');await songDialog.getByRole('button',{name:'Закрыть',exact:true}).click();await expect(songDialog).toHaveCount(0);await expect(invite).toBeVisible();}
  else{await expect(dialog).toBeVisible();await expect(dialog.getByRole('textbox',{name:'Ссылка для отправки'})).toHaveValue(name==='ShareInviteTracked'||name==='ShareInviteLight'?/^https:\/\/t\.me\/anyminusbot\?startapp=sh1_/: 'https://t.me/anyminusbot?startapp');if(name==='ShareInviteUnavailable')await expect(dialog.getByRole('button',{name:'Повторить',exact:true})).toBeVisible();}
 }
 if(name==='SongFinished'||name==='SongFinishedLight'){await expect(page.locator('.karaoke-end-replay')).toBeVisible();await expect(page.locator('.karaoke-end-artist')).toBeVisible();await expect(page.locator('.karaoke-end-search')).toBeVisible();await expect(page.locator('.video-karaoke-trigger')).toHaveCount(0);}
 if(['VideoCaptureLayout','VideoCaptureLayoutCompact','PlayerTransport','PlayerTransportLight'].includes(name)){await expect(page.getByRole('button',{name:/^(Back|Forward) ten seconds$/})).toHaveCount(0);const transport=page.locator('.karaoke-transport');await expect(transport.locator('.play-main')).toHaveCount(1);const mix=transport.getByRole('button',{name:'Mixer',exact:true}),fav=transport.getByRole('button',{name:'Favorite',exact:true}),share=transport.getByRole('button',{name:'Share',exact:true});await expect(transport.locator('.transport-left > button')).toHaveAttribute('aria-label','Mixer');await expect(transport.locator('.transport-right > button').nth(0)).toHaveAttribute('aria-label','Favorite');await expect(transport.locator('.transport-right > button').nth(1)).toHaveAttribute('aria-label','Share');const m=(await mix.boundingBox())!,f=(await fav.boundingBox())!,s=(await share.boundingBox())!,p=(await transport.locator('.play-main').boundingBox())!;expect(m.x+m.width).toBeLessThanOrEqual(p.x);expect(f.x).toBeGreaterThanOrEqual(p.x+p.width);expect(s.x-f.x-f.width).toBeCloseTo(8,0);await mix.click();await expect(mix).toHaveAttribute('aria-expanded','false');await mix.click();await fav.click();await expect(fav).toHaveAttribute('aria-pressed','true');await fav.click();if(name.startsWith('VideoCapture')){const header=page.locator('.karaoke-header'),close=header.getByRole('button',{name:'Close',exact:true}),settings=page.locator('.video-camera-toolbar').getByRole('button',{name:'Sound settings',exact:true});const h=(await header.boundingBox())!,c=(await close.boundingBox())!,g=(await settings.boundingBox())!;expect(c.y).toBeCloseTo(h.y,0);expect(c.height).toBeCloseTo(h.height,0);expect(g.y).toBeGreaterThanOrEqual(h.y+h.height-1);await expect(transport.getByRole('button',{name:'Close',exact:true})).toHaveCount(0);}}
 if(name==='PullRefresh'){await expect(page.locator('.ds-pull-refresh')).toHaveCount(0);await expect(page.getByRole('heading',{name:'Catalog',exact:true})).toHaveCount(1);}
 if(name==='TelegramNativeBackHeader'){await expect(page.getByRole('button',{name:'Back',exact:true})).toHaveCount(0);await expect(page.getByRole('heading',{name:'Settings',exact:true})).toHaveCount(1);await expect(page.getByRole('heading',{name:'Song title',exact:true})).toHaveCount(1);}
 if(['ProfileScreen','ProfileCompactLight','ProfileTablet','ProfileWithoutUsername'].includes(name)){await expect(page.locator('.profile-card h2')).toHaveText('A very long profile name');const username=page.locator('.profile-card .ds-profile-username');if(name==='ProfileWithoutUsername')await expect(username).toHaveCount(0);else{await expect(username).toHaveText('@a_very_long_profile_username');const heading=(await page.locator('.profile-card h2').boundingBox())!,handle=(await username.boundingBox())!;expect(handle.y).toBeGreaterThanOrEqual(heading.y+heading.height);expect(handle.x).toBeCloseTo(heading.x,0);}await expect(page.getByText('Telegram · signed in',{exact:true})).toHaveCSS('clip-path','inset(50%)');const avatar=(await page.locator('.profile-card .avatar').boundingBox())!,edit=(await page.getByRole('button',{name:'Edit profile',exact:true}).boundingBox())!;const identity=(await page.locator('.ds-profile-identity').boundingBox())!;expect(Math.abs(avatar.y+avatar.height/2-identity.y-identity.height/2)).toBeLessThanOrEqual(1);expect(edit.y).toBeGreaterThanOrEqual(identity.y);expect(edit.height).toBeGreaterThanOrEqual(44);await expect(page.locator('.ds-profile-identity').getByRole('button',{name:'Edit profile',exact:true})).toBeVisible();await expect(page.locator('.ds-profile-menu').getByRole('button',{name:'My lyric corrections',exact:true})).toBeVisible();}
 if(['Navigation','NavigationLight','NavigationFiveTabs'].includes(name)){const nav=page.getByRole('navigation',{name:'Navigation'}),pill=nav.locator('.ds-nav-highlight');const align=async()=>{const b=(await nav.locator('button[aria-current="page"]').boundingBox())!,p=(await pill.boundingBox())!;return Math.max(Math.abs(p.x-b.x),Math.abs(p.width-b.width))};await expect(pill).toHaveCount(1);await expect.poll(align).toBeLessThanOrEqual(1);await nav.getByRole('button',{name:'Profile',exact:true}).click();await expect(nav.getByRole('button',{name:'Profile',exact:true})).toHaveAttribute('aria-current','page');await expect.poll(align).toBeLessThanOrEqual(1);await nav.getByRole('button',{name:'Search',exact:true}).click();await expect.poll(align).toBeLessThanOrEqual(1);await expect(nav).not.toHaveAttribute('data-lens-moving','true');await expect(nav.locator('.ds-nav-glass')).toHaveCSS('opacity','0');}
 if(name==='ProfileSettings'){const row=page.getByRole('button',{name:'Change theme',exact:true});await expect(row).toHaveAccessibleDescription('Dark');const size=await row.locator('.ds-settings-copy').evaluate(el=>getComputedStyle(el).fontSize);await expect(row.locator('.ds-settings-value')).toHaveCSS('font-size',size);}
 if(name==='AppIconsV13'){
  const icons=page.locator('#storybook-root img.ds-app-brand-icon');
  await expect(icons).toHaveCount(5);
  await expect.poll(()=>icons.evaluateAll(images=>images.every(el=>el instanceof HTMLImageElement&&el.complete&&el.naturalWidth>0))).toBe(true);
 }
 await expect(page).toHaveScreenshot(slug(name)+'.png',{fullPage:true});
 if(name==='ProfileScreen'){await page.getByRole('button',{name:'My lyric corrections',exact:true}).click();await expect(page.getByRole('dialog',{name:'My lyric corrections'})).toBeVisible();}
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
 await open(page,'RecordingHeadphoneSurvey');const opener=page.getByRole('button',{name:'Record video'});await opener.click();const sheet=page.getByRole('dialog');await expect(sheet).toBeVisible();
 const yes=sheet.getByRole('button',{name:/^(Да|Yes)$/}),no=sheet.getByRole('button',{name:/^(Нет|No)$/});await expect(yes).toBeVisible();await expect(no).toBeVisible();await expect(sheet.getByRole('button')).toHaveCount(2);
 await page.keyboard.press('Escape');await expect(sheet).toBeVisible();
 await expect(page).toHaveScreenshot('headphone-survey-open.png',{fullPage:true});
 await yes.click();await expect(sheet).toHaveCount(0);await opener.click();await no.click();await expect(sheet).toHaveCount(0);
});

test('canvas lyric motion uses three lines and smoothly fades the outgoing line',async({page})=>{
 await page.addInitScript(()=>{const fill=CanvasRenderingContext2D.prototype.fillText,clear=CanvasRenderingContext2D.prototype.clearRect;const rows:{text:string;size:number;alpha:number}[]=[];Reflect.set(window,'__storyLyricRows',rows);CanvasRenderingContext2D.prototype.clearRect=function(...args:Parameters<CanvasRenderingContext2D['clearRect']>){if(this.canvas.getAttribute('aria-label')==='Lyric animation preview')rows.length=0;return clear.apply(this,args);};CanvasRenderingContext2D.prototype.fillText=function(...args:Parameters<CanvasRenderingContext2D['fillText']>){if(this.canvas.getAttribute('aria-label')==='Lyric animation preview')rows.push({text:args[0],size:Number(this.font.match(/([0-9.]+)px/)?.[1]),alpha:this.globalAlpha});return fill.apply(this,args);};});
 await open(page,'CanvasLyricMotion');
 const slider=page.getByRole('slider',{name:'Transition phase'});
 const sample=()=>page.evaluate(()=>Reflect.get(window,'__storyLyricRows') as {text:string;size:number;alpha:number}[]);
 await expect.poll(async()=>(await sample()).length).toBeGreaterThan(2);
 const start=await sample();const one=start.find(r=>r.text.startsWith('First'))!,two=start.find(r=>r.text.startsWith('Second'))!,three=start.find(r=>r.text.startsWith('Third'))!;expect(one.size).toBeCloseTo(two.size,0);expect(three.size/two.size).toBeCloseTo(.75,1);
 await slider.fill('80');await expect.poll(async()=>(await sample()).find(r=>r.text.startsWith('First'))?.alpha??0).toBeGreaterThan(0);expect((await sample()).find(r=>r.text.startsWith('First'))!.alpha).toBeLessThan(1);expect((await sample()).some(r=>r.text.startsWith('Fourth'))).toBe(false);
 await slider.fill('360');await expect.poll(async()=>(await sample()).some(r=>r.text.startsWith('Fourth'))).toBe(true);expect((await sample()).some(r=>r.text.startsWith('First'))).toBe(false);
 await slider.fill('480');await expect.poll(async()=>(await sample()).find(r=>r.text.startsWith('Second'))?.alpha).toBe(1);
});

for(const name of ['ContextualHelp','ContextualHelpLight'])test(name+' keyboard, touch and focus',async({page})=>{
 await open(page,name);
 const trigger=page.locator('.context-help-label'),toggle=page.getByRole('checkbox');
 await expect(toggle).toBeChecked();
 await trigger.focus();await page.keyboard.press('Enter');
 const dialog=page.locator('dialog.context-help-dialog');
 await expect(dialog).toBeVisible();await expect(trigger).toHaveAttribute('aria-expanded','true');
 for(const button of await dialog.getByRole('button').all()){const r=(await button.boundingBox())!;expect(r.width+0.0001).toBeGreaterThanOrEqual(44);expect(r.height+0.0001).toBeGreaterThanOrEqual(44)}
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(trigger).toBeFocused();
 await trigger.click();await dialog.locator('.context-help-ok').click();await expect(dialog).toHaveCount(0);await expect(trigger).toBeFocused();
 await trigger.click();await dialog.locator('.context-help-close').click();await expect(dialog).toHaveCount(0);await expect(trigger).toBeFocused();
 await expect(toggle).toBeChecked();
});

for(const name of ['CatalogCards','CatalogCardsLight','CompactArtistRail','CompactArtistRailLight'])test(name+' narrow independent action geometry',async({page})=>{
 await page.setViewportSize({width:320,height:900});await open(page,name);
 const button=page.locator('.track-row .icon-button').first();await expect(button).toBeVisible();
 const r=(await button.boundingBox())!;expect(r.width).toBeGreaterThanOrEqual(44);expect(r.height).toBeGreaterThanOrEqual(44);
});
for(const name of ['ProfileIdentityError','ProfileIdentityErrorLight'])test(name+' shared error feedback',async({page})=>{
 await open(page,name);const dialog=page.getByRole('dialog');
 const username=dialog.getByRole('textbox',{name:'Username'});await username.fill('Singer_43');
 await dialog.getByRole('button',{name:'Сохранить',exact:true}).click();
 const error=dialog.getByRole('alert');await expect(error).toHaveText('Этот username уже занят');await expect(error).toHaveClass(/ds-error/);
 await expect(username).toHaveValue('Singer_43');await expect(dialog.getByRole('button',{name:'Сохранить',exact:true})).toBeEnabled();
});

for(const name of ['NativeDialogControls','NativeDialogControlsLight'])test(name+' native dismissal and focus',async({page})=>{
 await open(page,name);
 const opener=page.getByRole('button',{name:'Open native dialog',exact:true});const dialog=page.getByRole('dialog',{name:'Recording preview'});
 await opener.click();await expect(dialog).toBeVisible();const close=dialog.getByRole('button',{name:'Close preview'});
 await expect(close).toBeFocused();const rect=(await close.boundingBox())!;expect(rect.width).toBeGreaterThanOrEqual(44);expect(rect.height).toBeGreaterThanOrEqual(44);
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(opener).toBeFocused();
 await opener.click();await expect(dialog).toBeVisible();await dialog.getByRole('button',{name:'Done'}).click();await expect(dialog).toHaveCount(0);await expect(opener).toBeFocused();
 await opener.click();await expect(dialog).toBeVisible();await page.mouse.click(1,1);await expect(dialog).toHaveCount(0);await expect(opener).toBeFocused();
});

// Sample the rendered track, not just the value attribute. A fixed 50% fill
// or a full-track percentage ignoring thumb travel must fail this check.
for(const name of ['SliderRanges','SliderRangesLight'])test(name+' native track follows thumb',async({page})=>{
 await open(page,name);
 const sliders=page.getByRole('slider');
 async function check(label:string,value:string,p:number,pixels=true){
  const slider=page.getByRole('slider',{name:label,exact:true});
  await expect(slider).toHaveValue(value);
  await expect.poll(()=>slider.evaluate(el=>Number((el as HTMLElement).style.getPropertyValue('--am-slider-fraction')))).toBeCloseTo(p,6);
  if(!pixels)return;
  const colors=await slider.evaluate(el=>{const s=getComputedStyle(el);return [s.getPropertyValue('--accent').trim(),s.getPropertyValue('--border').trim()]});
  const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const accent=rgb(colors[0]),border=rgb(colors[1]);
  const {data,info}=await sharp(await slider.screenshot({animations:'disabled'})).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const {width,height,channels}=info;const cx=7+(width-14)*p,cy=Math.floor(height/2);
  const at=(x:number,y:number)=>Array.from(data.subarray((y*width+x)*channels,(y*width+x)*channels+3));
  const matches=(a:number[],b:number[])=>a.every((v,i)=>Math.abs(v-b[i])<=5);
  const upper=Array.from({length:width},(_,x)=>x).filter(x=>matches(at(x,cy-5),accent));
  expect(upper.length,label+' visible thumb').toBeGreaterThan(2);
  expect(Math.abs((upper[0]+upper[upper.length-1]+1)/2-cx),label+' thumb center').toBeLessThanOrEqual(1.5);
  for(const [x,color] of [[Math.floor(cx-9),accent],[Math.ceil(cx+9),border]] as const)if(x>=3&&x<width-3)expect(matches(at(x,cy),color),label+' track at '+x+' value '+value).toBe(true);
 }
 await expect(sliders).toHaveCount(8);
 await check('Размер текста','29',5/16);
 await check('Song position','18.5',18.5/120);
 await check('Voice gain','15',.15);
 await check('Vocal offset','-3',.25);
 await check('Master target','-14',.625);
 await check('Uncontrolled','75',.75);
 await check('Muted','0',0,false);await check('Unavailable duration','0',0,false);
 const font=page.getByRole('slider',{name:'Размер текста'});
 await font.press('Home');await check('Размер текста','24',0);
 await font.press('ArrowRight');await check('Размер текста','25',1/16);
 await font.press('End');await check('Размер текста','40',1);
 const uncontrolled=page.getByRole('slider',{name:'Uncontrolled'});await uncontrolled.fill('20');await check('Uncontrolled','20',.2);
 await page.getByRole('button',{name:'Set values'}).click();await check('Размер текста','29',5/16);await check('Song position','120',1);await check('Voice gain','100',1);await check('Vocal offset','6',1);await check('Master target','-8',1);
});

test('existing tracked share story supports public artist and playback navigation through args',async({page})=>{
 const index=await (await page.request.get('/storybook/index.json')).json();
 const entry=Object.values(index.entries).find((e:any)=>e.type==='story'&&e.id==='design-system-telegram-sharing--share-invite-tracked') as {id:string}|undefined;
 expect(entry).toBeTruthy();
 const code='0123456789abcdef0123456789abcdef';
 for(const [placement,trackId,payload] of [['artist',null,['a','Artist','42']],['track_settings','520',['t','520',null,39]],['playlist',null,['p',['520','42']]]] as const){
  const navigation='am1_'+Buffer.from(JSON.stringify(payload)).toString('base64url');
  const args='placement:'+placement+';navigation:'+navigation+(trackId?';trackId:'+trackId:'');
  await page.goto('/storybook/iframe.html?id='+entry!.id+'&viewMode=story&args='+encodeURIComponent(args));
  await expect(page.getByRole('textbox',{name:'Ссылка для отправки'})).toHaveValue('https://t.me/anyminusbot?startapp=sh2_'+code+'_'+navigation);
 }
});

test('video result story sends file and invitation only after explicit native share action',async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'canShare',{configurable:true,value:(data:ShareData)=>!!data.files?.length&&typeof data.url==='string'});
  Object.defineProperty(navigator,'share',{configurable:true,value:async(data:ShareData)=>{Reflect.set(window,'__videoInviteShare',{url:data.url,file:data.files?.[0]?.name})}});
 });
 const index=await (await page.request.get('/storybook/index.json')).json();
 const entry=Object.values(index.entries).find((e:any)=>e.type==='story'&&e.id==='design-system-telegram-sharing--share-invite-video-entry') as {id:string}|undefined;expect(entry).toBeTruthy();
 await page.goto('/storybook/iframe.html?id='+entry!.id+'&viewMode=story');
 await page.getByRole('button',{name:'Поделиться песней',exact:true}).click();
 const button=page.getByRole('button',{name:'Поделиться видео со ссылкой'});await expect(button).toBeVisible();
 expect(await page.evaluate(()=>Reflect.get(window,'__videoInviteShare'))).toBeUndefined();
 await button.click();
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__videoInviteShare'))).toEqual({url:'https://t.me/anyminusbot?startapp=sh1_0123456789abcdef0123456789abcdef_t_520',file:'fixture.mp4'});
});

for(const name of ['ProfileScreen','ProfileCompactLight'])test(name+' privacy notice interaction',async({page})=>{await open(page,name);const entry=page.locator('.ds-profile-menu').getByRole('button',{name:/^(Конфиденциальность и приглашения|Privacy and invitations)$/});await expect(entry).toBeVisible();expect((await entry.boundingBox())!.height).toBeGreaterThanOrEqual(44);await entry.click();const sheet=page.getByRole('dialog',{name:/^(Конфиденциальность и приглашения|Privacy and invitations)$/});await expect(sheet).toBeVisible();await expect(sheet.getByText(/^(Связанные с аккаунтом записи хранятся до 60 дней|Account-linked records are kept for up to 60 days)/)).toBeVisible();await expect(sheet.getByText(/^(Разрешить связывать поисковые запросы|Allow linking my searches).*60/)).toBeVisible();await sheet.getByRole('button',{name:/^(Закрыть|Close)$/}).click();await expect(sheet).toHaveCount(0);await expect(entry).toBeFocused();});

for(const name of ['HomeShortcutOfferDark','HomeShortcutOfferLight'])test(name+' one-time offer interaction',async({page})=>{await open(page,name);const offer=page.getByRole('region',{name:/^(Твоё караоке всегда под рукой|Your karaoke is always within reach)$/});await expect(offer).toBeVisible();for(const button of await offer.getByRole('button').all())expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);await offer.getByRole('button',{name:/^(Позже|Later)$/}).click();await expect(offer).toHaveCount(0);await expect(page.locator('.karaoke-end-replay')).toBeVisible()});

for(const name of ['HomeShortcutExitDark','HomeShortcutExitLight'])test(name+' exit sheet dismissal',async({page})=>{await open(page,name);const sheet=page.getByRole('dialog',{name:/^(Твоё караоке всегда под рукой|Your karaoke is always within reach)$/});await expect(sheet).toBeVisible();await sheet.getByRole('button',{name:/^(Позже|Later)$/}).click();await expect(sheet).toHaveCount(0)});

test('HomeShortcutExitDark supports motion pause and resume',async({page})=>{await page.emulateMedia({reducedMotion:'no-preference'});await open(page,'HomeShortcutExitDark');const image=page.locator('.home-shortcut-illustration img'),control=page.locator('.home-shortcut-motion-control');const ready=(name:string)=>expect.poll(()=>image.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth===358&&img.currentSrc.includes(name))).toBe(true);await ready('home-shortcut-animation-v1');await expect(control).toBeVisible();const size=(await control.boundingBox())!;expect(size.width).toBeGreaterThanOrEqual(44);expect(size.height).toBeGreaterThanOrEqual(44);await control.click();await ready('home-shortcut-poster-v1');await expect(control).toHaveAccessibleName(/^(Продолжить анимацию|Resume animation)$/);await control.click();await ready('home-shortcut-animation-v1');await page.emulateMedia({reducedMotion:'reduce'});await ready('home-shortcut-poster-v1');await expect(control).toBeHidden()});

for(const name of ['ProfileScreen','ProfileCompactLight'])test(name+' manual shortcut sheet can reopen',async({page})=>{await open(page,name);const entry=page.getByRole('button',{name:/^(Добавить на главный экран|Add to home screen)$/});await expect(entry).toBeVisible();expect((await entry.boundingBox())!.height).toBeGreaterThanOrEqual(44);const sheet=page.getByRole('dialog',{name:/^(Твоё караоке всегда под рукой|Your karaoke is always within reach)$/});for(let i=0;i<2;i++){await entry.click();await expect(sheet).toBeVisible();await expect(sheet.locator('.home-shortcut-illustration img')).toBeVisible();await sheet.getByRole('button',{name:/^(Позже|Later)$/}).click();await expect(sheet).toHaveCount(0);await expect(entry).toBeFocused()}});


test('shared track row omits redundant ready label but retains actionable lyric statuses',async({page})=>{
 const response=await page.request.get('/storybook/index.json');expect(response.ok()).toBe(true);
 const index=await response.json() as {entries:Record<string,{id:string;type:string}>};
 for(const [suffix,expected] of [['default',false],['liked',false],['synchronizing',true],['missing-lyrics',true]] as const){
  const id='catalog-track-row--'+suffix;expect(index.entries[id]?.type).toBe('story');
  await page.goto('/storybook/iframe.html?id='+id+'&viewMode=story');
  const row=page.locator('#storybook-root .track-row');await expect(row).toBeVisible();
  await expect(row.locator('.track-title')).toHaveText('Track title');
  await expect(row.locator('.track-database-status')).toHaveCount(expected?1:0);
  for(const action of await row.locator('.icon-button').all()){const b=(await action.boundingBox())!;expect(b.height).toBeGreaterThanOrEqual(44);expect(b.width).toBeGreaterThanOrEqual(44);}
 }
});
