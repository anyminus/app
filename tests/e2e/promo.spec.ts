import {test,expect} from '@playwright/test';
test('promo is a standalone accessible demo, preserves product CTA and social links',async({page})=>{await page.goto('/promo/');await expect(page.getByRole('heading',{level:1})).toContainText('Твой любимый трек');await expect(page.getByRole('link',{name:'Открыть AnyMinus'}).first()).toHaveAttribute('href','https://t.me/anyminusbot?startapp');await page.locator('#music').fill('40');await expect(page.locator('#musicValue')).toHaveText('40%');await page.getByRole('button',{name:'Запустить демо'}).click();await expect(page.getByRole('button',{name:'Пауза демо'})).toBeVisible();await page.getByRole('button',{name:'Сбросить'}).click();await expect(page.locator('#musicValue')).toHaveText('100%');await page.getByRole('button',{name:'English'}).click();await expect(page.getByRole('heading',{level:1})).toContainText('Your favorite track');await expect(page.locator('#telegram')).toHaveAttribute('href',/^https:\/\/t\.me\/share\/url\?url=/);await expect(page.locator('#vk')).toHaveAttribute('href',/^https:\/\/vk\.com\/share\.php/);await expect(page.locator('#whatsapp')).toHaveAttribute('href',/^https:\/\/wa\.me\//);});

test('promo telemetry is off by default, opt-in and opt-out do not block opening or sharing',async({page})=>{
 const kinds:string[]=[];
 await page.route('https://anyminus.github.io/app/promo/**',async route=>{
  const path=new URL(route.request().url()).pathname.split('/').pop()||'index.html';
  const types:Record<string,string>={'index.html':'text/html','promo.js':'text/javascript','style.css':'text/css','brand.svg':'image/svg+xml'};
  if(!types[path])return route.abort();
  await route.fulfill({path:'public/promo/'+path,contentType:types[path]});
 });
 await page.route('https://anyminus-demo-search-dev.demo-search.workers.dev/v1/promo/event',async route=>{
  const headers={'access-control-allow-origin':'https://anyminus.github.io','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type'};
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
  const body=route.request().postDataJSON();expect(Object.keys(body)).toEqual(['kind']);kinds.push(body.kind);return route.fulfill({status:200,headers,contentType:'application/json',body:'{"accepted":true}'});
 });
 await page.goto('https://anyminus.github.io/app/promo/');
 const consent=page.getByRole('checkbox',{name:'Разрешить обезличенную статистику страницы'}),cta=page.getByRole('link',{name:'Открыть AnyMinus'}).first();
 await expect(consent).not.toBeChecked();await expect(cta).toHaveAttribute('href','https://t.me/anyminusbot?startapp');expect(kinds).toEqual([]);
 await consent.check();await expect(cta).toHaveAttribute('href','https://t.me/anyminusbot?startapp=promo_v1');
 await expect.poll(()=>kinds).toEqual(['view']);
 await consent.uncheck();await expect(cta).toHaveAttribute('href','https://t.me/anyminusbot?startapp');
 await page.reload();await expect(consent).not.toBeChecked();expect(kinds).toEqual(['view']);
});
