import {test,expect,type Page} from '@playwright/test';
import {mockApi,songs} from '../tests/e2e/fixture';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
const title='Музыка внутри',lines=['Свет зажигается внутри','Музыка ведёт меня','Этот миг звучит для нас','Я пою, и мир поёт'];
const out='feature-captures';mkdirSync(out,{recursive:true});
async function setup(page:Page,mode:'guest'|'accepted'='guest',camera=false){
 songs[0].title=title;songs[0].artist='AnyMinus Demo';songs[1].title='Музыка рядом';songs[1].artist='AnyMinus Demo';songs[2].title='Новый день';
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>localStorage.setItem('anyminus:bright-player-background','false'));
 if(camera)await page.addInitScript({content:readFileSync('storyboards/performer.js','utf8')+'\nwindow.anyminusPerformer.installCamera();'});
 const api=await mockApi(page,mode);
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:lines.map((text,i)=>({text,startMs:i*2000,endMs:(i+1)*2000,startOrigin:'source'}))},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 return api;
}
async function save(page:Page,name:string){await page.screenshot({path:out+'/'+name+'.png',animations:'disabled'}); console.log('CAPTURE',name);}
async function open(page:Page){await page.goto('/');await expect(page.getByRole('button',{name:title,exact:true})).toBeVisible();await page.getByRole('button',{name:title,exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible({timeout:20000});}
test('home, search, real playing and mixer snapshots',async({page})=>{
 await setup(page);await page.goto('/');await expect(page.getByRole('button',{name:title,exact:true})).toBeVisible();await save(page,'home');
 await page.getByRole('button',{name:'Найти песню',exact:true}).click();const input=page.getByRole('textbox',{name:'Поиск песни'});await expect(input).toBeVisible();await save(page,'search-empty');
 await input.fill('Музыка');await expect(page.getByRole('button',{name:title,exact:true})).toBeVisible();await input.blur();await save(page,'search');
 await open(page);await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled();await save(page,'playing');
 await page.getByRole('button',{name:'Пауза',exact:true}).click();const seek=page.getByRole('slider',{name:'Позиция песни'});await seek.fill('0.5');await save(page,'mixer');
 const voice=page.getByRole('slider',{name:'Голос артиста',exact:true});await voice.fill('0');await expect(voice).toHaveValue('0');await save(page,'mixer-off');await voice.fill('15');
 const pitch=page.getByLabel('Тональность в полутонах'),speed=page.getByLabel('Скорость воспроизведения');await page.getByRole('button',{name:'Повысить тональность',exact:true}).click();await expect(pitch).toHaveText('+1');await save(page,'pitch-up');await page.getByRole('button',{name:'Понизить тональность',exact:true}).click();
 await page.getByRole('button',{name:'Уменьшить скорость',exact:true}).click();await expect(speed).toHaveText('0.9×');await save(page,'speed-down');await page.getByRole('button',{name:'Увеличить скорость',exact:true}).click();
 await page.getByRole('button',{name:'Свернуть микшер',exact:true}).click();await save(page,'lyrics');
 await page.getByRole('button',{name:'Воспроизвести',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await save(page,'lyrics-playing');
 await expect.poll(async()=>Number(await seek.inputValue()),{timeout:10000}).toBeGreaterThan(2.4);await save(page,'lyrics-next');
 await expect.poll(async()=>Number(await seek.inputValue()),{timeout:10000}).toBeGreaterThan(4.4);await save(page,'lyrics-third');
});
test('recording UI, dialog, voice and effects',async({page})=>{
 await setup(page,'guest',true);await open(page);
 await page.getByRole('button',{name:/Записать видео/}).click();const dialog=page.getByRole('dialog',{name:'Вы в наушниках?'});await expect(dialog).toBeVisible();await save(page,'headphones');await dialog.getByRole('button',{name:'Нет',exact:true}).click();
 await expect(page.getByLabel('Предпросмотр камеры')).toBeVisible();await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__anyminusProceduralCamera'))).toBe(true);await page.waitForTimeout(600);await save(page,'camera');
 await page.getByRole('button',{name:'Настройки звука',exact:true}).click();await expect(page.getByRole('checkbox',{name:'Текст на видео'})).toBeVisible();await save(page,'settings');
 const voice=page.getByRole('slider',{name:'Голос в записи',exact:true});await voice.scrollIntoViewIfNeeded();await voice.fill('80');await expect(voice).toHaveValue('80');await save(page,'voice-80');
 const echo=page.getByRole('slider',{name:'Эхо',exact:true}),reverb=page.getByRole('slider',{name:'Реверберация',exact:true});await echo.scrollIntoViewIfNeeded();await save(page,'effects-before');await echo.fill('25');await reverb.fill('20');await expect(echo).toHaveValue('25');await expect(reverb).toHaveValue('20');await reverb.scrollIntoViewIfNeeded();await save(page,'effects-after');
 await page.getByRole('button',{name:'Закрыть настройки звука'}).click();const start=page.getByRole('button',{name:'Начать запись',exact:true});await expect(start).toBeEnabled();await start.click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});await save(page,'record');await page.waitForTimeout(1300);await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('heading',{name:'Видео готово!'})).toBeVisible({timeout:20000});await save(page,'result');
});
test('new karaoke request, guest state only',async({page})=>{
 await setup(page);await page.goto('/#/search');const input=page.getByRole('textbox',{name:'Поиск песни'});await input.fill('Музыка рядом');const row=page.getByRole('button',{name:'Музыка рядом',exact:true});await expect(row).toBeVisible();await row.click();const cta=page.getByRole('button',{name:/^(Создать караоке|Войти через Telegram)$/});await expect(cta).toBeVisible({timeout:15000});await save(page,'create-detail');
 if(await page.getByRole('button',{name:'Создать караоке',exact:true}).count()){await page.getByRole('button',{name:'Создать караоке',exact:true}).click();const auth=page.getByRole('dialog',{name:'Необходима авторизация'});await expect(auth).toBeVisible();await save(page,'create-auth');}
});
test('new karaoke request from authenticated fixture, no real backend',async({page})=>{
 const api=await setup(page,'accepted');await page.goto('/#/search');const input=page.getByRole('textbox',{name:'Поиск песни'});await input.fill('Музыка рядом');await page.getByRole('button',{name:'Музыка рядом',exact:true}).click();const create=page.getByRole('button',{name:'Создать караоке',exact:true});await expect(create).toBeVisible({timeout:15000});await save(page,'create-ready-to-request');await create.click();await expect.poll(()=>api.enqueued,{timeout:10000}).toBe(1);await save(page,'create-requested');
});
test.afterAll(()=>{writeFileSync(out+'/provenance.json',JSON.stringify({revision:process.env.APP_SOURCE_SHA,ui:'actual pinned app build',data:'existing mocked E2E API; synthetic demo audio and lyrics; procedural camera; no live account or external publication'},null,2));});
