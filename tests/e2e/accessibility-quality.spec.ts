import {test,expect} from '@playwright/test';import {mockApi} from './fixture';
test('interface text scale is independent, persists and reflows narrow settings',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:320,height:664});await page.goto('/#/settings');const select=page.getByRole('combobox',{name:'Размер текста интерфейса'}),app=page.locator('.app');await expect(select).toHaveValue('100');const lyric=page.getByRole('slider',{name:'Размер текста'});const size=await lyric.inputValue();for(const scale of ['125','150','200']){await select.selectOption(scale);await expect(app).toHaveAttribute('data-text-scale',scale);await expect(lyric).toHaveValue(size);await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);await expect(select).toBeVisible()}
 await page.reload();await expect(select).toHaveValue('200');await expect(app).toHaveAttribute('data-text-scale','200');await select.selectOption('100');await expect(app).toHaveAttribute('data-text-scale','100');
});

test('lyrics text slider fill follows stored non-midpoint value and endpoints',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:320,height:664});await page.goto('/#/settings');
 const lyric=page.getByRole('slider',{name:'Размер текста'});
 const fraction=()=>lyric.evaluate(el=>Number((el as HTMLElement).style.getPropertyValue('--am-slider-fraction')));
 for(const [value,p] of [['24',0],['40',1],['29',5/16]] as const){await lyric.fill(value);await expect(lyric).toHaveValue(value);await expect.poll(fraction).toBeCloseTo(p,6);}
 await page.reload();await expect(lyric).toHaveValue('29');await expect.poll(fraction).toBeCloseTo(5/16,6);
});
