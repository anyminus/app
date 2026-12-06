import {test,expect} from '@playwright/test';
import {mockApi} from './fixture';

test('private profile practice is opt-in, shows only qualified locally stored progress, and can be cleared',async({page})=>{
 await mockApi(page,'accepted');
 await page.goto('/');
 await expect(page.getByRole('button',{name:'Test song one',exact:true})).toBeVisible();
 await page.evaluate(()=>location.hash='#/profile');
 const progress=page.getByRole('region',{name:'Мой прогресс'});
 await expect(progress.getByRole('button',{name:'Включить прогресс'})).toBeVisible();
 await progress.getByRole('button',{name:'Включить прогресс'}).click();
 const goal=progress.getByLabel('Цель на неделю, дней');
 await expect(goal).toHaveValue('4');
 await goal.selectOption('3');
 await expect(goal).toHaveValue('3');
 await page.reload();
 await expect(goal).toHaveValue('3');
 await expect(progress.getByRole('progressbar')).toHaveAttribute('value','0');
 await progress.getByRole('button',{name:'Отключить прогресс'}).click();
 await progress.getByRole('button',{name:'Удалить локальный прогресс'}).click();
 await expect(progress.getByRole('button',{name:'Включить прогресс'})).toBeVisible();
});
