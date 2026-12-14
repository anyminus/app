import {test,expect,type Page,type Locator} from '@playwright/test';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
const root='series-raw', app='https://anyminus.github.io/app/';
const repertoire=[
 {id:'47615319',title:'Еврейский портной',artist:'Михаил Шуфутинский'},
 {id:'108591168',title:'Матушка',artist:'Татьяна Куртукова'},
 {id:'39089632',title:'Выхода нет',artist:'Сплин'},
 {id:'151040908',title:'Миру мир',artist:'Soldatov'},
 {id:'49380244',title:'Кайфуем!',artist:'Арсен Петросов'},
 {id:'50685843',title:'Кукла колдуна',artist:'Король и Шут'},
 {id:'57702358',title:'Катя-Катерина',artist:'Андрей Державин, Сталкер'},
 {id:'53352489',title:'Красный бархат',artist:'коррупция'}
];
const byEpisode:Record<string,number>={'01':2,'03':1,'04':2,'05':3,'06':1,'07':4,'08':1,'09':6,'11':2,'13':1,'14':4,'15':0,'16':1};
const chosen=new WeakMap<Page,typeof repertoire[number]>();
type Cue={from:number,to:number,duration:number,label:string,speech:string};
async function setup(p:Page,episode:string,camera=false){
 const song=repertoire[byEpisode[episode]??0];chosen.set(p,song);
 await p.setViewportSize({width:390,height:844});
 await p.addInitScript(()=>localStorage.setItem('anyminus:bright-player-background','false'));
 if(camera)await p.addInitScript({content:readFileSync('tutorial-series/performer.js','utf8')+'\nwindow.anyminusPerformer.installCamera();'});
 // Live public app only. No intercepted music, lyrics, catalog, identity, or entitlement responses.
}
async function exactSearchRow(p:Page,song:typeof repertoire[number]){
 const rows=p.locator('button.track-title').filter({hasText:new RegExp('^'+song.title.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')});
 await expect(rows.first()).toBeVisible({timeout:30000});
 // The real row exposes its own artwork URL. Resolve the exact track ID where it is visible.
 const matches:Locator[]=[];
 for(let i=0;i<await rows.count();i++){
  const row=rows.nth(i),container=row.locator('xpath=ancestor::*[.//button[contains(@class,"cover-button")]][1]');
  const urls=await container.locator('img').evaluateAll(imgs=>imgs.map(img=>[img.getAttribute('src'),img.getAttribute('data-src')]).flat().filter(Boolean));
  if(urls.some(url=>new RegExp('(?:^|[^0-9])'+song.id+'(?:[^0-9]|$)').test(String(url))))matches.push(row);
 }
 if(matches.length===1)return matches[0];
 const artistMatches:Locator[]=[];
 for(let i=0;i<await rows.count();i++){const row=rows.nth(i),container=row.locator('xpath=ancestor::*[.//button[contains(@class,"cover-button")]][1]');if((await container.innerText()).includes(song.artist))artistMatches.push(row);}
 if(artistMatches.length===1)return artistMatches[0];
 if(await rows.count()===1)return rows.first();
 throw Error('Cannot distinguish exact real catalog track '+song.id);
}
function b(p:Page,name:string|RegExp){return p.getByRole('button',{name,exact:typeof name==='string'})}
async function open(p:Page){
 const song=chosen.get(p)!;
 await p.goto(app+'#/track/'+song.id,{waitUntil:'domcontentloaded'});
 await expect.poll(()=>p.url()).toContain('/track/'+song.id);
 const seek=p.getByRole('slider',{name:'Позиция песни'});
 await expect(seek).toBeEnabled({timeout:45000});
 if(await b(p,'Воспроизвести').isVisible())await b(p,'Воспроизвести').click();
 await expect(b(p,'Пауза')).toBeVisible({timeout:15000});
 await expect(p.getByText(song.title,{exact:true}).first()).toBeVisible();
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
async function capture(p:Page,id:string,name:string,category:string,body:(step:(label:string,speech:string,duration:number,action?:()=>Promise<void>)=>Promise<void>)=>Promise<void>,source='live'){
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
  writeFileSync(dir+'/timeline.json',JSON.stringify({id:id.replace('live-',''),name,category,source,revision:null,captureUrl:app,captureHarnessRevision:process.env.GITHUB_SHA??null,track:chosen.get(p)??null,frames,cues},null,2));
 }finally{await session.send('Page.stopScreencast').catch(()=>{});await session.detach().catch(()=>{})}
}
async function playback(p:Page,kind:number){
 await open(p);
 if(kind===6){await expect(p.locator('.lyric[data-active="true"]').first()).toBeVisible({timeout:35000});}
 if(kind!==6){await b(p,'Пауза').click();const seek=p.getByRole('slider',{name:'Позиция песни'});await seek.press('Home');if(await b(p,'Показать микшер').isVisible())await b(p,'Показать микшер').click();}
 const voice=p.getByRole('slider',{name:'Голос артиста',exact:true});
 const id=String(kind).padStart(2,'0'), names:Record<number,string>={3:'Убрать голос исполнителя',4:'Изменить тональность',5:'Изменить темп',6:'Петь по тексту'};
 await capture(p,id,names[kind],'Плеер',async step=>{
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
 },'live');
}
test('01 real search and play',async({page:p})=>{
 await setup(p,'01');const song=chosen.get(p)!;await p.goto(app);await expect(b(p,'Найти песню')).toBeVisible({timeout:30000});
 await capture(p,'01','Найти и запустить караоке','Начало',async step=>{
  await step('Найди песню','Открой ЭниМинус и нажми поиск.',5,async()=>{await b(p,'Найти песню').click();await expect(p.getByRole('textbox',{name:'Поиск песни'})).toBeVisible()});
  await step('Выбери песню','Введи название любимой песни.',5,async()=>{const input=p.getByRole('textbox',{name:'Поиск песни'});await input.pressSequentially(song.title,{delay:75});await exactSearchRow(p,song);await input.blur()});
  await step('Начни петь','Выбери готовое караоке и начни петь.',5,async()=>{await (await exactSearchRow(p,song)).click();await expect.poll(()=>p.url()).toContain('/track/'+song.id);await expect(p.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:45000});if(await b(p,'Воспроизвести').isVisible())await b(p,'Воспроизвести').click();await expect(b(p,'Пауза')).toBeVisible()});
 });
});
test('02 real creation entry and authentication prerequisite',async({page:p})=>{
 await setup(p,'02');const song={id:'150371695',title:'Улицам нужен твой огонь',artist:'Баста, GUF'};chosen.set(p,song);
 await p.goto(app+'#/track/'+song.id,{waitUntil:'domcontentloaded'});
 await expect(p.getByText(song.title,{exact:true}).first()).toBeVisible({timeout:30000});
 const cta=p.getByRole('button',{name:/^(Создать караоке|Войти через Telegram)$/}).first();
 await expect(cta).toBeVisible({timeout:20000});
 await capture(p,'02','Как начать создание караоке: вход в аккаунт','Начало',async step=>{
  await step('Выбери песню','Открой песню, для которой ещё нет готового караоке.',6);
  await step('Создание караоке','Для создания караоке требуется вход через Телеграм.',6,async()=>{if(await b(p,'Создать караоке').isVisible()){await b(p,'Создать караоке').click();await expect(p.getByRole('dialog',{name:'Необходима авторизация'})).toBeVisible()}else{await expect(b(p,'Войти через Telegram')).toBeVisible()}});
  await step('Войди в аккаунт','Войди в свой аккаунт, чтобы отправить заявку на создание.',6);
 });
});
for(const k of [3,4,5,6])test(String(k).padStart(2,'0')+' real playback',async({page})=>{await setup(page,String(k).padStart(2,'0'));await playback(page,k)});
test('07 video recording',async({page:p})=>{
 await setup(p,'07',true);await open(p);
 await capture(p,'07','Записать караоке-видео','Запись',async step=>{
  await step('Включи камеру','Нажми записать видео. Ответь, в наушниках ли ты.',6,async()=>{await camera(p)});
  await step('Запусти запись','Нажми начало записи и дождись обратного отсчёта.',10,async()=>{await b(p,'Начать запись').click();await expect(p.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:25000});await p.waitForTimeout(1700)});
  await step('Останови запись','Когда закончишь выступление, нажми остановить.',7,async()=>{await b(p,'Остановить').click();await expect(p.getByRole('heading',{name:'Видео готово!'})).toBeVisible({timeout:25000})});
 });
});
for(const k of [8,9,11])test(String(k).padStart(2,'0')+' recording audio',async({page:p})=>{
 await setup(p,String(k).padStart(2,'0'),true);await open(p);await camera(p,k===11);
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
/* Two original, prerecorded animated shots for the illustrated camera tutorial.
   No physical-camera or compatibility evidence; never intercept catalog or authorization. */
async function prepareDualFootage(p:Page){
 await p.goto('about:blank');
 await p.addScriptTag({path:'tutorial-series/performer.js'});
 const footage=await p.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=540;canvas.height=960;
  const shot=document.createElement('canvas');shot.width=720;shot.height=1280;
  const ctx=canvas.getContext('2d')!;
  const draw=(window as any).anyminusPerformer.draw;
  const sources:string[]=[];
  for(const angle of ['user','environment']){
   const stream=canvas.captureStream(30);
   const mime='video/webm;codecs=vp8';
   if(!MediaRecorder.isTypeSupported(mime))throw Error('Footage encoder unavailable');
   const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:1400000});
   const chunks:Blob[]=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   const stop=new Promise<void>((resolve,reject)=>{recorder.onstop=()=>resolve();recorder.onerror=()=>reject(Error('Footage recording failed'))});
   const start=performance.now();
   function frame(){const t=(performance.now()-start)/1000;draw(shot,t,0);ctx.fillStyle='#140d26';ctx.fillRect(0,0,540,960);
    if(angle==='user'){ctx.drawImage(shot,58,100,604,1074,0,0,540,960)}
    else {ctx.drawImage(shot,0,0,720,1280,0,0,540,960);ctx.fillStyle='#090713';ctx.fillRect(0,884,540,76);ctx.fillStyle='#ccafff';ctx.font='20px sans-serif';ctx.fillText('ОБЩИЙ ПЛАН',25,929)}
   }
   frame();recorder.start(250);const timer=setInterval(frame,33);
   await new Promise(resolve=>setTimeout(resolve,4800));clearInterval(timer);recorder.stop();await stop;stream.getTracks().forEach(x=>x.stop());
   const blob=new Blob(chunks,{type:'video/webm'});
   if(blob.size<10000)throw Error('Empty footage');
   sources.push(await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob)}));
  }
  return sources;
 });
 await p.addInitScript(({front,rear})=>{
  Object.defineProperty(navigator,'platform',{configurable:true,value:'Linux armv8l'});
  Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Linux; Android 14) Chrome/134.0.0.0 Mobile Safari/537.36'});
  Object.defineProperty(navigator,'maxTouchPoints',{configurable:true,value:5});
  const native=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.enumerateDevices=async()=>['user','environment'].map(facing=>({kind:'videoinput',deviceId:'footage-'+facing,groupId:'footage-'+facing,label:'Illustrative footage '+facing,toJSON(){return {}}} as MediaDeviceInfo));
  navigator.mediaDevices.getUserMedia=async constraints=>{
   if(!constraints?.video)return native(constraints);
   const video=typeof constraints.video==='object'?constraints.video:{};
   const requested=typeof video.facingMode==='object'?video.facingMode.exact??video.facingMode.ideal:video.facingMode;
   const facing=(requested==='environment'||JSON.stringify(video.deviceId??'').includes('environment'))?'environment':'user';
   const clip=document.createElement('video');clip.muted=true;clip.loop=true;clip.playsInline=true;clip.src=facing==='user'?front:rear;
   await clip.play();
   const canvas=document.createElement('canvas');canvas.width=540;canvas.height=960;const ctx=canvas.getContext('2d')!;
   ctx.drawImage(clip,0,0,540,960);
   const stream=canvas.captureStream(30),track=stream.getVideoTracks()[0],settings=track.getSettings.bind(track);
   Object.defineProperty(track,'getSettings',{value:()=>({...settings(),facingMode:facing,deviceId:'footage-'+facing})});
   const timer=setInterval(()=>{if(track.readyState==='ended'){clearInterval(timer);clip.pause();clip.removeAttribute('src');clip.load();return}if(clip.readyState>=2)ctx.drawImage(clip,0,0,540,960)},33);
   if(constraints.audio){const audio=await native({audio:constraints.audio,video:false});audio.getAudioTracks().forEach(t=>stream.addTrack(t))}
   return stream;
  };
 },{front:footage[0],rear:footage[1]});
}

