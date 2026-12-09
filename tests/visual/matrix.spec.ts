import {test,expect,type Page} from '@playwright/test';
import {createRequire} from 'node:module';
import {mockApi} from '../e2e/fixture';
import {t,languages} from '../../src/i18n.mjs';
const axePath=createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const widths=[320,390,540,768];
const themes=['dark','light'];
async function geometry(page:Page,width:number){
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 const nav=page.getByRole('navigation');await expect(nav).toBeVisible();
 for(const b of await nav.getByRole('button').all()){const r=await b.boundingBox();expect(r!.width+0.0001).toBeGreaterThanOrEqual(44);expect(r!.height+0.0001).toBeGreaterThanOrEqual(44)}
}
async function contrast(page:Page){
 const pairs=await page.locator('.app').evaluate(el=>{
 const s=getComputedStyle(el);const lum=(value:string)=>{let h=value.trim().replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const rgb=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]};
 return [...['--text','--muted','--accent','--am-success','--am-warning','--am-error','--am-info'].flatMap(fg=>['--base','--card','--raised'].map(bg=>[fg,bg])),['--on','--accent']].map(([fg,bg])=>{const a=lum(s.getPropertyValue(fg)),b=lum(s.getPropertyValue(bg));return {fg,bg,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}});
 });for(const p of pairs)expect(p.ratio,p.fg+' on '+p.bg).toBeGreaterThanOrEqual(4.5);
}
async function semantics(page:Page){
 await page.addScriptTag({path:axePath});
 const violations=await page.evaluate(async()=>{const axe=Reflect.get(window,'axe');const r=await axe.run(document.querySelector('.app'),{runOnly:{type:'rule',values:['button-name','link-name','label','aria-valid-attr-value','aria-allowed-attr','aria-required-attr']}});return r.violations.map((v:any)=>({id:v.id,nodes:v.nodes.map((n:any)=>n.target)}))});
 expect(violations).toEqual([]);
}
for(const {code:lang} of languages)test('application matrix '+lang,async({page})=>{
 await mockApi(page);
 const artists=Array.from({length:6},(_,i)=>({author_id:String(710+i),name:'Artist '+i+' very long name'}));
 const items=[{providerTrackId:'501',title:'First search song with a long title',artist:'A long artist name, and another artist',durationMs:8000,providerLyricsFormat:'LRC'}];
 await page.route(/^https:\/\/[^/]+\/demo\/search\?/,r=>r.fulfill({json:{items,artists,nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.setViewportSize({width:390,height:844});await page.goto('/#/settings');
 await page.getByRole('combobox',{name:'Язык приложения'}).selectOption(lang);
 await expect(page.locator('html')).toHaveAttribute('lang',lang);
 for(const theme of themes){
  if(theme==='light'){await page.goto('/#/settings');await page.getByRole('button',{name:t('Сменить тему',lang),exact:true}).click()}
  await page.goto('/#/profile');
  for(const width of widths){
   await test.step(theme+' '+width,async()=>{
    await page.setViewportSize({width,height:width===320?664:width===768?1024:844});
    await expect(page.locator('.app')).toHaveAttribute('data-theme',theme);
    await expect(page.locator('.app')).toHaveAttribute('data-interface-template','default');
    await expect(page.getByRole('button',{name:t('Шаблоны интерфейса',lang),exact:true})).toHaveCount(0);
    await expect(page.getByRole('heading',{name:t('Профиль',lang),exact:true})).toBeVisible();
    await expect(page.getByRole('combobox',{name:t('Язык приложения',lang)})).toHaveCount(0);await page.getByRole('button',{name:t('Настройки',lang),exact:true}).click();await expect(page.getByRole('combobox',{name:t('Язык приложения',lang)})).toHaveValue(lang);await geometry(page,width);await page.goto('/#/profile');
    await expect(page.getByRole('link',{name:t('Админ-панель',lang),exact:true})).toHaveCount(0);
    await expect(page.getByRole('link',{name:t('Архитектура проекта',lang)})).toHaveCount(0);await expect(page.locator('.ds-profile a[href="https://anyminus.github.io/app/architecture/"]')).toHaveCount(0);
    await geometry(page,width);await contrast(page);
    for(const b of await page.locator('.ds-profile .ds-settings-link').all()){const r=await b.boundingBox();expect(r!.height).toBeGreaterThanOrEqual(44)}
    if(width===320)await semantics(page);
    const nav=page.getByRole('navigation');await nav.getByRole('button',{name:t('Поиск',lang),exact:true}).click();
    const input=page.getByRole('textbox',{name:t('Поиск песни',lang)});await input.fill('Artist');
    const rail=page.getByRole('region',{name:t('Артисты',lang)});await expect(rail.getByRole('button')).toHaveCount(6);
    await expect(page.getByRole('button',{name:'First search song with a long title',exact:true})).toBeVisible();
    await geometry(page,width);await expect(nav.getByRole('button',{name:t('Поиск',lang),exact:true})).toHaveAttribute('aria-current','page');
    if(width===320)await semantics(page);
    await nav.getByRole('button',{name:t('Профиль',lang),exact:true}).click();
    await expect(page.getByRole('heading',{name:t('Профиль',lang),exact:true})).toBeVisible();
   });
  }
 }
});

// Large-text route matrix: 5 locales x 2 themes x 4 widths x 4 text sizes x 3 screens.
for(const {code:lang} of languages)test('application text scale matrix '+lang,async({page})=>{
 test.setTimeout(240000);
 await mockApi(page);
 const items=[{providerTrackId:'501',title:'First search song with a long title',artist:'A long artist name, and another artist',durationMs:8000,providerLyricsFormat:'LRC'}];
 await page.route(/^https:\/\/[^/]+\/demo\/search\?/,r=>r.fulfill({json:{items,artists:[],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.setViewportSize({width:390,height:844});await page.goto('/#/settings');
 await page.getByRole('combobox',{name:'Язык приложения'}).selectOption(lang);
 await expect(page.locator('html')).toHaveAttribute('lang',lang);
 const scale=page.getByRole('combobox',{name:t('Размер текста интерфейса',lang),exact:true});
 const themeControl=page.getByRole('button',{name:t('Сменить тему',lang),exact:true});
 const language=page.getByRole('combobox',{name:t('Язык приложения',lang)});
 for(const theme of themes){
  if(theme==='light'){await scale.selectOption('100');await themeControl.click()}
  await expect(page.locator('.app')).toHaveAttribute('data-theme',theme);
  for(const width of widths){
   await page.setViewportSize({width,height:width===320?664:width===768?1024:844});
   for(const size of ['100','125','150','200'])await test.step(theme+' '+width+' '+size+'%',async()=>{
    await scale.selectOption(size);await expect(page.locator('.app')).toHaveAttribute('data-text-scale',size);
    await expect(language).toHaveValue(lang);await expect(themeControl).toBeVisible();
    await geometry(page,width);
    for(const control of [scale,language,themeControl]){
     const r=(await control.boundingBox())!;expect(r.height).toBeGreaterThanOrEqual(44);
     expect(r.x).toBeGreaterThanOrEqual(-1);expect(r.x+r.width).toBeLessThanOrEqual(width+1);
    }
    await page.goto('/#/profile');await expect(page.getByRole('heading',{name:t('Профиль',lang),exact:true})).toBeVisible();await geometry(page,width);
    await expect(page.locator('.app')).toHaveAttribute('data-text-scale',size);
    await page.getByRole('navigation').getByRole('button',{name:t('Поиск',lang),exact:true}).click();
    const search=page.getByRole('textbox',{name:t('Поиск песни',lang)});await search.fill('long title');
    await expect(page.getByRole('button',{name:'First search song with a long title',exact:true})).toBeVisible();await geometry(page,width);
    await expect(page.locator('.app')).toHaveAttribute('data-text-scale',size);
    for(const action of await page.locator('.search-track-list .track-row .icon-button').all()){const r=(await action.boundingBox())!;expect(r.width).toBeGreaterThanOrEqual(44);expect(r.height).toBeGreaterThanOrEqual(44)}
    await page.goto('/#/settings');await expect(scale).toHaveValue(size);
   });
  }
 }
});

/** Additional actual routes, not just component screenshots. Empty and populated
 * states remain separate from the existing feature-specific E2E cases. */
for(const {code:lang} of languages)test('extended application text scale matrix '+lang,async({page})=>{
 test.setTimeout(300000);
 await mockApi(page);
 await page.addInitScript(()=>sessionStorage.setItem('anyminus:playlist-mode','1'));
 await page.setViewportSize({width:390,height:844});await page.goto('/#/settings');
 await page.getByRole('combobox',{name:'Язык приложения'}).selectOption(lang);
 await expect(page.locator('html')).toHaveAttribute('lang',lang);
 const scale=page.getByRole('combobox',{name:t('Размер текста интерфейса',lang),exact:true});
 const themeControl=page.getByRole('button',{name:t('Сменить тему',lang),exact:true});
 const routes=[['home','Что споём сегодня?'],['favorites','Любимое'],['history','Недавно пели'],['karaoke-notifications','Мои заказы'],['lyrics-notifications','Заявки на тексты'],['playlists','Плейлисты']] as const;
 for(const theme of themes){
  if(theme==='light'){await scale.selectOption('100');await themeControl.click()}
  await expect(page.locator('.app')).toHaveAttribute('data-theme',theme);
  for(const width of widths){
   await page.setViewportSize({width,height:width===320?664:width===768?1024:844});
   for(const size of ['100','125','150','200'])await test.step(theme+' '+width+' '+size+'%',async()=>{
    await scale.selectOption(size);await expect(page.locator('.app')).toHaveAttribute('data-text-scale',size);
    for(const [route,title] of routes){
     await page.goto('/#/'+route);
     await expect(page.getByRole('heading',{name:t(title,lang),exact:true})).toBeVisible();
     await geometry(page,width);
     await expect(page.locator('.app')).toHaveAttribute('data-text-scale',size);
     if(route==='favorites'){
      const tabs=page.locator('.favorites-tabs').getByRole('button');await expect(tabs).toHaveCount(2);
      await tabs.nth(1).click();await expect(tabs.nth(1)).toHaveAttribute('aria-pressed','true');await expect(tabs.nth(0)).toHaveAttribute('aria-pressed','false');
      await tabs.nth(0).click();await expect(tabs.nth(0)).toHaveAttribute('aria-pressed','true');
     }
    }
    await page.goto('/#/settings');await expect(scale).toHaveValue(size);
   });
  }
 }
});
