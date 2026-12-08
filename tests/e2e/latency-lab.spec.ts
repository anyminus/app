import {test,expect} from '@playwright/test';
test('isolated latency lab does not request microphone until Start and handles denial',async({page})=>{
 await page.addInitScript(()=>{
  Reflect.set(window,'__labMicRequests',0);
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>{
   Reflect.set(window,'__labMicRequests',Number(Reflect.get(window,'__labMicRequests'))+1);
   throw new DOMException('Lab microphone denied','NotAllowedError');
  }});
 });
 await page.goto('/latency-lab/');
 await expect(page.getByRole('heading',{name:'Лаборатория синхронизации'})).toBeVisible();
 await expect(page.locator('#results tr')).toHaveCount(10);
 expect(await page.evaluate(()=>Reflect.get(window,'__labMicRequests'))).toBe(0);
 await expect(page.getByRole('button',{name:'Сохранить JSON'})).toBeDisabled();
 await page.getByRole('button',{name:'Начать эксперимент'}).click();
 await expect(page.locator('#status')).toContainText('Lab microphone denied');
 expect(await page.evaluate(()=>Reflect.get(window,'__labMicRequests'))).toBe(1);
 await expect(page.getByRole('button',{name:'Начать эксперимент'})).toBeEnabled();
 await expect(page.getByRole('button',{name:'Остановить'})).toBeDisabled();
 await expect(page.getByRole('button',{name:'Сохранить JSON'})).toBeEnabled();
 await expect(page.locator('#winner')).not.toContainText('Предварительный кандидат');
});

test('stage1 experiment remains available without microphone permission',async({page})=>{
 await page.goto('/latency-lab/stage1.html');await expect(page.locator('#results tr')).toHaveCount(12);
 await expect(page.getByRole('button',{name:'Начать эксперимент'})).toBeEnabled();
});