test('10 dual camera illustrative prerecorded footage',async({page:p})=>{
 await setup(p,'10');chosen.set(p,repertoire[1]);await prepareDualFootage(p);await open(p);await camera(p);
 const dual=b(p,'Картинка в картинке'),flip=b(p,'Сменить камеру'),primary=p.getByLabel('Предпросмотр камеры'),pip=p.locator('.video-pip-window video');
 await expect(dual).toBeVisible({timeout:15000});
 await capture(p,'10','Две камеры · демонстрация на футажах','Запись',async step=>{
  await step('Демонстрация на футажах','На совместимом устройстве можно включить две камеры.',5);
  await step('Картинка в картинке','Нажми картинка в картинке. Появится второй ракурс.',5,async()=>{await dual.click();await expect(dual).toHaveAttribute('aria-pressed','true');await expect(pip).toBeVisible();await expect(pip).toHaveAttribute('data-camera-facing','environment');await expect.poll(()=>pip.evaluate((v:HTMLVideoElement)=>v.videoWidth)).toBeGreaterThan(0)});
  await step('Поменяй ракурсы','Переключай основной и дополнительный кадр.',5,async()=>{await flip.click();await expect(primary).toHaveAttribute('data-camera-facing','environment');await expect(pip).toHaveAttribute('data-camera-facing','user');await expect(pip).toBeVisible();await b(p,'Начать запись').click();await expect(p.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:25000});await p.waitForTimeout(1000)});
 });
 await b(p,'Остановить').click();await expect(p.getByRole('heading',{name:'Видео готово!'})).toBeVisible({timeout:25000});
 // Completion of the genuine UI recording workflow is required before keeping the timeline.
 const file=root+'/10/timeline.json';const t=JSON.parse(readFileSync(file,'utf8'));t.cameraSource='prerecorded_original_animated_footage';t.physicalDeviceVerified=false;writeFileSync(file,JSON.stringify(t,null,2));
});

