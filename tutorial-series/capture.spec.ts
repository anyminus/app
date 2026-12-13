import {test,expect,type Page,type Locator} from '@playwright/test';
import {mockApi,songs} from '../tests/e2e/fixture';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
const root='series-raw', title='Музыка внутри', next='Музыка рядом';
const lines=['Свет зажигается внутри','Музыка ведёт меня','Этот миг звучит для нас','Я пою, и мир поёт'];
const track='47615319', liveTitle='Еврейский портной';
type Cue={from:number,to:number,duration:number,label:string,speech:string};
async function setup(p:Page,mode:'guest'|'accepted'='guest',camera=false,dual=false,admin=false){
 songs[0].title=title;songs[0].artist='AnyMinus Demo';songs[1].title=next;songs[1].artist='AnyMinus Demo';songs[2].title='Новый день';
 await p.setViewportSize({width:390,height:844});
 await p.addInitScript(()=>localStorage.setItem('anyminus:bright-player-background','false'));
 if(camera&&!dual)await p.addInitScript({content:readFileSync('tutorial-series/performer.js','utf8')+'\nwindow.anyminusPerformer.installCamera();'});
 if(dual){
  await p.addInitScript(()=>{Object.defineProperty(navigator,'platform',{configurable:true,value:'Linux armv8l'});Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Linux; Android 14) Chrome/134.0.0.0 Mobile Safari/537.36'});Object.defineProperty(navigator,'maxTouchPoints',{configurable:true,value:5})});
  await p.addInitScript(()=>{
   const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
   navigator.mediaDevices.enumerateDevices=async()=>['user','environment'].map(facing=>({kind:'videoinput',deviceId:'fake-'+facing,groupId:'fake-'+facing,label:facing,toJSON(){return {}}}));
   navigator.mediaDevices.getUserMedia=async constraints=>{
    if(constraints?.audio===false&&typeof constraints.video==='object'&&typeof constraints.video.facingMode==='object'&&'exact' in constraints.video.facingMode){
     const facing=String(constraints.video.facingMode.exact),canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const ctx=canvas.getContext('2d')!;
     const paint=()=>{const g=ctx.createLinearGradient(0,0,640,480);g.addColorStop(0,facing==='user'?'#5577cc':'#cc7755');g.addColorStop(1,'#181b35');ctx.fillStyle=g;ctx.fillRect(0,0,640,480);ctx.fillStyle='#fff';ctx.font='32px sans-serif';ctx.fillText(facing==='user'?'Front camera':'Rear camera',30,60);};
     paint();const stream=canvas.captureStream(15),t=stream.getVideoTracks()[0],settings=t.getSettings.bind(t);Object.defineProperty(t,'getSettings',{value:()=>({...settings(),facingMode:facing,deviceId:'fake-'+facing})});const timer=setInterval(()=>{if(t.readyState==='ended'){clearInterval(timer);return;}paint()},65);return stream;
    }return gum(constraints)
   };
  });
 }
 const api=await mockApi(p,mode);
 if(admin){
  await p.route('**/v1/recording-story/access',async r=>{const h={'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET, OPTIONS'};await r.fulfill(r.request().method()==='OPTIONS'?{status:204,headers:h}:{json:{admin:true},headers:h})});
  await p.addInitScript(()=>{const sdk=Reflect.get(window,'Telegram').WebApp;Object.assign(sdk,{platform:'ios',isFullscreen:true,safeAreaInset:{top:48},contentSafeAreaInset:{top:44},expand(){}});Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{}})});
 }
 await p.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:lines.map((text,i)=>({text,startMs:i*2000,endMs:(i+1)*2000,startOrigin:'source'}))},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 return api;
}
function b(p:Page,name:string|RegExp){return p.getByRole('button',{name,exact:typeof name==='string'})}
async function open(p:Page,live=false){
 await p.goto(live?'https://anyminus.github.io/app/#/track/'+track:'/');
 if(!live)await b(p,title).click();
 const seek=p.getByRole('slider',{name:'Позиция песни'});
 await expect(seek).toBeEnabled({timeout:live?35000:20000});
 if(await b(p,'Воспроизвести').isVisible())await b(p,'Воспроизвести').click();
 await expect(b(p,'Пауза')).toBeVisible({timeout:12000});
 if(live)await expect(p.getByRole('heading',{name:liveTitle,exact:true})).toBeVisible();
}
async function camera(p:Page,headphones=false){
 await b(p,/Записать видео/).click();
 await p.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:headphones?'Да':'Нет',exact:true}).click();
 await expect(p.getByLabel('Предпросмотр камеры')).toBeVisible();
 await expect(b(p,'Начать запись')).toBeEnabled();
}
async function settings(p:Page){await b(p,'Настройки звука').click();await expect(p.getByRole('checkbox',{name:'Текст на видео'})).toBeVisible()}
async function record(p:Page){
 await b(p,'Начать запись').click();
 await expect(p.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:25000});
 await p.waitForTimeout(1400);await b(p,'Остановить').click();await expect(p.getByRole('heading',{name:'Видео готово!'})).toBeVisible({timeout:25000});
}
async function capture(p:Page,id:string,name:string,category:string,body:(step:(label:string,speech:string,duration:number,action?:()=>Promise<void>)=>Promise<void>)=>Promise<void>,source='fixture'){
 const dir=root+'/'+id;mkdirSync(dir,{recursive:true});
 const session=await p.context().newCDPSession(p);let start=Date.now(),count=0;const frames:{file:string,t:number}[]=[],cues:Cue[]=[];
 const elapsed=()=>Math.max(0,(Date.now()-start)/1000);
 const save=async()=>{let file=String(count++).padStart(6,'0')+'.jpg';let t=elapsed();await p.screenshot({path:dir+'/'+file,type:'jpeg',quality:94});frames.push({file,t});return t};
 session.on('Page.screencastFrame',async e=>{try{let file=String(count++).padStart(6,'0')+'.jpg';writeFileSync(dir+'/'+file,Buffer.from(e.data,'base64'));frames.push({file,t:elapsed()})}finally{await session.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{})}});
 await session.send('Page.startScreencast',{format:'jpeg',quality:91,maxWidth:780,maxHeight:1688,everyNthFrame:1});
 try{
  await body(async(label,speech,duration,action)=>{
   const from=await save();await p.waitForTimeout(650);
   if(action)await action();
   await p.waitForTimeout(1550);const to=await save();
   cues.push({from,to,duration,label,speech});
  });
  await session.send('Page.stopScreencast');frames.sort((a,b)=>a.t-b.t);
  expect(frames.length).toBeGreaterThan(cues.length*2);
  writeFileSync(dir+'/timeline.json',JSON.stringify({id:id.replace('live-',''),name,category,source,revision:process.env.APP_SOURCE_SHA,track:source==='live'?{id:track,title:liveTitle}:null,frames,cues},null,2));
 }finally{await session.send('Page.stopScreencast').catch(()=>{});await session.detach().catch(()=>{})}
}
async function playback(p:Page,kind:number,live=false){
 await open(p,live);
 if(kind!==6){await b(p,'Пауза').click();const seek=p.getByRole('slider',{name:'Позиция песни'});await seek.press('Home');if(await b(p,'Показать микшер').isVisible())await b(p,'Показать микшер').click();}
 const voice=p.getByRole('slider',{name:'Голос артиста',exact:true});
 const id=String(kind).padStart(2,'0'), names:Record<number,string>={3:'Убрать голос исполнителя',4:'Изменить тональность',5:'Изменить темп',6:'Петь по тексту'};
 await capture(p,(live?'live-':'')+id,names[kind],'Плеер',async step=>{
  if(kind===3){
   await step('Открой микшер','В микшере музыка и голос артиста регулируются отдельно.',5);
   await step('Убери вокал','Уменьши громкость голоса артиста до нуля.',5,async()=>{await voice.fill('0');await expect(voice).toHaveValue('0')});
   await step('Верни подсказку','Верни немного оригинального вокала, если нужна подсказка.',5,async()=>{await voice.fill('15');await expect(voice).toHaveValue('15')});
  }else if(kind===4){
   await step('Тональность','Подбери тональность под свой голос.',5);
   await step('На полутон выше','Нажми плюс, чтобы поднять тональность.',5,async()=>{await b(p,'Повысить тональность').click();await expect(p.getByLabel('Тональность в полутонах')).toHaveText('+1')});
   await step('На полутон ниже','Нажми минус, чтобы опустить тональность.',5,async()=>{await b(p,'Понизить тональность').click();await b(p,'Понизить тональность').click();await expect(p.getByLabel('Тональность в полутонах')).toHaveText('-1')});
  }else if(kind===5){
   await step('Темп песни','Изменяй скорость песни независимо от тональности.',5);
   await step('Медленнее','Нажми минус, чтобы петь медленнее.',5,async()=>{await b(p,'Уменьшить скорость').click();await expect(p.getByLabel('Скорость воспроизведения')).toHaveText('0.9×')});
   await step('Верни исходный темп','Нажми плюс, чтобы вернуться к обычной скорости.',5,async()=>{await b(p,'Увеличить скорость').click();await expect(p.getByLabel('Скорость воспроизведения')).toHaveText('1.0×')});
  }else{
   if(await b(p,'Свернуть микшер').isVisible())await b(p,'Свернуть микшер').click();
   await step('Следи за строкой','Активная строка показывает, когда пора петь.',5,async()=>{await p.getByRole('slider',{name:'Позиция песни'}).press('Home');if(await b(p,'Воспроизвести').isVisible())await b(p,'Воспроизвести').click();await p.waitForTimeout(1800)});
   await step('Текст движется в такт','Текст переключается автоматически, если есть таймкоды.',5,async()=>{await p.waitForTimeout(1800)});
   await step('Пой вместе с музыкой','Смотри на следующую строку и продолжай петь.',5);
  }
 },live?'live':'fixture');
}
test('01 search and play',async({page:p})=>{
 await setup(p);await p.goto('/');await expect(b(p,title)).toBeVisible();
 await capture(p,'01','Найти и запустить караоке','Начало',async step=>{
  await step('Найди песню','Открой ЭниМинус и нажми поиск.',5,async()=>{await b(p,'Найти песню').click();await expect(p.getByRole('textbox',{name:'Поиск песни'})).toBeVisible()});
  await step('Выбери песню','Введи название любимой песни.',5,async()=>{await p.getByRole('textbox',{name:'Поиск песни'}).pressSequentially('Музыка',{delay:100});await expect(b(p,title)).toBeVisible();await p.getByRole('textbox',{name:'Поиск песни'}).blur()});
  await step('Начни петь','Выбери готовое караоке и пой по тексту.',5,async()=>{await b(p,title).click();await expect(b(p,'Пауза')).toBeVisible({timeout:20000})});
 });
});
test('02 request karaoke in isolated fixture',async({page:p})=>{
 const api=await setup(p,'accepted');await p.goto('/#/search');const input=p.getByRole('textbox',{name:'Поиск песни'});await expect(input).toBeVisible();
 await capture(p,'02','Создать караоке из песни','Начало',async step=>{
  await step('Найди песню','Найди песню, которой ещё нет в готовом караоке.',6,async()=>{await input.pressSequentially(next,{delay:75});await expect(b(p,next)).toBeVisible()});
  await step('Создай караоке','Открой песню и нажми создать караоке.',6,async()=>{await b(p,next).click();await expect(b(p,'Создать караоке')).toBeVisible({timeout:15000})});
  await step('Следи за статусом','После входа в аккаунт отправь заявку. Подготовка займёт некоторое время.',8,async()=>{await b(p,'Создать караоке').click();await expect.poll(()=>api.enqueued,{timeout:10000}).toBe(1)});
 });
});
for(const k of [3,4,5,6])test(String(k).padStart(2,'0')+' playback',async({page})=>{await setup(page);await playback(page,k)});
test('07 video recording',async({page:p})=>{
 await setup(p,'guest',true);await open(p);
 await capture(p,'07','Записать караоке-видео','Запись',async step=>{
  await step('Включи камеру','Нажми записать видео. Ответь, в наушниках ли ты.',6,async()=>{await camera(p)});
  await step('Запусти запись','Нажми начало записи и дождись обратного отсчёта.',10,async()=>{await b(p,'Начать запись').click();await expect(p.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:25000});await p.waitForTimeout(1700)});
  await step('Останови запись','Когда закончишь выступление, нажми остановить.',7,async()=>{await b(p,'Остановить').click();await expect(p.getByRole('heading',{name:'Видео готово!'})).toBeVisible({timeout:25000})});
 });
});
for(const k of [8,9,11])test(String(k).padStart(2,'0')+' recording audio',async({page:p})=>{
 await setup(p,'guest',true);await open(p);await camera(p,k===11);
 const titleById:Record<number,string>={8:'Эхо и реверберация',9:'Настроить микрофон',11:'Слышать себя в наушниках'};
 await capture(p,String(k).padStart(2,'0'),titleById[k],'Запись',async step=>{
  await step('Настройки звука',k===11?'Подключи наушники и открой настройки звука.':'Открой настройки звука перед записью.',5,async()=>{await settings(p)});
  if(k===8){
   await step('Эхо','Добавь немного эха к голосу.',6,async()=>{const l=p.getByRole('slider',{name:'Эхо',exact:true});await l.scrollIntoViewIfNeeded();await l.fill('25');await expect(l).toHaveValue('25')});
   await step('Реверберация','Настрой реверберацию для ощущения пространства.',6,async()=>{const l=p.getByRole('slider',{name:'Реверберация',exact:true});await l.scrollIntoViewIfNeeded();await l.fill('20');await expect(l).toHaveValue('20')});
  }else if(k===9){
   await step('Голос в записи','Отрегулируй громкость своего голоса.',6,async()=>{const l=p.getByRole('slider',{name:'Голос в записи',exact:true});await l.scrollIntoViewIfNeeded();await l.fill('80');await expect(l).toHaveValue('80')});
   await step('Готово к записи','Закрой настройки и проверь звучание перед записью.',6,async()=>{await b(p,'Закрыть настройки звука').click();await expect(b(p,'Начать запись')).toBeEnabled()});
  }else{
   await step('Слышать себя','Включи прослушивание своего голоса в наушниках.',6,async()=>{const l=p.getByRole('checkbox',{name:'Слышать себя в наушниках'});await l.scrollIntoViewIfNeeded();await l.check();await expect(l).toBeChecked()});
   await step('Громкость мониторинга','Подбери комфортную громкость своего голоса.',6,async()=>{const l=p.getByRole('slider',{name:'Громкость своего голоса'});await l.scrollIntoViewIfNeeded();await l.fill('50');await expect(l).toHaveValue('50')});
  }
 });
});
test('10 dual camera on supported device only',async({page:p})=>{
 await setup(p,'guest',true,true);await open(p);await camera(p);
 await capture(p,'10','Две камеры на совместимых устройствах','Запись',async step=>{
  await step('Смени камеру','На совместимом устройстве можно переключать камеры.',5,async()=>{await b(p,'Сменить камеру').click();await expect(p.getByLabel('Предпросмотр камеры')).toHaveAttribute('data-camera-facing','environment')});
  await step('Картинка в картинке','Нажми картинка в картинке, если функция доступна.',6,async()=>{await b(p,'Картинка в картинке').click();await expect(p.locator('.video-pip-window video')).toBeVisible()});
  await step('Два ракурса','Снимай два ракурса. Возможность зависит от устройства.',5,async()=>{await b(p,'Сменить камеру').click();await expect(p.locator('.video-pip-window video')).toHaveAttribute('data-camera-facing','environment')});
 },'fixture-android');
});
test('12 save video and admin-only audio files',async({page:p})=>{
 await setup(p,'accepted',true,false,true);await open(p);await camera(p);await record(p);
 await capture(p,'12','Сохранить видео и аудиодорожки','Экспорт',async step=>{
  await step('Видео готово','После записи нажми сохранить видео.',5,async()=>{const l=b(p,'Сохранить видео');await expect(l).toBeEnabled();await l.click()});
  await step('Отдельные дорожки','Если доступны технические параметры, открой этот раздел.',6,async()=>{await b(p,'Технические параметры записи').click();await expect(b(p,'Скачать музыку')).toBeEnabled()});
  await step('Музыка и вокал','В этом режиме можно сохранить музыку и вокал отдельно.',7,async()=>{await b(p,'Скачать музыку').click();await expect(b(p,'Скачать вокал')).toBeEnabled();await b(p,'Скачать вокал').click()});
 },'fixture-admin');
});
test('13 Stories without real publication',async({page:p})=>{
 await setup(p,'guest',true);await open(p);await camera(p);await record(p);
 await capture(p,'13','Опубликовать выступление в Stories','Экспорт',async step=>{
  await step('Видео готово','Запиши выступление и открой результат.',5);
  await step('Telegram Stories','Нажми опубликовать в сторис.',5,async()=>{await b(p,'Опубликовать в Stories').click();await expect(p.getByText('Откройте AnyMinus в актуальном Telegram или сохраните видео для Stories.')).toBeVisible()});
  await step('Условия публикации','Для публикации используй актуальный Телеграм с подпиской Премиум.',6);
 });
});
test('14 playlist',async({page:p})=>{
 await setup(p);await p.addInitScript(()=>sessionStorage.setItem('anyminus:playlist-mode','1'));await p.goto('/#/playlists');await expect(b(p,'Новый плейлист')).toBeVisible();
 await capture(p,'14','Создать свой плейлист','Коллекция',async step=>{
  await step('Новый плейлист','Открой плейлисты и нажми новый плейлист.',5,async()=>{await b(p,'Новый плейлист').click();await expect(p.getByRole('textbox',{name:'Название плейлиста'})).toBeVisible()});
  await step('Дай название','Введи название и нажми создать.',5,async()=>{await p.getByRole('textbox',{name:'Название плейлиста'}).fill('Мои песни');await b(p,'Создать').click();await expect(p.locator('.ds-playlist-summary')).toBeVisible()});
  await step('Добавь песни','Найди нужные песни и добавь их в коллекцию.',7,async()=>{await b(p,'Добавить песни').click();await p.getByRole('textbox',{name:'Поиск песен в плейлист'}).fill('Музыка');await b(p,'Добавить '+title).click();await expect(b(p,'Уже добавлено '+title)).toBeDisabled();await b(p,'Готово').click()});
 });
});
test('15 favorite',async({page:p})=>{
 await setup(p);await open(p);
 await capture(p,'15','Добавить песню в избранное','Коллекция',async step=>{
  await step('Добавь в любимое','Нажми сердечко, чтобы сохранить любимую песню.',5,async()=>{await b(p,'В любимое').click()});
  await step('Твои любимые песни','Открой раздел любимое. Песня будет ждать тебя там.',6,async()=>{await p.getByRole('navigation').getByRole('button',{name:'Любимое',exact:true}).click();await expect(b(p,title)).toBeVisible()});
 });
});
test('16 appearance and language',async({page:p})=>{
 await setup(p);await p.goto('/#/settings');await expect(b(p,/Сменить тему/)).toBeVisible();
 await capture(p,'16','Настроить внешний вид','Коллекция',async step=>{
  await step('Оформление','В настройках ЭниМинус открой оформление.',5);
  await step('Светлая или тёмная тема','Переключи тему на ту, которая тебе удобнее.',5,async()=>{await b(p,/Сменить тему/).click()});
  await step('Язык приложения','Выбери язык интерфейса в списке.',5,async()=>{await p.getByRole('combobox',{name:'Язык приложения'}).selectOption('en');await expect(p.locator('html')).toHaveAttribute('lang','en')});
 });
});
// Real guest catalog supplement. No routes, fake songs, private account or backend mutations.
// Fixture videos remain explicitly labelled previews if a public capture is unavailable.
for(const k of [1,3,4,5,6])test('live '+String(k).padStart(2,'0'),async({page:p})=>{
 try{
  await p.setViewportSize({width:390,height:844});await p.addInitScript(()=>localStorage.setItem('anyminus:bright-player-background','false'));
  if(k!==1){await playback(p,k,true);return;}
  await p.goto('https://anyminus.github.io/app/',{waitUntil:'domcontentloaded'});await expect(b(p,'Найти песню')).toBeVisible({timeout:20000});
  await capture(p,'live-01','Найти и запустить караоке','Начало',async step=>{
   await step('Найди песню','Открой ЭниМинус и нажми поиск.',5,async()=>{await b(p,'Найти песню').click();await expect(p.getByRole('textbox',{name:'Поиск песни'})).toBeVisible()});
   await step('Выбери песню','Введи название любимой песни.',5,async()=>{const input=p.getByRole('textbox',{name:'Поиск песни'});await input.pressSequentially(liveTitle,{delay:70});await expect(b(p,liveTitle).first()).toBeVisible({timeout:20000});await input.blur()});
   await step('Начни петь','Выбери готовое караоке и пой по тексту.',5,async()=>{const rows=b(p,liveTitle);if(await rows.count()!==1)throw Error('Ambiguous live search');await rows.click();await expect.poll(()=>p.url()).toContain('/track/'+track);await expect(p.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:30000});if(await b(p,'Воспроизвести').isVisible())await b(p,'Воспроизвести').click();await expect(b(p,'Пауза')).toBeVisible()});
  },'live');
 }catch(e){mkdirSync(root+'/live-'+String(k).padStart(2,'0'),{recursive:true});writeFileSync(root+'/live-'+String(k).padStart(2,'0')+'/unavailable.json',JSON.stringify({reason:String(e).slice(0,1200)}));test.skip(true,'Live capture unavailable; fixture remains explicitly labelled');}
});
