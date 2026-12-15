import {test,expect} from '@playwright/test';import {mockApi} from './fixture';
import {t,languages} from '../../src/i18n.mjs';
test('independent mute restores live levels; reload resets disabled per-song persistence',async({page})=>{
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});
 const music=page.getByRole('slider',{name:'Музыка',exact:true}),vocals=page.getByRole('slider',{name:'Голос артиста',exact:true});
 await expect(music).toHaveValue('100');await expect(vocals).toHaveValue('15');const fraction=(el:typeof music)=>el.evaluate(node=>Number((node as HTMLElement).style.getPropertyValue('--am-slider-fraction')));await expect.poll(()=>fraction(music)).toBe(1);await expect.poll(()=>fraction(vocals)).toBe(.15);await music.fill('60');await expect.poll(()=>fraction(music)).toBe(.6);await page.getByRole('button',{name:'Приглушить: Музыка'}).click();await expect(music).toBeDisabled();await expect(music).toHaveValue('0');await expect.poll(()=>fraction(music)).toBe(0);await expect(vocals).toHaveValue('15');await page.getByRole('button',{name:'Приглушить: Музыка',exact:true}).click();await expect(music).toHaveValue('60');await expect.poll(()=>fraction(music)).toBe(.6);await page.getByRole('button',{name:'Приглушить: Музыка',exact:true}).click();await page.reload();await expect(music).toBeEnabled();await expect(music).toHaveValue('100');await expect(vocals).toHaveValue('15');await expect.poll(()=>fraction(music)).toBe(1);
});

for(const {code:lang} of languages)test.describe('mixer value alignment '+lang,()=>{
 test.use({locale:lang});
 test('gain labels and percentages fit completely on one line at every supported width',async({page})=>{
  await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/#/track/101');
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(page.getByRole('slider',{name:t('Позиция песни',lang)})).toBeEnabled({timeout:15000});
  await page.getByRole('button',{name:t('Пауза',lang),exact:true}).click();
  const mixer=page.getByRole('region',{name:t('Микшер',lang),exact:true});
  await expect(mixer).toBeVisible();
  const summary=page.locator('.player-parameters'),studio=page.locator('.compact-studio');
  await expect(summary).toHaveCount(0);
  await expect(studio).toBeVisible();

  await expect(mixer).toHaveCSS('padding-left','0px');
  await expect(mixer.locator('.gain').first()).toHaveCSS('gap','0px');
  const mute=mixer.locator('.gain-toggle').first();
  expect((await mute.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  for(const width of [320,360,372,375,390,430,440,450,460,470,480,500,540]){
   await page.setViewportSize({width,height:844});
   await expect(summary).toHaveCount(0);
   for(const panel of await studio.locator('.karaoke-pitch').all()){
    const output=await panel.locator('output').boundingBox(),minus=await panel.locator('.pitch-buttons button').first().boundingBox(),plus=await panel.locator('.pitch-buttons button').last().boundingBox();
    expect(output&&minus&&plus).toBeTruthy();
    expect(output!.x).toBeGreaterThanOrEqual(minus!.x+minus!.width-1);
    expect(output!.x+output!.width).toBeLessThanOrEqual(plus!.x+1);
    expect(output!.y+output!.height/2).toBeCloseTo(minus!.y+minus!.height/2,0);
   }

   for(const name of ['Музыка','Голос артиста']){
    const slider=page.getByRole('slider',{name:t(name,lang),exact:true});
    const row=mixer.locator('.gain').filter({has:slider}).locator('.gain-label');
    await expect(row.locator('span')).toHaveText(t(name,lang));
    for(const value of [99,100]){
     await slider.fill(String(value));
     await expect(row.locator('output')).toHaveText(value+'%');
     await expect(summary).toHaveCount(0);
     const aligned=await row.evaluate(el=>{
      const textRects=(node:Element)=>{const range=document.createRange();range.selectNodeContents(node);return Array.from(range.getClientRects())};
      const labelNode=el.querySelector('span')!,valueNode=el.querySelector('output')!;
      const label=textRects(labelNode),values=textRects(valueNode);
      const bounds=el.getBoundingClientRect(),labelBox=labelNode.getBoundingClientRect(),valueBox=valueNode.getBoundingClientRect();
      return label.length===1&&values.length===1&&Math.abs(label[0].top-values[0].top)<=1
       &&label[0].left>=labelBox.left-1&&label[0].right<=labelBox.right+1
       &&labelNode.scrollWidth<=labelNode.clientWidth+1
       &&values[0].left>=label[0].right-1&&values[0].left>=bounds.left-1
       &&values[0].right<=bounds.right+1&&Math.abs(valueBox.right-bounds.right)<=1;
     });
     expect(aligned,`${lang} ${name} ${value}% at ${width}px`).toBe(true);
    }
   }
   await page.getByRole('button',{name:t('Свернуть микшер',lang),exact:true}).click();
   await expect(summary).toBeInViewport({ratio:1});
   await expect(summary.locator('dt')).toHaveText(['Музыка','Голос артиста','Тональность','Скорость'].map(name=>t(name,lang)));
   expect(await summary.evaluate(el=>el.scrollWidth<=el.clientWidth+1),lang+' summary fits '+width).toBe(true);
   await expect(summary.locator('dd').first()).toHaveText('100%');
   await expect(summary.locator('dd').nth(1)).toHaveText('100%');
   await page.getByRole('button',{name:t('Показать микшер',lang),exact:true}).click();
   await expect(summary).toHaveCount(0);
  }
 });
});

test('Compact Studio retains live parameters when collapsed and restores controls without resetting audio',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/#/track/101');
 await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});
 await page.getByRole('button',{name:'Пауза',exact:true}).click();
 const summary=page.locator('.player-parameters'),studio=page.locator('.compact-studio');
 await expect(summary).toHaveCount(0);
 await page.getByRole('slider',{name:'Музыка',exact:true}).fill('82');
 await page.getByRole('slider',{name:'Голос артиста',exact:true}).fill('62');
 await page.getByRole('button',{name:'Повысить тональность'}).click();
 await page.getByRole('button',{name:'Увеличить скорость'}).click();
 await expect(summary).toHaveCount(0);
 await page.getByRole('button',{name:'Приглушить: Голос артиста',exact:true}).click();
 await expect(summary).toHaveCount(0);
 await page.getByRole('button',{name:'Свернуть микшер',exact:true}).click();
 await expect(studio).toHaveCount(0);
 await expect(summary).toBeVisible();
 await expect(summary).toBeInViewport({ratio:1});
 await expect(summary.locator('dd')).toHaveText(['82%','0%','+1','1.1×']);
 await page.getByRole('button',{name:'Показать микшер',exact:true}).click();
 await expect(studio).toBeVisible();
 await expect(summary).toHaveCount(0);
 await expect(page.getByRole('slider',{name:'Музыка',exact:true})).toHaveValue('82');
 await expect(page.getByRole('slider',{name:'Голос артиста',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'Приглушить: Голос артиста',exact:true}).click();
 await expect(summary).toHaveCount(0);
 await page.getByRole('button',{name:'Свернуть микшер',exact:true}).click();
 await expect(summary.locator('dd')).toHaveText(['82%','62%','+1','1.1×']);
});