test('12 real browser video download',async({page:p})=>{
 await setup(p,'12',true);await open(p);await camera(p);await record(p);
 await capture(p,'12','Сохранить караоке-видео в браузере','Экспорт',async step=>{
  await step('Видео готово','После записи открой готовое выступление.',5);
  await step('Сохранить видео','Нажми сохранить видео, чтобы скачать файл на устройство.',6,async()=>{const link=p.getByRole('link',{name:'Сохранить видео',exact:true});await expect(link).toBeVisible();const [download]=await Promise.all([p.waitForEvent('download',{timeout:15000}),link.click()]);expect(await download.failure()).toBeNull();expect(download.suggestedFilename()).toMatch(/\.(mp4|webm)$/i);});
  await step('Готово','Сохранившийся файл можно открыть на своём устройстве.',5);
 });
});
test('13 Stories without real publication',async({page:p})=>{
 await setup(p,'13',true);await open(p);await camera(p);await record(p);
 await capture(p,'13','Опубликовать выступление в Stories','Экспорт',async step=>{
  await step('Видео готово','Запиши выступление и открой результат.',5);
  await step('Telegram Stories','Нажми опубликовать в сторис.',5,async()=>{await b(p,'Опубликовать в Stories').click();await expect(p.getByText('Откройте AnyMinus в актуальном Telegram или сохраните видео для Stories.')).toBeVisible()});
  await step('Условия публикации','Для публикации используй актуальный Телеграм с подпиской Премиум.',6);
 });
});
test('14 playlist',async({page:p})=>{
 await setup(p,'14');const title=chosen.get(p)!.title;await p.goto(app);const profile=p.getByRole('navigation').getByRole('button',{name:'Профиль',exact:true});await expect(profile).toBeVisible();for(let i=0;i<5;i++)await profile.click();await p.getByRole('navigation').getByRole('button',{name:'Плейлисты',exact:true}).click();await expect(b(p,'Новый плейлист')).toBeVisible();
 await capture(p,'14','Создать свой плейлист','Коллекция',async step=>{
  await step('Новый плейлист','Открой плейлисты и нажми новый плейлист.',5,async()=>{await b(p,'Новый плейлист').click();await expect(p.getByRole('textbox',{name:'Название плейлиста'})).toBeVisible()});
  await step('Дай название','Введи название и нажми создать.',5,async()=>{await p.getByRole('textbox',{name:'Название плейлиста'}).fill('Мои песни');await b(p,'Создать').click();await expect(p.locator('.ds-playlist-summary')).toBeVisible()});
  await step('Добавь песни','Найди нужные песни и добавь их в коллекцию.',7,async()=>{await b(p,'Добавить песни').click();await p.getByRole('textbox',{name:'Поиск песен в плейлист'}).fill(title);await b(p,'Добавить '+title).click();await expect(b(p,'Уже добавлено '+title)).toBeDisabled();await b(p,'Готово').click()});
 });
});
test('15 favorite',async({page:p})=>{
 await setup(p,'15');const title=chosen.get(p)!.title;await open(p);
 await capture(p,'15','Добавить песню в избранное','Коллекция',async step=>{
  await step('Добавь в любимое','Нажми сердечко, чтобы сохранить любимую песню.',5,async()=>{await b(p,'В любимое').click()});
  await step('Твои любимые песни','Открой раздел любимое. Песня будет ждать тебя там.',6,async()=>{await expect(b(p,'Убрать из любимого')).toBeVisible();await p.goBack().catch(()=>{});if(!(await p.getByRole('navigation').isVisible()))await p.goto(app);await p.getByRole('navigation').getByRole('button',{name:'Любимое',exact:true}).click();await expect(b(p,title)).toBeVisible({timeout:20000})});
 });
});
test('16 appearance and language',async({page:p})=>{
 await setup(p,'16');await p.goto(app+'#/settings');await expect(b(p,/Сменить тему/)).toBeVisible();
 await capture(p,'16','Настроить внешний вид','Коллекция',async step=>{
  await step('Оформление','В настройках ЭниМинус открой оформление.',5);
  await step('Светлая или тёмная тема','Переключи тему на ту, которая тебе удобнее.',5,async()=>{await b(p,/Сменить тему/).click()});
  await step('Язык приложения','Выбери язык интерфейса в списке.',5,async()=>{await p.getByRole('combobox',{name:'Язык приложения'}).selectOption('en');await expect(p.locator('html')).toHaveAttribute('lang','en')});
 });
});
