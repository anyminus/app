import {test,expect,type Locator,type Page} from '@playwright/test';
// Drive the real range control by pointer; fill() may be ignored by React's range change tracking.
async function seekTimeline(slider:Locator,seconds:number){await expect(slider).toBeEnabled();const max=Number(await slider.getAttribute('max'));const box=await slider.boundingBox();if(!box||!Number.isFinite(max)||max<=0)throw Error('Timeline not ready');const inset=8;await slider.click({position:{x:inset+(box.width-2*inset)*Math.max(0,Math.min(1,seconds/max)),y:box.height/2}});}

import {mockApi} from './fixture';
import {delayedClock,resolveDelay,resolveRecordingDelay,usesCarPlayEstimate,type ClockSample,type AudioDiagnostics} from '../../src/recordingSync';
test.describe.configure({timeout:60000});
test.use({launchOptions:{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']},permissions:['camera','microphone']});
// Observe actual gradient fills on both real Canvas surfaces, not CSS chrome.
async function observeVideoCanvasShades(page:Page){
 await page.addInitScript(()=>{
  const fill=CanvasRenderingContext2D.prototype.fillRect,counts={display:0,export:0};Reflect.set(window,'__videoCanvasShadeFills',counts);
  CanvasRenderingContext2D.prototype.fillRect=function(...args:Parameters<CanvasRenderingContext2D['fillRect']>){
   if(this.fillStyle instanceof CanvasGradient){
    if(this.canvas.classList.contains('fullscreen-video-display'))counts.display++;
    if(this.canvas.classList.contains('video-overlay'))counts.export++;
   }
   return fill.apply(this,args);
  };
 });
}
async function expectNoVideoCanvasShades(page:Page){expect(await page.evaluate(()=>Reflect.get(window,'__videoCanvasShadeFills'))).toEqual({display:0,export:0});}
test('fullscreen video capture keeps controls above camera and exports a file',async({page})=>{
 await observeVideoCanvasShades(page);
 await page.setViewportSize({width:390,height:844});
 const api=await mockApi(page);
 await page.addInitScript(()=>{const draw=CanvasRenderingContext2D.prototype.fillText;Reflect.set(window,'__screenLyrics',[]);CanvasRenderingContext2D.prototype.fillText=function(...args:Parameters<CanvasRenderingContext2D['fillText']>){if(this.canvas.classList.contains('fullscreen-video-display')&&this.globalAlpha>0){const box=this.canvas.getBoundingClientRect(),dock=document.querySelector('.karaoke-dock')?.getBoundingClientRect();const font=Number(this.font.match(/([0-9.]+)px/)?.[1]??0);const items=Reflect.get(window,'__screenLyrics') as {text:string;bottom:number;dock:number}[];items.push({text:args[0],bottom:box.top+(args[2]+font)*box.height/this.canvas.height,dock:dock?.top??box.bottom});if(items.length>100)items.shift();}return draw.apply(this,args)}});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'Fullscreen verse',startMs:0,endMs:5000,startOrigin:'source'},{text:'Next verse',startMs:5000,endMs:6500,startOrigin:'source'},{text:'Third verse',startMs:6500,endMs:7900,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.goto('/');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 const camera=page.getByLabel('Предпросмотр камеры');
 await expect(camera).toBeVisible();
 await expect(page.locator('.karaoke-lyrics')).toBeHidden();await expect(page.locator('.fullscreen-video-display')).toBeVisible();await expect(page.getByRole('region',{name:'Микшер',exact:true})).toBeVisible();
 await page.getByRole('slider',{name:'Позиция песни'}).press('Home');await expect.poll(()=>page.evaluate(()=> (Reflect.get(window,'__screenLyrics') as {text:string;bottom:number;dock:number}[]).some(row=>row.text==='Fullscreen verse'&&row.bottom<=row.dock))).toBe(true);await expect.poll(()=>page.evaluate(()=> (Reflect.get(window,'__screenLyrics') as {text:string;bottom:number;dock:number}[]).some(row=>row.text==='Third verse'&&row.bottom<=row.dock))).toBe(true);
 const start=page.getByRole('button',{name:'Начать запись',exact:true}),settings=page.getByRole('button',{name:'Настройки звука',exact:true}),cancel=page.locator('.karaoke-header').getByRole('button',{name:'Закрыть',exact:true});await expect(start).toHaveClass(/video-record-main/);await expect(page.locator('.video-capture-actions').getByRole('button',{name:'Начать запись',exact:true})).toHaveCount(0);await expect(page.locator('.video-capture-actions').getByRole('button',{name:'Отмена',exact:true})).toHaveCount(0);await expect(settings).toHaveClass(/video-mode-settings/);await expect(page.locator('.video-capture-actions input[type=checkbox]')).toHaveCount(0);
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});const a=(await start.boundingBox())!,b=(await settings.boundingBox())!,d=(await cancel.boundingBox())!;
  const cam=(await camera.boundingBox())!,dock=(await page.locator('.karaoke-dock').boundingBox())!;expect(cam.width).toBeCloseTo(width,0);expect(cam.height).toBeCloseTo(width*16/9,0);const canvas=(await page.locator('.fullscreen-video-display').boundingBox())!;expect(canvas.x).toBeCloseTo(cam.x,0);expect(canvas.y).toBeCloseTo(cam.y,0);expect(canvas.width).toBeCloseTo(cam.width,0);expect(canvas.height).toBeCloseTo(cam.height,0);expect(a.y).toBeGreaterThanOrEqual(dock.y);expect(b.y+b.height).toBeLessThanOrEqual(dock.y);expect(b.x+b.width).toBeGreaterThan(width-25);const header=(await page.locator('.karaoke-header').boundingBox())!;expect(d.x+d.width).toBeCloseTo(header.x+header.width,0);expect(d.y).toBeCloseTo(header.y,0);expect(d.height).toBeCloseTo(header.height,0);expect(d.width).toBeCloseTo(52.8,0);expect(b.y).toBeGreaterThanOrEqual(header.y+header.height-1);const cross=(await cancel.locator('svg').boundingBox())!;expect(cross.width).toBeCloseTo(32,0);const fav=(await page.locator('.transport-right > button').nth(0).boundingBox())!,share=(await page.locator('.transport-right > button').nth(1).boundingBox())!,mix=(await page.locator('.transport-left > button').boundingBox())!;expect(mix.x+mix.width).toBeLessThan(a.x);expect(fav.x).toBeGreaterThan(a.x+a.width);expect(share.x-fav.x-fav.width).toBeCloseTo(8,0);expect(share.x+share.width).toBeCloseTo(width-20,0);const flip=(await page.getByRole('button',{name:'Сменить камеру'}).boundingBox())!;expect(flip.x+flip.width).toBeCloseTo(b.x+b.width,0);expect(flip.y).toBeGreaterThanOrEqual(b.y+b.height);expect(b.width).toBeCloseTo(52.8,0);expect(flip.width).toBeCloseTo(52.8,0);for(const icon of [settings,page.getByRole('button',{name:'Сменить камеру'})]){const svg=(await icon.locator('svg').boundingBox())!;expect(svg.width).toBeCloseTo(26.4,0);expect(svg.height).toBeCloseTo(26.4,0);}expect(dock.y+dock.height).toBeLessThanOrEqual(844);
 }
 await page.setViewportSize({width:390,height:844});
 await expect(start).toBeEnabled();await start.click();
 await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled();
 await page.waitForTimeout(1300);
 await expectNoVideoCanvasShades(page);
 await page.getByRole('button',{name:'Остановить',exact:true}).click();
 const save=page.getByRole('link',{name:'Сохранить видео'});
 await expect(save).toBeVisible();
 const href=await save.getAttribute('href');expect(href).toMatch(/^blob:/);
 expect(await page.evaluate(async u=>(await (await fetch(u!)).blob()).size,href)).toBeGreaterThan(1000);
 await expect(page.getByRole('heading',{name:'Видео готово!'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Технические параметры записи'})).toHaveCount(0);await expect(page.locator('.video-take-report')).toHaveCount(0);
 await expect(page.getByRole('link',{name:'Скачать музыку'})).toHaveCount(0);
 await page.getByRole('button',{name:'Опубликовать в Stories'}).click();
 await expect(page.getByText('Откройте AnyMinus в актуальном Telegram или сохраните видео для Stories.')).toBeVisible();
 await expect(save).toHaveAttribute('href',href!);
 await expect(page.getByLabel('Предпросмотр камеры')).toHaveCount(0);
 expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});
test('camera denial restores ordinary playback',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{throw new DOMException('denied','NotAllowedError')}})});
 await mockApi(page);await page.goto('/');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 await expect(page.getByText('Разрешите доступ к камере и микрофону.')).toBeVisible();
 await page.getByRole('button',{name:'Воспроизвести',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
});

test('video recording recovers after initial audio start fails',async({page})=>{
 await page.addInitScript(()=>{const original=AudioBufferSourceNode.prototype.start;let first=true;AudioBufferSourceNode.prototype.start=function(...args:Parameters<AudioBufferSourceNode['start']>){if(first){first=false;throw new DOMException('Автовоспроизведение заблокировано','NotAllowedError')}return original.apply(this,args)}});
 const api=await mockApi(page);await page.goto('/');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('Автовоспроизведение заблокировано');
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 await expect(page.getByLabel('Предпросмотр камеры')).toBeVisible();
 await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();
 await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 await page.waitForTimeout(1200);
 await page.getByRole('button',{name:'Остановить',exact:true}).click();
 await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
 expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});

test('video recording survives timeline and ten-second jumps',async({page})=>{
 await page.addInitScript(()=>{const start=MediaRecorder.prototype.start,stop=MediaRecorder.prototype.stop;Reflect.set(window,'__videoStarts',0);Reflect.set(window,'__videoStops',0);MediaRecorder.prototype.start=function(...args:Parameters<MediaRecorder['start']>){if(this.stream.getVideoTracks().length)Reflect.set(window,'__videoStarts',Number(Reflect.get(window,'__videoStarts'))+1);return start.apply(this,args)};MediaRecorder.prototype.stop=function(){if(this.stream.getVideoTracks().length)Reflect.set(window,'__videoStops',Number(Reflect.get(window,'__videoStops'))+1);return stop.call(this)}});
 await page.addInitScript(()=>localStorage.setItem('anyminus:karaoke-autoplay-v1','true'));
 await mockApi(page);
 let recommendationReads=0;
 await page.route(/\/v1\/karaoke\/recommendations(?:\?|$)/,r=>{recommendationReads++;return r.abort()});
 const pair='00000000-0000-4000-8000-000000000001',duration=30,bytes=duration*48000,wav=Buffer.alloc(44+bytes);
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(bytes,40);
 for(let i=0;i<duration*24000;i++)wav.writeInt16LE(Math.round(8000*Math.sin(2*Math.PI*440*i/24000)),44+i*2);
 let media=0;
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/playback$/,r=>r.request().method()==='OPTIONS'?r.fallback():r.fulfill({json:{pairOperationId:pair,durationSeconds:duration,instrumental:'/demo/catalog/media/'+pair+'/instrumental',vocals:'/demo/catalog/media/'+pair+'/vocals'},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/(instrumental|vocals)$/,r=>{const headers={'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'x-anyminus-media-protocol,range,x-anyminus-media-ticket','Access-Control-Allow-Methods':'GET, OPTIONS'};if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});media++;return r.fulfill({body:wav,contentType:'audio/wav',headers})});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'First verse',startMs:0,endMs:5000,startOrigin:'source'},{text:'Second verse',startMs:5000,endMs:20000,startOrigin:'source'},{text:'Final verse',startMs:20000,endMs:29000,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 const slider=page.getByRole('slider',{name:'Позиция песни'}),rec=page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/});
 await expect(page.getByLabel('Предпросмотр камеры')).toBeVisible();await seekTimeline(slider,5.2);await expect.poll(async()=>Math.abs(Number(await slider.inputValue())-5.2)).toBeLessThan(.8);
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect.poll(async()=>await rec.isVisible()?'recording':(await page.locator('.video-karaoke-error,.karaoke-error').allTextContents()).join(' | ')||'starting',{timeout:20000}).toBe('recording');
 await expect(rec).toHaveText(/^REC 0:0[0-4]$/);
 await expect(page.getByRole('button',{name:'Далее',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Следующее караоке',exact:true})).toHaveCount(0);
 await expect.poll(async()=>{const box=await rec.boundingBox();return box?Math.abs(box.x+box.width/2-195):100}).toBeLessThan(2);
 await expect.poll(async()=>{const box=await rec.boundingBox();return box?.y??100}).toBeLessThan(45);
 const elapsed=async()=>{const match=(await rec.innerText()).match(/(\d+):(\d{2})$/);return match?Number(match[1])*60+Number(match[2]):-1};
 const initialElapsed=await elapsed();
 await expect.poll(elapsed).toBeGreaterThan(initialElapsed);
 const position=async()=>Number(await slider.inputValue());
 await expect.poll(position).toBeGreaterThan(5);
 await expect(page.getByRole('button',{name:/^(Назад|Вперёд) 10 секунд$/})).toHaveCount(0);await seekTimeline(slider,17);await expect.poll(position).toBeGreaterThan(15);
 const beforeRewind=await elapsed();await seekTimeline(slider,6);await expect.poll(position).toBeLessThan(10);expect(await elapsed()).toBeGreaterThanOrEqual(beforeRewind);
 await slider.press('Home');await expect.poll(position).toBeLessThan(2);expect(await elapsed()).toBeGreaterThanOrEqual(beforeRewind);
 await seekTimeline(slider,5.5);await expect.poll(position).toBeGreaterThan(5);await expect(rec).toBeVisible();
 expect(await page.evaluate(()=>[Reflect.get(window,'__videoStarts'),Reflect.get(window,'__videoStops')])).toEqual([1,0]);
 await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
 await expect(rec).toHaveCount(0);await expect(page.getByRole('button',{name:'Далее',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Следующее караоке',exact:true})).toHaveCount(0);expect(recommendationReads).toBe(0);expect(await page.evaluate(()=>[Reflect.get(window,'__videoStarts'),Reflect.get(window,'__videoStops')])).toEqual([1,1]);expect(media).toBe(2);
 await expect(page.getByRole('button',{name:'Воспроизвести',exact:true})).toBeVisible();
});

test('timed lyrics are drawn into the captured video canvas and follow a seek',async({page})=>{
 await observeVideoCanvasShades(page);
 await page.addInitScript(()=>{
  const draw=CanvasRenderingContext2D.prototype.fillText,capture=HTMLCanvasElement.prototype.captureStream,start=MediaRecorder.prototype.start;
  Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8});Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});
  const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async(c:MediaStreamConstraints)=>{Reflect.set(window,'__videoRequest',c.video);const stream=await get(c);const video=stream.getVideoTracks()[0];const settings=video.getSettings.bind(video);Object.defineProperty(video,'getSettings',{value:()=>({...settings(),frameRate:30})});Object.defineProperty(video,'getCapabilities',{value:()=>({frameRate:{min:1,max:30}})});return stream}});
  Reflect.set(window,'__overlayText',[]);Reflect.set(window,'__overlayPositions',{});Reflect.set(window,'__overlayTrack',null);Reflect.set(window,'__recordedCanvas',false);
  CanvasRenderingContext2D.prototype.fillText=function(...args:Parameters<CanvasRenderingContext2D['fillText']>){if(this.canvas.classList.contains('video-overlay')){const rows=Reflect.get(window,'__overlayText') as string[];rows.push(args[0]);if(rows.length>150)rows.shift();const size=Number(this.font.match(/([0-9.]+)px/)?.[1]);if(args[0]==='Alpha'||args[0]==='Bravo'){Reflect.get(window,'__overlayPositions')[args[0]]={center:args[2]+size*1.24/2,unit:Math.min(this.canvas.width,this.canvas.height)};}}return draw.apply(this,args)};
  HTMLCanvasElement.prototype.captureStream=function(rate?:number){const stream=capture.call(this,rate);if(this.classList.contains('video-overlay')){Reflect.set(window,'__overlayTrack',stream.getVideoTracks()[0]);Reflect.set(window,'__captureRate',rate);}return stream;};
  MediaRecorder.prototype.start=function(...args:Parameters<MediaRecorder['start']>){if(this.stream.getVideoTracks().length)Reflect.set(window,'__recordedCanvas',this.stream.getVideoTracks()[0]===Reflect.get(window,'__overlayTrack'));return start.apply(this,args)};
 });
 const api=await mockApi(page);
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'Alpha',startMs:0,endMs:3000,startOrigin:'source'},{text:'Bravo',startMs:3000,endMs:6000,startOrigin:'source'},{text:'Charlie',startMs:6000,endMs:7900,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Alpha',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 await page.getByRole('button',{name:'Настройки звука',exact:true}).click();const checkbox=page.getByRole('checkbox',{name:'Текст на видео'});await expect(checkbox).toBeChecked();const textHelp=page.getByRole('button',{name:'Справка: Текст на видео',exact:true});await expect(textHelp).toHaveClass('context-help-quiet');expect((await textHelp.boundingBox())!.x+(await textHelp.boundingBox())!.width).toBeLessThanOrEqual((await checkbox.boundingBox())!.x+1);await expect(checkbox).toHaveAttribute('aria-describedby','recording-lyrics-description');await expect(page.locator('#recording-lyrics-description')).toBeVisible();await textHelp.click();const textBubble=page.getByRole('dialog',{name:'Текст на видео',exact:true});await expect(textBubble).toBeVisible();await textBubble.getByRole('button',{name:'Понятно',exact:true}).click();await expect(checkbox).toBeChecked();
 await checkbox.uncheck();await expect(page.locator('canvas.video-overlay')).toHaveClass(/visible/);await page.evaluate(()=>{(Reflect.get(window,'__overlayText') as string[]).length=0;});await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__overlayText') as string[])).toEqual(expect.arrayContaining(['Test song one','Test artist','AnyMinus']));expect(await page.evaluate(()=>Reflect.get(window,'__overlayText') as string[])).not.toContain('Alpha');await checkbox.check();await page.getByRole('button',{name:'Закрыть настройки звука'}).click();await page.getByRole('slider',{name:'Позиция песни'}).press('Home');
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__overlayText') as string[])).toEqual(expect.arrayContaining(['Alpha','Test song one','Test artist','AnyMinus']));
 await expect.poll(()=>page.evaluate(()=>{const p=Reflect.get(window,'__overlayPositions');if(!p.Alpha||!p.Bravo)return 100;const u=p.Alpha.unit;const nominal=(Math.round(u*.066)+Math.round(u*.0504))*1.24+Math.max(1,Math.round(u*.016));return Math.abs((p.Bravo.center-p.Alpha.center)/nominal-.6);})).toBeLessThan(.02);
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect.poll(async()=>await page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/}).isVisible()?'recording':(await page.locator('.video-karaoke-error,.karaoke-error').allTextContents()).join(' | ')||'starting',{timeout:20000}).toBe('recording');
 expect(await page.evaluate(()=>Reflect.get(window,'__recordedCanvas'))).toBe(true);
 expect(await page.evaluate(()=>Reflect.get(window,'__captureRate'))).toBe(30);
 expect(await page.evaluate(()=>Reflect.get(window,'__videoRequest').frameRate)).toEqual({ideal:30,max:30});
 await page.evaluate(()=>{(Reflect.get(window,'__overlayText') as string[]).length=0;});
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__overlayText') as string[])).toEqual(expect.arrayContaining(['Test song one','Test artist','AnyMinus']));
 await seekTimeline(page.getByRole('slider',{name:'Позиция песни'}),3.3);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__overlayText') as string[])).toContain('Charlie');
 await page.waitForTimeout(600);await expectNoVideoCanvasShades(page);await page.getByRole('button',{name:'Остановить',exact:true}).click();const save=page.getByRole('link',{name:'Сохранить видео'});await expect(save).toBeVisible();
 expect(await page.evaluate(()=>(Reflect.get(window,'__overlayTrack') as MediaStreamTrack).readyState)).toBe('ended');const href=await save.getAttribute('href');expect(await page.evaluate(async u=>(await (await fetch(u!)).blob()).size,href)).toBeGreaterThan(1000);expect(api.media).toBe(2);
});

test('opening camera retains playing position and recording resumes both stems from that offset',async({page})=>{
 await page.addInitScript(()=>{const original=AudioBufferSourceNode.prototype.start;const offsets:number[]=[];Reflect.set(window,'__recordingOffsets',offsets);AudioBufferSourceNode.prototype.start=function(...args:Parameters<AudioBufferSourceNode['start']>){// Calibration probes use start(when); actual stems use start(when,offset).
 if(args.length>=2)offsets.push(args[1]??0);return original.apply(this,args)}});
 const api=await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 const slider=page.getByRole('slider',{name:'Позиция песни'});const position=async()=>Number(await slider.inputValue());
 await expect.poll(position).toBeGreaterThan(1.5);
 const before=await position();await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();await expect(slider).toBeEnabled();
 const held=await position();expect(held).toBeGreaterThanOrEqual(before-.15);expect(held).toBeLessThan(before+1.5);
 await page.waitForTimeout(400);expect(await position()).toBe(held);
 await page.getByRole('button',{name:'Настройки звука',exact:true}).click();const overlay=page.getByRole('checkbox',{name:'Текст на видео'});if(await overlay.isEnabled())await overlay.uncheck();await page.getByRole('button',{name:'Закрыть настройки звука'}).click();
 await page.evaluate(()=>{(Reflect.get(window,'__recordingOffsets') as number[]).length=0;});
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 const offsets=await page.evaluate(()=>Reflect.get(window,'__recordingOffsets') as number[]);
 expect(offsets).toHaveLength(2);for(const offset of offsets)expect(Math.abs(offset-held)).toBeLessThan(.15);
 await expect.poll(position).toBeGreaterThan(held+.1);await page.getByRole('button',{name:'Остановить',exact:true}).click();
 await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();expect(api.media).toBe(2);
});

test('unsupported recorder leaves normal karaoke available without requesting camera',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator,'platform',{configurable:true,value:'Linux armv8l'});Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Linux; Android 14) Chrome/134.0.0.0 Mobile Safari/537.36'});Object.defineProperty(navigator,'maxTouchPoints',{configurable:true,value:5})});
 await page.addInitScript(()=>{Object.defineProperty(window,'MediaRecorder',{configurable:true,value:undefined});Reflect.set(window,'__cameraCalls',0);Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{Reflect.set(window,'__cameraCalls',1);throw Error('unexpected camera request')}})});
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:/Записать видео/})).toBeDisabled();
 await expect(page.getByText(/Ваш телефон или браузер не поддерживает видеокараоке/)).toBeVisible();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeEnabled();
 expect(await page.evaluate(()=>Reflect.get(window,'__cameraCalls'))).toBe(0);
});
test('Android camera constraints fallback preserves branded canvas recording',async({page})=>{
 await page.addInitScript(()=>{
 Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Linux; Android 14) Chrome/134.0.0.0 Mobile Safari/537.36'});
 const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);Reflect.set(window,'__cameraCalls',0);
 Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async(c:MediaStreamConstraints)=>{const count=Number(Reflect.get(window,'__cameraCalls'))+1;Reflect.set(window,'__cameraCalls',count);if(count===1)throw new DOMException('unsupported constraints','OverconstrainedError');return get(c)}});
 const start=MediaRecorder.prototype.start;MediaRecorder.prototype.start=function(...args:Parameters<MediaRecorder['start']>){if(this.stream.getVideoTracks().length)Reflect.set(window,'__androidMime',this.mimeType);return start.apply(this,args)};
 });
 await mockApi(page);
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'Android line',startMs:0,endMs:5000,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Android line',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();await expect(page.getByRole('checkbox',{name:'Текст на видео'})).toBeChecked();await page.getByRole('button',{name:'Закрыть настройки звука'}).click();await expect(page.locator('canvas.video-overlay')).toHaveClass(/visible/);
 expect(await page.evaluate(()=>Reflect.get(window,'__cameraCalls'))).toBe(2);
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 expect(await page.evaluate(()=>Reflect.get(window,'__androidMime'))).toMatch(/video\/webm/);
 await page.waitForTimeout(1100);await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
});

test('native Apple recording prefers MP4 and shares only the actual file with manual fallback',async({page})=>{
 await page.addInitScript(()=>{
 Object.defineProperty(navigator,'platform',{configurable:true,value:'iPhone'});
 navigator.mediaDevices.enumerateDevices=async()=>['user','environment'].map(facing=>({kind:'videoinput',deviceId:facing,groupId:facing,label:facing,toJSON(){return {}}}));
 const supports=MediaRecorder.isTypeSupported.bind(MediaRecorder);Reflect.set(window,'__codecAttempts',[]);
 MediaRecorder.isTypeSupported=(type:string)=>{(Reflect.get(window,'__codecAttempts') as string[]).push(type);return supports(type);};
 Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
 Object.defineProperty(navigator,'share',{configurable:true,value:(data:ShareData)=>{const file=data.files?.[0];Reflect.set(window,'__shareData',{keys:Object.keys(data),name:file?.name,type:file?.type,size:file?.size});return new Promise<void>((_,reject)=>{Reflect.set(window,'__rejectShare',()=>reject(new DOMException('Test failure','DataError')));});}});
 });
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();await expect(page.getByRole('button',{name:'Картинка в картинке'})).toHaveCount(0);await expect(page.getByRole('button',{name:'Сменить камеру'})).toBeVisible();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();const overlay=page.getByRole('checkbox',{name:'Текст на видео'});if(await overlay.isEnabled())await overlay.uncheck();await page.getByRole('button',{name:'Закрыть настройки звука'}).click();
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 expect((await page.evaluate(()=>Reflect.get(window,'__codecAttempts') as string[])).every(type=>(type.startsWith('video/mp4')||type.startsWith('audio/mp4')))).toBe(true);
 await page.waitForTimeout(1100);await page.getByRole('button',{name:'Остановить',exact:true}).click();const save=page.getByRole('link',{name:'Сохранить видео'});await expect(save).toBeVisible();
 await page.getByRole('button',{name:'Поделиться',exact:true}).click();await expect(page.getByRole('button',{name:'Открыто меню отправки…'})).toBeDisabled();await expect(save).toBeVisible();await expect(save).toHaveAttribute('aria-disabled','true');await expect(save).toHaveAttribute('href',/^blob:/);
 const payload=await page.evaluate(()=>Reflect.get(window,'__shareData') as {keys:string[];name:string;type:string;size:number});
 expect(payload.keys).toEqual(['files']);expect(payload.type).toBe('video/mp4');expect(payload.name).toMatch(/^AnyMinus-\d+\.mp4$/);expect(payload.name.endsWith(payload.type.split('/')[1])).toBe(true);expect(payload.size).toBeGreaterThan(1000);
 await page.evaluate(()=>Reflect.get(window,'__rejectShare')());await expect(page.getByText('Не удалось передать файл. Сохраните видео и прикрепите его в мессенджере.')).toBeVisible();await expect(save).toBeVisible();await expect(page.getByRole('button',{name:'Поделиться',exact:true})).toBeEnabled();
 await expect(page.getByRole('button',{name:'Опубликовать в Instagram'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Опубликовать в TikTok'})).toHaveCount(0);

});

test('iPhone without MP4 support never opens camera or falls back to WebM',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator,'platform',{configurable:true,value:'iPhone'});MediaRecorder.isTypeSupported=(type:string)=>type.startsWith('video/webm');Reflect.set(window,'__cameraCalls',0);Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{Reflect.set(window,'__cameraCalls',1);throw Error('unexpected camera request')}})});
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:/Записать видео/})).toBeDisabled();await expect(page.getByText(/недоступна запись MP4/)).toBeVisible();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeEnabled();
 expect(await page.evaluate(()=>Reflect.get(window,'__cameraCalls'))).toBe(0);
});
test('iPhone failed MP4 encoder never tries WebM or default encoding',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator,'platform',{configurable:true,value:'iPhone'});const Native=MediaRecorder;Reflect.set(window,'__attemptedFormats',[]);class RejectMP4 extends Native{static isTypeSupported(){return true;}constructor(stream:MediaStream,options?:MediaRecorderOptions){(Reflect.get(window,'__attemptedFormats') as string[]).push(options?.mimeType??'default');throw new DOMException('Test encoder unavailable','NotSupportedError');}}Object.defineProperty(window,'MediaRecorder',{configurable:true,value:RejectMP4});});
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();const overlay=page.getByRole('checkbox',{name:'Текст на видео'});if(await overlay.isEnabled())await overlay.uncheck();await page.getByRole('button',{name:'Закрыть настройки звука'}).click();
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByText(/не удалось запустить запись MP4/)).toBeVisible({timeout:20000});await expect(page.getByRole('button',{name:/Записать видео/})).toBeDisabled();await expect(page.getByRole('button',{name:'Воспроизвести',exact:true})).toBeEnabled();
 const attempts=await page.evaluate(()=>Reflect.get(window,'__attemptedFormats') as string[]);expect(attempts.length).toBeGreaterThan(0);expect(attempts.every(type=>type.startsWith('video/mp4'))).toBe(true);
});

test('video mixer changes live stem gain without restarting the recording',async({page})=>{
 await page.addInitScript(()=>{
  const start=MediaRecorder.prototype.start,stop=MediaRecorder.prototype.stop,target=AudioParam.prototype.setTargetAtTime;
  Reflect.set(window,'__mixerRecorderStarts',0);Reflect.set(window,'__mixerRecorderStops',0);Reflect.set(window,'__mixerGainChanges',[]);
  MediaRecorder.prototype.start=function(...args:Parameters<MediaRecorder['start']>){if(this.stream.getVideoTracks().length)Reflect.set(window,'__mixerRecorderStarts',Number(Reflect.get(window,'__mixerRecorderStarts'))+1);return start.apply(this,args)};
  MediaRecorder.prototype.stop=function(){if(this.stream.getVideoTracks().length)Reflect.set(window,'__mixerRecorderStops',Number(Reflect.get(window,'__mixerRecorderStops'))+1);return stop.call(this)};
  AudioParam.prototype.setTargetAtTime=function(...args:Parameters<AudioParam['setTargetAtTime']>){(Reflect.get(window,'__mixerGainChanges') as number[]).push(args[0]);return target.apply(this,args)};
 });
 const api=await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();
 const mixer=page.getByRole('region',{name:'Микшер',exact:true}),open=page.getByRole('button',{name:'Показать микшер',exact:true}),close=page.getByRole('button',{name:'Свернуть микшер',exact:true});
 await expect(mixer).toBeVisible();await close.click();await expect(mixer).toHaveCount(0);await open.click();await expect(mixer).toBeVisible();await expect(close).toHaveAttribute('aria-expanded','true');
 const music=mixer.getByRole('slider',{name:'Музыка',exact:true}),vocals=mixer.getByRole('slider',{name:'Голос артиста',exact:true});
 await music.fill('65');await expect(music).toHaveValue('65');await close.click();await expect(mixer).toHaveCount(0);
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();const rec=page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/});await expect(rec).toBeVisible({timeout:20000});
 await open.click();await expect(mixer).toBeVisible();await expect(music).toHaveValue('65');
 await page.evaluate(()=>{(Reflect.get(window,'__mixerGainChanges') as number[]).length=0;});
 await music.fill('37');await expect(music).toHaveValue('37');await vocals.fill('42');await expect(vocals).toHaveValue('42');
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__mixerGainChanges') as number[])).toEqual(expect.arrayContaining([.37,.42]));
 await mixer.getByRole('button',{name:'Приглушить: Голос артиста'}).click();await expect(vocals).toBeDisabled();await expect(vocals).toHaveValue('0');
 await close.click();await expect(mixer).toHaveCount(0);await expect(rec).toBeVisible();await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled();
 expect(await page.evaluate(()=>[Reflect.get(window,'__mixerRecorderStarts'),Reflect.get(window,'__mixerRecorderStops')])).toEqual([1,0]);
 await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
 expect(await page.evaluate(()=>[Reflect.get(window,'__mixerRecorderStarts'),Reflect.get(window,'__mixerRecorderStops')])).toEqual([1,1]);expect(api.media).toBe(2);
});

test('video canvas animates natural lyric transition and snaps on a seek without compensation',async({page})=>{
 await page.addInitScript(()=>{
 localStorage.setItem('anyminus.video.sync.v1',JSON.stringify({mode:'off',manualMs:150}));
 const draw=CanvasRenderingContext2D.prototype.fillText;Reflect.set(window,'__motionFrames',[]);
 CanvasRenderingContext2D.prototype.fillText=function(...args:Parameters<CanvasRenderingContext2D['fillText']>){if(this.canvas.classList.contains('video-overlay')&&document.querySelector('.video-karaoke-rec')){const size=Number(this.font.match(/([0-9.]+)px/)?.[1]);const frames=Reflect.get(window,'__motionFrames') as {text:string;size:number;y:number;alpha:number}[];frames.push({text:args[0],size,y:args[2],alpha:this.globalAlpha});}return draw.apply(this,args)};
 });
 await mockApi(page);await page.emulateMedia({reducedMotion:'no-preference'});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'Alpha',startMs:0,endMs:2500,startOrigin:'source'},{text:'Bravo',startMs:2500,endMs:5500,startOrigin:'source'},{text:'Charlie',startMs:5500,endMs:7900,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Alpha',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();const timeline=page.getByRole('slider',{name:'Позиция песни'});await expect(page.getByLabel('Предпросмотр камеры')).toBeVisible();await expect(timeline).toBeEnabled();await seekTimeline(timeline,0);await expect.poll(async()=>Number(await timeline.inputValue())).toBeLessThan(.2);await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 const frames=()=>page.evaluate(()=>Reflect.get(window,'__motionFrames') as {text:string;size:number;y:number;alpha:number}[]);
 await expect.poll(async()=>new Set((await frames()).filter(f=>f.text==='Bravo').map(f=>f.size)).size,{timeout:5500}).toBeGreaterThan(2);
 await expect.poll(async()=>(await frames()).some(f=>f.text==='Alpha'&&f.alpha>0&&f.alpha<1)).toBe(true);
 const before=await page.getByRole('slider',{name:'Позиция песни'}).inputValue();expect(Number(before)).toBeGreaterThan(2);
 await seekTimeline(page.getByRole('slider',{name:'Позиция песни'}),5.9);await expect.poll(async()=>Number(await page.getByRole('slider',{name:'Позиция песни'}).inputValue())).toBeGreaterThan(5.5);
 await page.evaluate(()=>{(Reflect.get(window,'__motionFrames') as unknown[]).length=0;});
 await expect.poll(async()=>(await frames()).some(f=>f.text==='Charlie'&&f.alpha===1)).toBe(true);
 expect((await frames()).filter(f=>f.text==='Charlie').every(f=>f.alpha===1)).toBe(true);
 await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
});

test('video pitch and tempo use a continuous recording audio bus',async({page})=>{
 await page.addInitScript(()=>{
  const connect=AudioNode.prototype.connect,start=MediaRecorder.prototype.start,stop=MediaRecorder.prototype.stop,sourceStart=AudioBufferSourceNode.prototype.start;
  Reflect.set(window,'__pitchVideoStarts',0);Reflect.set(window,'__pitchVideoStops',0);Reflect.set(window,'__pitchVideoRates',[]);
  AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(connect,this,args);if(this instanceof GainNode&&args[0] instanceof GainNode&&Math.abs(args[0].gain.value-.7)<.001&&Math.abs(this.gain.value-.7)<.001){const analyser=this.context.createAnalyser();analyser.fftSize=8192;Reflect.apply(connect,this,[analyser]);Reflect.set(window,'__recordingMusicAnalyser',analyser);}return result} as typeof connect;
  MediaRecorder.prototype.start=function(...args:Parameters<MediaRecorder['start']>){if(this.stream.getVideoTracks().length)Reflect.set(window,'__pitchVideoStarts',Number(Reflect.get(window,'__pitchVideoStarts'))+1);if(this.stream.getVideoTracks().length)Reflect.set(window,'__pitchVideoTrack',this.stream.getAudioTracks()[0]);return start.apply(this,args)};
  MediaRecorder.prototype.stop=function(){if(this.stream.getVideoTracks().length)Reflect.set(window,'__pitchVideoStops',Number(Reflect.get(window,'__pitchVideoStops'))+1);return stop.call(this)};
  AudioBufferSourceNode.prototype.start=function(...args:Parameters<AudioBufferSourceNode['start']>){(Reflect.get(window,'__pitchVideoRates') as number[]).push(this.playbackRate.value);return sourceStart.apply(this,args)};
 });
 const api=await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();
 await expect(page.getByRole('button',{name:'Свернуть микшер',exact:true})).toBeVisible();const pitch=page.getByLabel('Тональность в полутонах'),speed=page.getByLabel('Скорость воспроизведения'),slider=page.getByRole('slider',{name:'Позиция песни'});
 await expect(pitch).toHaveText('0');await expect(speed).toHaveText('1.0×');await slider.press('Home');await expect(slider).toHaveValue('0');
 await page.getByRole('button',{name:'Настройки звука',exact:true}).click();const overlay=page.getByRole('checkbox',{name:'Текст на видео'});if(await overlay.isEnabled())await overlay.uncheck();
 // Select a unique backing gain for the analyser hook, independent of the survey preset.
 await page.getByRole('slider',{name:'Музыка в записи',exact:true}).fill('70');await page.getByRole('button',{name:'Закрыть настройки звука'}).click();
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 const frequency=()=>page.evaluate(()=>{const a=Reflect.get(window,'__recordingMusicAnalyser') as AnalyserNode;if(!a)return 0;const bins=new Float32Array(a.frequencyBinCount);a.getFloatFrequencyData(bins);let peak=0;for(let i=1;i<bins.length;i++)if(bins[i]>bins[peak])peak=i;return bins[peak]>-70?peak*a.context.sampleRate/a.fftSize:0;});
 await expect.poll(async()=>Math.abs(await frequency()-440),{timeout:3000}).toBeLessThan(15);
 await page.getByRole('button',{name:'Повысить тональность'}).click();await expect(pitch).toHaveText('+1',{timeout:10000});
 await page.getByRole('button',{name:'Повысить тональность'}).click();await expect(pitch).toHaveText('+2');
 await expect.poll(async()=>Math.abs(await frequency()-493.883),{timeout:4000}).toBeLessThan(15);
 await page.getByRole('button',{name:'Увеличить скорость'}).click();await expect(speed).toHaveText('1.1×');await expect(page.getByRole('button',{name:'Увеличить скорость'})).toBeEnabled();
 expect(await page.evaluate(()=>((Reflect.get(window,'__pitchVideoRates') as number[]).slice(-2)).map(n=>Math.round(n*10)))).toEqual([11,11]);
 await expect.poll(async()=>Math.abs(await frequency()-493.883),{timeout:3000}).toBeLessThan(15);
 await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});expect(await page.evaluate(()=>[Reflect.get(window,'__pitchVideoStarts'),Reflect.get(window,'__pitchVideoStops'),(Reflect.get(window,'__pitchVideoTrack') as MediaStreamTrack).readyState])).toEqual([1,0,'live']);
 await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();expect(api.media).toBe(2);
 expect(await page.evaluate(()=>[Reflect.get(window,'__pitchVideoStarts'),Reflect.get(window,'__pitchVideoStops')])).toEqual([1,1]);
});

test('karaoke microphone requests music-friendly audio and recording has independent gain paths',async({page})=>{
 await page.addInitScript(()=>{
 const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices),connect=AudioNode.prototype.connect;
 Reflect.set(window,'__micConstraints',[]);Reflect.set(window,'__recordingGraph',[]);
 Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async(c:MediaStreamConstraints)=>{const calls=Reflect.get(window,'__micConstraints') as unknown[];calls.push(c.audio);if(calls.length===1)throw new DOMException('camera constraints','OverconstrainedError');return get(c)}});
 AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(connect,this,args);const dest=args[0];if(dest instanceof AudioNode)(Reflect.get(window,'__recordingGraph') as [AudioNode,AudioNode][]).push([this,dest]);return result} as typeof connect;
 });
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();
 const constraints={echoCancellation:false,noiseSuppression:false,autoGainControl:false};expect(await page.evaluate(()=>Reflect.get(window,'__micConstraints'))).toEqual([constraints,constraints]);
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 const graph=await page.evaluate(()=>{const edges=Reflect.get(window,'__recordingGraph') as [AudioNode,AudioNode][];const master=edges.find(([from,to])=>from instanceof DynamicsCompressorNode&&from.threshold.value===-2&&to instanceof MediaStreamAudioDestinationNode)?.[0];const finalInputs=edges.filter(([,to])=>to===master);const headroom=finalInputs[0]?.[0];const inputs=edges.filter(([,to])=>to===headroom);const sources=inputs.map(([from])=>from);const upstream=sources.map(source=>edges.filter(([,to])=>to===source).map(([from])=>from));return {finalInputs:finalInputs.length,headroom:headroom instanceof GainNode?headroom.gain.value:null,separateStems:sources.every(s=>edges.some(([from,to])=>from===s&&to instanceof MediaStreamAudioDestinationNode)),inputs:sources.length,gains:sources.map(s=>s instanceof GainNode?s.gain.value:0).sort((a,b)=>a-b),independent:upstream.length===2&&upstream.every(a=>a.length===1&&a[0] instanceof DynamicsCompressorNode)&&upstream[0][0]!==upstream[1][0]};});
 expect(graph.finalInputs).toBe(1);expect(graph.headroom).toBeCloseTo(.7,3);expect(graph.separateStems).toBe(true);expect(graph.inputs).toBe(2);expect(graph.gains[0]).toBeCloseTo(1,3);expect(graph.gains[1]).toBeCloseTo(1,3);expect(graph.independent).toBe(true);
 await page.waitForTimeout(1100);await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
});


test('system AEC applies fixed headroom only to the summed recording bus',async({page})=>{
 await page.addInitScript(()=>{
 localStorage.setItem('anyminus:recording-bleed-mode-v1','system');
 const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices),connect=AudioNode.prototype.connect;
 Reflect.set(window,'__micConstraints',[]);Reflect.set(window,'__recordingGraph',[]);
 Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async(c:MediaStreamConstraints)=>{const calls=Reflect.get(window,'__micConstraints') as unknown[];calls.push(c.audio);if(calls.length===1)throw new DOMException('camera constraints','OverconstrainedError');return get(c)}});
 AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(connect,this,args);const dest=args[0];if(dest instanceof AudioNode)(Reflect.get(window,'__recordingGraph') as [AudioNode,AudioNode][]).push([this,dest]);return result} as typeof connect;
 });
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();
 const constraints={echoCancellation:true,noiseSuppression:false,autoGainControl:false};expect(await page.evaluate(()=>Reflect.get(window,'__micConstraints'))).toEqual([constraints,constraints]);
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 const graph=await page.evaluate(()=>{const edges=Reflect.get(window,'__recordingGraph') as [AudioNode,AudioNode][];const master=edges.find(([from,to])=>from instanceof DynamicsCompressorNode&&from.threshold.value===-2&&to instanceof MediaStreamAudioDestinationNode)?.[0];const finalInputs=edges.filter(([,to])=>to===master);const headroom=finalInputs[0]?.[0];const inputs=edges.filter(([,to])=>to===headroom);const sources=inputs.map(([from])=>from);const upstream=sources.map(source=>edges.filter(([,to])=>to===source).map(([from])=>from));return {finalInputs:finalInputs.length,headroom:headroom instanceof GainNode?headroom.gain.value:null,separateStems:sources.every(s=>edges.some(([from,to])=>from===s&&to instanceof MediaStreamAudioDestinationNode)),inputs:sources.length,gains:sources.map(s=>s instanceof GainNode?s.gain.value:0).sort((a,b)=>a-b),independent:upstream.length===2&&upstream.every(a=>a.length===1&&a[0] instanceof DynamicsCompressorNode)&&upstream[0][0]!==upstream[1][0]};});
 expect(graph.finalInputs).toBe(1);expect(graph.headroom).toBe(.5);expect(graph.separateStems).toBe(true);expect(graph.inputs).toBe(2);expect(graph.gains[0]).toBeCloseTo(1,3);expect(graph.gains[1]).toBeCloseTo(1,3);expect(graph.independent).toBe(true);
 await page.waitForTimeout(1100);await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
});

test('second iPhone take after sharing rebuilds audio output and finishes',async({page})=>{
 test.setTimeout(60000);
 await page.addInitScript(()=>{
 Object.defineProperty(navigator,'platform',{configurable:true,value:'iPhone'});
 localStorage.setItem('anyminus:prototype:smart-latency-v1','true');localStorage.setItem('anyminus:prototype:hifi-output-v1','standard');
 Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{}});
 const Worklet=AudioWorkletNode;window.AudioWorkletNode=class extends Worklet{constructor(context:BaseAudioContext,name:string,options?:AudioWorkletNodeOptions){super(context,name,options);if(name==='anyminus-smart-latency-capture')this.port.addEventListener('message',e=>{if(e.data instanceof Float32Array)e.data.fill(0)})}};
 Reflect.set(window,'__probeLeadTimes',[]);
 const start=AudioBufferSourceNode.prototype.start,close=AudioContext.prototype.close;Reflect.set(window,'__takeContexts',[]);Reflect.set(window,'__closingContexts',0);Reflect.set(window,'__startsDuringClose',0);Reflect.set(window,'__probes',0);Reflect.set(window,'__probeContexts',[]);Reflect.set(window,'__probeTimes',[]);
 AudioContext.prototype.close=function(){Reflect.set(window,'__closingContexts',Number(Reflect.get(window,'__closingContexts'))+1);return new Promise<void>((resolve,reject)=>setTimeout(()=>{close.call(this).then(resolve,reject).finally(()=>Reflect.set(window,'__closingContexts',Number(Reflect.get(window,'__closingContexts'))-1));},250));};
 AudioBufferSourceNode.prototype.start=function(...args:Parameters<AudioBufferSourceNode['start']>){(Reflect.get(window,'__takeContexts') as BaseAudioContext[]).push(this.context);if(Number(Reflect.get(window,'__closingContexts'))>0)Reflect.set(window,'__startsDuringClose',Number(Reflect.get(window,'__startsDuringClose'))+1);if(this.buffer&&this.buffer.duration<.5){Reflect.set(window,'__probes',Number(Reflect.get(window,'__probes'))+1);(Reflect.get(window,'__probeContexts') as BaseAudioContext[]).push(this.context);(Reflect.get(window,'__probeTimes') as number[]).push(args[0]??0);(Reflect.get(window,'__probeLeadTimes') as number[]).push((args[0]??0)-this.context.currentTime);}return start.apply(this,args)};
 });
 const api=await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 for(let i=0;i<2;i++){
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Настройки звука',exact:true}).click();const overlay=page.getByRole('checkbox',{name:'Текст на видео'});if(await overlay.isEnabled())await overlay.uncheck();await page.getByRole('button',{name:'Закрыть настройки звука'}).click();
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:15000});
 await page.waitForTimeout(1100);await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
 await page.getByRole('button',{name:'Поделиться',exact:true}).click();await expect(page.getByRole('button',{name:'Закрыть',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Закрыть',exact:true}).click();
 }
 expect(await page.evaluate(()=>Reflect.get(window,'__startsDuringClose'))).toBe(0);expect(await page.evaluate(()=>Reflect.get(window,'__probes'))).toBe(8);
 expect(await page.evaluate(()=>{const probes=Reflect.get(window,'__probeContexts') as BaseAudioContext[],contexts=Reflect.get(window,'__takeContexts') as BaseAudioContext[];return probes.length===8&&probes.slice(0,4).every(c=>c===probes[0])&&probes.slice(4).every(c=>c===probes[4])&&probes[0]!==probes[4]&&contexts.filter(c=>c===probes[4]).length>=6;})).toBe(true);const times=await page.evaluate(()=>Reflect.get(window,'__probeTimes') as number[]);for(const i of [1,5])expect(times[i]-times[i-1]).toBeCloseTo(.9,3);for(const i of [3,7])expect(times[i]-times[i-1]).toBeCloseTo(2.25,3);const leads=await page.evaluate(()=>Reflect.get(window,'__probeLeadTimes') as number[]);for(const i of [0,4])expect(leads[i]).toBeGreaterThan(2);expect(api.media).toBe(2);
});
test('missing recorder stop event does not strand player and camera',async({page})=>{
 await page.addInitScript(()=>{const stop=MediaRecorder.prototype.stop;MediaRecorder.prototype.stop=function(){this.onstop=null;return stop.call(this)};});
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});await page.waitForTimeout(1100);
 await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByText('Сохраняем видео…',{exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible({timeout:8000});await expect(page.getByText(/Сохранена доступная часть записи/)).toBeVisible();await expect(page.getByLabel('Предпросмотр камеры')).toHaveCount(0);await expect(page.getByRole('button',{name:'Воспроизвести',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Закрыть',exact:true}).click();await page.getByRole('button',{name:'Воспроизвести',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
});

test('Android recording adapts to camera frame rate and conservative device budget',async({page})=>{
 await page.addInitScript(()=>{
 Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Linux; Android 14) Chrome/134.0.0.0 Mobile Safari/537.36'});
 Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:4});Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:2});
 const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices),capture=HTMLCanvasElement.prototype.captureStream;
 Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async(c:MediaStreamConstraints)=>{Reflect.set(window,'__adaptiveRequest',c.video);const stream=await get(c);const track=stream.getVideoTracks()[0];Object.defineProperty(track,'getSettings',{value:()=>({frameRate:15,width:640,height:480})});Object.defineProperty(track,'getCapabilities',{value:()=>({frameRate:{min:1,max:20}})});return stream}});
 HTMLCanvasElement.prototype.captureStream=function(rate?:number){if(this.classList.contains('video-overlay'))Reflect.set(window,'__adaptiveRate',rate);return capture.call(this,rate)};
 });
 await mockApi(page);
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'Adaptive line',startMs:0,endMs:7900,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Adaptive line',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();
 expect(await page.evaluate(()=>Reflect.get(window,'__adaptiveRequest'))).toMatchObject({width:{ideal:960},height:{ideal:540},frameRate:{ideal:24,max:24}});
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 expect(await page.evaluate(()=>Reflect.get(window,'__adaptiveRate'))).toBe(15);
 await page.waitForTimeout(1100);await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
});

test.describe('desktop recording with horizontal and vertical sources',()=>{
 test.use({isMobile:false,hasTouch:false,userAgent:'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/134.0.0.0 Safari/537.36'});
 test('preview and export remain portrait 9:16 for portrait and landscape cameras',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 const video=page.getByLabel('Предпросмотр камеры');await expect(video).toBeVisible();
 await expect.poll(()=>video.evaluate(el=>(el as HTMLVideoElement).videoWidth)).toBeGreaterThan(0);
 const setDimensions=(width:number,height:number)=>video.evaluate((el,dimensions)=>{Object.defineProperty(el,'videoWidth',{configurable:true,value:dimensions.width});Object.defineProperty(el,'videoHeight',{configurable:true,value:dimensions.height});el.dispatchEvent(new Event('resize'));},{width,height});
 const frame=page.locator('.video-karaoke-preview');
 const ratio=()=>page.locator('canvas.video-overlay').evaluate(el=>(el as HTMLCanvasElement).width/(el as HTMLCanvasElement).height);
 await setDimensions(720,1280);await expect.poll(async()=>Math.abs(await ratio()-9/16)).toBeLessThan(.02);
 await expect(video).toHaveCSS('object-fit','cover');
 const portrait=await frame.boundingBox();expect(portrait!.height).toBeCloseTo(390*16/9,0);expect(portrait!.width).toBeCloseTo(390,0);
 await setDimensions(1280,720);await expect.poll(async()=>Math.abs(await ratio()-9/16)).toBeLessThan(.001);
 await page.setViewportSize({width:1280,height:800});
 await expect.poll(async()=>{const b=(await frame.boundingBox())!;return Math.abs(b.width/b.height-9/16)}).toBeLessThan(.001);
 const landscape=(await frame.boundingBox())!;expect(landscape.x+landscape.width/2).toBeCloseTo(640,0);expect(landscape.height).toBeCloseTo(800,0);
 await expect.poll(()=>page.locator('canvas.fullscreen-video-display').evaluate(el=>{const c=el as HTMLCanvasElement;return c.width/c.height})).toBeCloseTo(9/16,4);
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});await page.waitForTimeout(1200);await page.getByRole('button',{name:'Остановить',exact:true}).click();
 await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
 const result=page.getByLabel('Записанное видео');await expect.poll(()=>result.evaluate(el=>{const v=el as HTMLVideoElement;return v.videoHeight?v.videoWidth/v.videoHeight:0})).toBeCloseTo(9/16,4);
 await expect(frame).toHaveCount(0);
 });
});

test('microphone processing is verified and preview contains only the camera track',async({page})=>{
 await page.addInitScript(()=>{
 const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices),connect=AudioNode.prototype.connect;
 Reflect.set(window,'__rawMicApplied',[]);Reflect.set(window,'__speakerNodes',[]);
 Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async(c:MediaStreamConstraints)=>{const stream=await get(c);const track=stream.getAudioTracks()[0];let enabled=true;
 const settings=track.getSettings.bind(track);Object.defineProperty(track,'getSettings',{value:()=>({...settings(),echoCancellation:enabled,noiseSuppression:false,autoGainControl:false})});
 Object.defineProperty(track,'applyConstraints',{value:async(c:MediaTrackConstraints)=>{(Reflect.get(window,'__rawMicApplied') as unknown[]).push(c);enabled=false;}});
 return stream;}});
 AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(connect,this,args);if(this instanceof GainNode&&args[0]===this.context.destination)(Reflect.get(window,'__speakerNodes') as GainNode[]).push(this);return result} as typeof connect;
 });
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 const speaker=()=>page.evaluate(()=>{const nodes=Reflect.get(window,'__speakerNodes') as GainNode[];return nodes.map(n=>n.gain.value)});
 expect(await speaker()).toEqual([1]);
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__rawMicApplied'))).toEqual([{echoCancellation:{exact:false}}]);
 await expect.poll(()=>page.getByLabel('Предпросмотр камеры').evaluate(el=>((el as HTMLVideoElement).srcObject as MediaStream|null)?.getAudioTracks().length??-1)).toBe(0);
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});expect(await speaker()).toEqual([1,0]);
 await page.waitForTimeout(1100);await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
});

test('video sync settings use browser estimates, persist manual mode and delay only recording music',async({page})=>{
 await page.addInitScript(()=>{
 Object.defineProperty(AudioContext.prototype,'outputLatency',{configurable:true,get:()=>.15});Object.defineProperty(AudioContext.prototype,'baseLatency',{configurable:true,get:()=>.02});
 const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices),connect=AudioNode.prototype.connect;
 Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async(c:MediaStreamConstraints)=>{const stream=await get(c);const track=stream.getAudioTracks()[0],settings=track.getSettings.bind(track);Object.defineProperty(track,'label',{value:'Test microphone'});Object.defineProperty(track,'getSettings',{value:()=>({...settings(),latency:.01})});return stream;}});
 Reflect.set(window,'__syncEdges',[]);
 AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(connect,this,args);if(args[0] instanceof AudioNode)(Reflect.get(window,'__syncEdges') as [AudioNode,AudioNode][]).push([this,args[0]]);return result} as typeof connect;
 });
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Настройки звука',exact:true}).click();const panel=page.getByRole('region',{name:'Настройки звука видеозаписи'});await expect(panel).toBeVisible();
 await expect(panel.locator('output')).toHaveText('180 мс');await panel.locator('.video-sync-diagnostics summary').click({position:{x:4,y:10}});await expect(panel.getByText('Test microphone',{exact:true})).toBeVisible();await panel.locator('.video-sync-diagnostics summary').click({position:{x:4,y:10}});
 await panel.getByRole('button',{name:'Выкл.',exact:true}).click();await expect(panel.locator('output')).toHaveText('0 мс');
 await panel.getByRole('button',{name:'Вручную',exact:true}).click();await panel.getByRole('button',{name:'200',exact:true}).click();await expect(panel.locator('output')).toHaveText('200 мс');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus.video.sync.v1')!))).toEqual({mode:'manual',manualMs:200});
 await panel.getByRole('button',{name:'Закрыть настройки звука'}).click();await expect(panel).toHaveCount(0);
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});await page.getByRole('button',{name:'Настройки звука',exact:true}).click();await expect(page.getByText('Компенсация: 200 мс')).toBeVisible();await page.getByRole('button',{name:'Закрыть настройки звука'}).click();
 const graph=await page.evaluate(()=>{const edges=Reflect.get(window,'__syncEdges') as [AudioNode,AudioNode][];const link=edges.find(([,to])=>to instanceof DelayNode);if(!link)return null;const [bus,delay]=link;return {delay:(delay as DelayNode).delayTime.value,unity:(bus as GainNode).gain.value,speaker:edges.some(([from,to])=>from===bus&&to===bus.context.destination),toLimiter:edges.some(([from,to])=>from===delay&&to instanceof DynamicsCompressorNode),directSpeaker:edges.some(([from,to])=>from===delay&&to===delay.context.destination)};});
 expect(graph).not.toBeNull();expect(graph!.delay).toBeCloseTo(.2,3);expect(graph).toMatchObject({unity:1,speaker:true,toLimiter:true,directSpeaker:false});
 await page.waitForTimeout(1100);await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
 await page.getByRole('button',{name:'Закрыть',exact:true}).click();await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();await expect(panel.locator('output')).toHaveText('200 мс');await expect(panel.getByRole('button',{name:'Вручную',exact:true})).toHaveAttribute('aria-pressed','true');
});

test('compensated canvas clock delays seek boundaries without interpolating across them',()=>{
 const history:ClockSample[]=[];
 const tick=(time:number,position:number,revision:number,delay=200)=>delayedClock(history,{time,position,revision},delay);
 expect(tick(0,1,0).position).toBe(1);
 tick(100,1.1,0);tick(200,1.2,0);
 expect(tick(250,5,1)).toMatchObject({position:1.05,revision:0});
 const before=tick(400,5.15,1);expect(before.position).toBeCloseTo(1.2,6);expect(before.revision).toBe(0);
 const boundary=tick(450,5.2,1);expect(boundary.position).toBe(5);expect(boundary.revision).toBe(1);
 const after=tick(500,5.25,1);expect(after.position).toBeCloseTo(5.05,6);expect(after.revision).toBe(1);
 expect(tick(510,7,2,0)).toEqual({time:510,position:7,revision:2});expect(history).toHaveLength(0);
});
test('automatic recording compensation uses reported latency and does not guess from microphone label',()=>{
 const info:AudioDiagnostics={micLabel:'AirPods',inputMs:10,baseMs:20,outputMs:null,sampleRate:48000,micRate:48000,channels:1,sinkId:null};
 expect(resolveDelay({mode:'auto',manualMs:150},info)).toBe(0);
 expect(resolveDelay({mode:'auto',manualMs:150},{...info,outputMs:150})).toBe(180);
 expect(resolveDelay({mode:'auto',manualMs:150},{...info,baseMs:5,inputMs:0,outputMs:10})).toBe(0);
 expect(resolveDelay({mode:'auto',manualMs:150},{...info,outputMs:900})).toBe(500);
 expect(resolveDelay({mode:'manual',manualMs:200},info)).toBe(200);
 expect(resolveDelay({mode:'off',manualMs:200},{...info,outputMs:150})).toBe(0);
});

test('recording levels default to voice 100, can be changed during capture, and preview opens large modal',async({page})=>{
 await page.addInitScript(()=>{const connect=AudioNode.prototype.connect;Reflect.set(window,'__recordGains',[]);AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){const value=Reflect.apply(connect,this,args);if(this instanceof GainNode&&args[0] instanceof GainNode&&Math.abs(args[0].gain.value-.7)<.001)(Reflect.get(window,'__recordGains') as GainNode[]).push(this);return value} as typeof connect;});
 await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();
 const music=page.getByRole('slider',{name:'Музыка в записи'}),voice=page.getByRole('slider',{name:'Голос в записи'});await expect(music).toHaveValue('100');await expect(voice).toHaveValue('100');await music.fill('20');await voice.fill('80');
 await page.getByRole('button',{name:'Закрыть настройки звука'}).click();await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 const gains=()=>page.evaluate(()=>((Reflect.get(window,'__recordGains') as GainNode[]).map(n=>Math.round(n.gain.value*100))));
 await expect.poll(gains).toEqual([20,80]);await page.getByRole('button',{name:'Настройки звука',exact:true}).click();await voice.fill('60');await expect.poll(gains).toEqual([20,60]);await page.getByRole('button',{name:'Закрыть настройки звука'}).click();
 await page.waitForTimeout(1100);await page.getByRole('button',{name:'Остановить',exact:true}).click();const save=page.getByRole('link',{name:'Сохранить видео'});await expect(save).toBeVisible();
 await expect(page.getByRole('link',{name:'Скачать музыку'})).toHaveCount(0);await expect(page.getByRole('link',{name:'Скачать вокал'})).toHaveCount(0);
 const video=page.getByLabel('Записанное видео');await expect(video).toBeVisible();expect((await video.boundingBox())!.width).toBeGreaterThan(180);await expect(video).toHaveAttribute('playsinline','');await expect(video).toHaveAttribute('controls','');
 await expect(save).toBeVisible();

 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus.video.levels.v1')!))).toEqual({music:20,voice:60});
});

test('grouped recording settings prioritize full-width levels and hide advanced controls',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:390,height:700});await page.goto('/');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();
 const panel=page.getByRole('region',{name:'Настройки звука видеозаписи'}),music=panel.getByRole('slider',{name:'Музыка в записи'}),voice=panel.getByRole('slider',{name:'Голос в записи'}),advanced=panel.locator('.audio-advanced');
 await expect(panel.locator(':scope > details.ds-settings-disclosure')).toHaveCount(5);await expect(panel.locator(':scope > details.ds-settings-disclosure[open]')).toHaveCount(5);await expect(music).toBeVisible();await music.scrollIntoViewIfNeeded();await expect(music).toBeInViewport({ratio:1});await voice.scrollIntoViewIfNeeded();await expect(voice).toBeInViewport({ratio:1});await expect(advanced).toHaveAttribute('open','');
 const box=(await panel.boundingBox())!,ml=(await music.boundingBox())!,vl=(await voice.boundingBox())!;
 expect(ml.width).toBeGreaterThan(box.width*.78);expect(vl.width).toBeGreaterThan(box.width*.78);expect(vl.y).toBeGreaterThan(ml.y+ml.height);expect(Math.abs(ml.x-vl.x)).toBeLessThan(2);
 await expect(music).toHaveValue('100');await expect(music).toHaveCSS('--am-slider-fraction','1');await expect(voice).toHaveValue('100');await expect(voice).toHaveCSS('--am-slider-fraction','1');await music.fill('32');await expect(music).toHaveValue('32');await expect(music).toHaveCSS('--am-slider-fraction','0.32');
 await expect(advanced).toHaveAttribute('open','');await expect(panel.locator('.video-sync-diagnostics')).not.toHaveAttribute('open','');
 await panel.getByRole('button',{name:'Вручную',exact:true}).click();const slider=panel.getByRole('slider',{name:'Компенсация задержки в миллисекундах'});await slider.scrollIntoViewIfNeeded();await expect(slider).toBeInViewport({ratio:1});
});

test('missing canvas support prevents unbranded export without requesting camera',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(HTMLCanvasElement.prototype,'captureStream',{configurable:true,value:undefined});Reflect.set(window,'__cameraCalls',0);Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{Reflect.set(window,'__cameraCalls',1);throw Error('Unexpected camera request')}})});
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:/Записать видео/})).toBeDisabled();await expect(page.getByText('Браузер не поддерживает запись видео с оформлением.')).toBeVisible();expect(await page.evaluate(()=>Reflect.get(window,'__cameraCalls'))).toBe(0);
});
for(const kind of ['pending','missing','disabled'] as const)test('video branding is always captured: '+kind,async({page})=>{
 await observeVideoCanvasShades(page);
 await page.addInitScript(()=>{const fill=CanvasRenderingContext2D.prototype.fillText,capture=HTMLCanvasElement.prototype.captureStream,start=MediaRecorder.prototype.start;Reflect.set(window,'__brandRows',[]);CanvasRenderingContext2D.prototype.fillText=function(...args:Parameters<CanvasRenderingContext2D['fillText']>){if(this.canvas.classList.contains('video-overlay')&&document.querySelector('.video-karaoke-rec')){const rows=Reflect.get(window,'__brandRows') as string[];rows.push(args[0]);if(rows.length>300)rows.shift();}return fill.apply(this,args)};HTMLCanvasElement.prototype.captureStream=function(rate?:number){const stream=capture.call(this,rate);if(this.classList.contains('video-overlay'))Reflect.set(window,'__brandTrack',stream.getVideoTracks()[0]);return stream};MediaRecorder.prototype.start=function(...args:Parameters<MediaRecorder['start']>){if(this.stream.getVideoTracks().length)Reflect.set(window,'__brandRecorded',this.stream.getVideoTracks()[0]===Reflect.get(window,'__brandTrack'));return start.apply(this,args)}});
 await mockApi(page);
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:kind==='pending'?{state:'available',format:'TEXT',timing:'none',text:'Plain lyric only',lines:[]}:kind==='missing'?{state:'missing',format:'NONE'}:{state:'available',format:'LRC',timing:'line',lines:[{text:'Timed lyric only',startMs:0,endMs:7900,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();if(kind==='disabled')await expect(page.getByRole('button',{name:'Timed lyric only',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();const check=page.getByRole('checkbox',{name:'Текст на видео'});if(kind==='disabled')await check.uncheck();else await expect(check).toBeDisabled();await page.getByRole('button',{name:'Закрыть настройки звука'}).click();
 await expect(page.locator('canvas.video-overlay')).toHaveClass(/visible/);await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 expect(await page.evaluate(()=>Reflect.get(window,'__brandRecorded'))).toBe(true);
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__brandRows') as string[])).toEqual(expect.arrayContaining(['Test song one','Test artist','AnyMinus']));
 expect(await page.evaluate(()=>Reflect.get(window,'__brandRows') as string[])).not.toContain('Timed lyric only');expect(await page.evaluate(()=>Reflect.get(window,'__brandRows') as string[])).not.toContain('Plain lyric only');
 await page.waitForTimeout(1100);await expectNoVideoCanvasShades(page);await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
});

test('CarPlay auto uses the stored estimate only when output latency is missing or tiny',()=>{
 const info:AudioDiagnostics={micLabel:'Test mic',inputMs:0,baseMs:3,outputMs:0,sampleRate:48000,micRate:48000,channels:1,sinkId:null,outputMode:'carplay-native-close'};
 const settings={mode:'auto' as const,manualMs:300};
 expect(usesCarPlayEstimate(info)).toBe(true);expect(resolveDelay(settings,info)).toBe(300);expect(resolveDelay(settings,{...info,outputMs:null})).toBe(300);expect(resolveDelay(settings,{...info,outputMs:15})).toBe(300);
 expect(resolveDelay(settings,{...info,outputMs:200})).toBe(200);
 expect(resolveDelay({...settings,manualMs:420},info)).toBe(420);
 expect(resolveDelay({...settings,mode:'off'},info)).toBe(0);
 expect(resolveDelay({...settings,mode:'manual',manualMs:150},info)).toBe(150);
 expect(resolveDelay(settings,{...info,outputMode:'standard'})).toBe(0);
});
test('recording delay uses only measured or existing fallback delay in every mode',()=>{
 const info:AudioDiagnostics={micLabel:'Test mic',inputMs:0,baseMs:3,outputMs:0,sampleRate:48000,micRate:48000,channels:1,sinkId:null,outputMode:'carplay-native-close'};
 const settings={mode:'auto' as const,manualMs:400};
 expect(resolveRecordingDelay(settings,info,null)).toMatchObject({source:'carplay-estimate',baseDelayMs:400,correctionMs:0,delayMs:400,voiceRelativeOffsetMs:0});
 expect(resolveRecordingDelay(settings,info,{ms:500,confidence:.9})).toMatchObject({source:'acoustic',baseDelayMs:500,processingAllowanceMs:0,correctionMs:0,delayMs:500});
 expect(resolveRecordingDelay(settings,info,{ms:2000,confidence:.9})).toMatchObject({baseDelayMs:2000,correctionMs:0,delayMs:2000});
 expect(resolveRecordingDelay({...settings,mode:'manual'},info,null)).toMatchObject({source:'manual',baseDelayMs:400,correctionMs:0,delayMs:400});
 expect(resolveRecordingDelay({...settings,mode:'off'},info,null)).toMatchObject({source:'off',baseDelayMs:0,correctionMs:0,delayMs:0});
 expect(resolveRecordingDelay(settings,{...info,outputMode:'standard'},null)).toMatchObject({correctionMs:0,delayMs:0});
 expect(resolveRecordingDelay(settings,{...info,outputMode:'standard'},{ms:500,confidence:.9})).toMatchObject({correctionMs:0,delayMs:500});
});
test('CarPlay zero reported latency applies separate auto estimate to recording only',async({page})=>{
 await page.addInitScript(()=>{
 localStorage.setItem('anyminus:audio-output-mode','carplay');
 localStorage.setItem('anyminus.video.sync.v1',JSON.stringify({mode:'manual',manualMs:100}));
 Object.defineProperty(AudioContext.prototype,'outputLatency',{configurable:true,get:()=>0});Object.defineProperty(AudioContext.prototype,'baseLatency',{configurable:true,get:()=>.003});
 const Worklet=AudioWorkletNode;window.AudioWorkletNode=class extends Worklet{constructor(context:BaseAudioContext,name:string,options?:AudioWorkletNodeOptions){super(context,name,options);if(name==='anyminus-smart-latency-capture')this.port.addEventListener('message',e=>{if(e.data instanceof Float32Array)e.data.fill(0)})}};
 const start=AudioBufferSourceNode.prototype.start;Reflect.set(window,'__carplayProbeTimes',[]);
 AudioBufferSourceNode.prototype.start=function(...args:Parameters<AudioBufferSourceNode['start']>){if(this.buffer&&this.buffer.duration<.5)(Reflect.get(window,'__carplayProbeTimes') as number[]).push(args[0]??0);return start.apply(this,args)};
 const connect=AudioNode.prototype.connect;Reflect.set(window,'__carplayDelayEdges',[]);
 AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(connect,this,args);if(args[0] instanceof AudioNode)(Reflect.get(window,'__carplayDelayEdges') as [AudioNode,AudioNode][]).push([this,args[0]]);return result} as typeof connect;
 });
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();const panel=page.getByRole('region',{name:'Настройки звука видеозаписи'});
 await expect(panel.locator('output')).toHaveText('300 мс');await expect(panel.getByText(/CarPlay: примерная задержка/)).toBeVisible();
 await panel.getByRole('button',{name:'Вручную',exact:true}).click();await panel.getByRole('button',{name:'400',exact:true}).click();await panel.getByRole('button',{name:'Авто',exact:true}).click();await expect(panel.locator('output')).toHaveText('400 мс');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus.video.sync.v1')!))).toEqual({mode:'manual',manualMs:100});
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus.video.sync.carplay.v1')!))).toEqual({mode:'auto',manualMs:400});
 await panel.getByRole('button',{name:'Закрыть настройки звука'}).click();await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});await page.getByRole('button',{name:'Настройки звука',exact:true}).click();await expect(page.getByText('Компенсация: 400 мс')).toBeVisible();await page.getByRole('button',{name:'Закрыть настройки звука'}).click();
 const graph=await page.evaluate(()=>{const edges=Reflect.get(window,'__carplayDelayEdges') as [AudioNode,AudioNode][];const link=edges.find(([,to])=>to instanceof DelayNode);if(!link)return null;const [bus,delay]=link;return {delay:(delay as DelayNode).delayTime.value,live:edges.some(([from,to])=>from===bus&&to===bus.context.destination),direct:edges.some(([from,to])=>from===delay&&to===delay.context.destination)}});
 expect(graph).not.toBeNull();expect(graph!.delay).toBeCloseTo(.4,3);expect(graph).toMatchObject({live:true,direct:false});const times=await page.evaluate(()=>Reflect.get(window,'__carplayProbeTimes') as number[]);expect(times).toHaveLength(4);expect(times[1]-times[0]).toBeCloseTo(2.25,3);expect(times[3]-times[2]).toBeCloseTo(2.25,3);
 await page.waitForTimeout(1000);await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
});

test('optional listening boost stays outside recording mix and restores normal output',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator,'platform',{configurable:true,value:'Linux armv8l'});Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Linux; Android 14) Chrome/134.0.0.0 Mobile Safari/537.36'});Object.defineProperty(navigator,'maxTouchPoints',{configurable:true,value:5})});
 await page.addInitScript(()=>{
 const connect=AudioNode.prototype.connect,disconnect=AudioNode.prototype.disconnect;
 Reflect.set(window,'__boostEdges',[]);
 AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(connect,this,args);if(args[0] instanceof AudioNode)(Reflect.get(window,'__boostEdges') as [AudioNode,AudioNode][]).push([this,args[0]]);return result} as typeof connect;
 AudioNode.prototype.disconnect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(disconnect,this,args),edges=Reflect.get(window,'__boostEdges') as [AudioNode,AudioNode][];for(let j=edges.length-1;j>=0;j--)if(edges[j][0]===this&&(!args.length||edges[j][1]===args[0]))edges.splice(j,1);return result} as typeof disconnect;
 });
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();
 
 const check=page.getByRole('checkbox',{name:/Компенсировать приглушение музыки/});
 await expect(check).not.toBeChecked();await check.check();expect(await page.evaluate(()=>localStorage.getItem('anyminus.video.monitor-boost.v1'))).toBe('true');
 await page.getByRole('button',{name:'Закрыть настройки звука'}).click();await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 const graph=()=>page.evaluate(()=>{
 const edges=Reflect.get(window,'__boostEdges') as [AudioNode,AudioNode][];
 const boost=edges.find(([from,to])=>from instanceof GainNode&&Math.abs(from.gain.value-Math.pow(10,3/20))<.001&&to instanceof DynamicsCompressorNode&&to.threshold.value===-3&&edges.some(([node,target])=>node===to&&target===to.context.destination));
 const bus=boost&&edges.find(([,to])=>to===boost[0])?.[0];
 const master=edges.find(([from,to])=>from instanceof DynamicsCompressorNode&&from.threshold.value===-2&&to instanceof MediaStreamAudioDestinationNode)?.[0];const headroom=master?edges.find(([,to])=>to===master)?.[0]:undefined;const inputs=headroom?edges.filter(([,to])=>to===headroom).map(([from])=>(from as GainNode).gain.value).sort((a,b)=>a-b):[];
 return {boost:!!boost,protected:!!boost&&edges.some(([from,to])=>from===boost[1]&&to===from.context.destination),direct:bus?edges.some(([from,to])=>from===bus&&to===bus.context.destination):edges.some(([from,to])=>from instanceof GainNode&&from.gain.value===1&&to===from.context.destination),unity:bus instanceof GainNode?bus.gain.value:1,inputs};
 });
 const boosted=await graph();expect(boosted).toMatchObject({boost:true,protected:true,direct:false,unity:1});expect(boosted.inputs[0]).toBeCloseTo(1,3);expect(boosted.inputs[1]).toBeCloseTo(1,3);
 await page.getByRole('button',{name:'Настройки звука',exact:true}).click();await check.uncheck();expect(await graph()).toMatchObject({boost:false,direct:true,inputs:boosted.inputs});
 await check.check();expect(await graph()).toMatchObject({boost:true,direct:false,inputs:boosted.inputs});
 await page.getByRole('button',{name:'Закрыть настройки звука'}).click();await page.waitForTimeout(1000);await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();expect(await graph()).toMatchObject({boost:false,direct:true,inputs:[]});
 await page.getByRole('button',{name:'Закрыть',exact:true}).click();await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();await expect(check).toBeChecked();
});


test('recorded and display canvases reveal first lyric with 5 4 3 2 1 and retain its active size',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('anyminus.video.sync.v1',JSON.stringify({mode:'off',manualMs:150}));
  localStorage.setItem('anyminus:prototype:smart-latency-v1','false');
  const fill=CanvasRenderingContext2D.prototype.fillText,clear=CanvasRenderingContext2D.prototype.clearRect,start=MediaRecorder.prototype.start,capture=HTMLCanvasElement.prototype.captureStream;
  Reflect.set(window,'__introDisplayFrames',[]);CanvasRenderingContext2D.prototype.clearRect=function(...args:Parameters<CanvasRenderingContext2D['clearRect']>){if(this.canvas.classList.contains('fullscreen-video-display')){const frames=Reflect.get(window,'__introDisplayFrames') as {text:string;y:number;bottom:number;dock:number}[][];frames.push([]);if(frames.length>400)frames.shift();}return clear.apply(this,args);};
  Reflect.set(window,'__introCanvasTrack',null);Reflect.set(window,'__introRecording',false);Reflect.set(window,'__introFrames',[]);Reflect.set(window,'__introFontSamples',[]);Reflect.set(window,'__countdownCanvasMotion',{});
  HTMLCanvasElement.prototype.captureStream=function(rate?:number){const stream=capture.call(this,rate);if(this.classList.contains('video-overlay'))Reflect.set(window,'__introCanvasTrack',stream.getVideoTracks()[0]);return stream;};
  MediaRecorder.prototype.start=function(...args:Parameters<MediaRecorder['start']>){if(this.stream.getVideoTracks()[0]===Reflect.get(window,'__introCanvasTrack'))Reflect.set(window,'__introRecording',true);return start.apply(this,args);};
  CanvasRenderingContext2D.prototype.fillText=function(...args:Parameters<CanvasRenderingContext2D['fillText']>){if(/^[1-5]$/.test(args[0])&&this.globalAlpha>0&&Math.abs(this.getTransform().a-1)>.01){const motion=Reflect.get(window,'__countdownCanvasMotion') as Record<string,boolean>;if(this.canvas.classList.contains('fullscreen-video-display'))motion.display=true;if(this.canvas.classList.contains('video-overlay')&&Reflect.get(window,'__introRecording'))motion.recorded=true;}if(this.canvas.classList.contains('fullscreen-video-display')&&this.globalAlpha>0){const box=this.canvas.getBoundingClientRect(),dock=document.querySelector('.karaoke-dock')?.getBoundingClientRect(),size=Number(this.font.match(/([0-9.]+)px/)?.[1]??0),scale=box.height/this.canvas.height,frames=Reflect.get(window,'__introDisplayFrames') as {text:string;y:number;bottom:number;dock:number}[][];frames.at(-1)?.push({text:args[0],y:box.top+args[2]*scale,bottom:box.top+(args[2]+size)*scale,dock:dock?.top??box.bottom});}if(this.canvas.classList.contains('video-overlay')&&Reflect.get(window,'__introRecording')&&this.globalAlpha>0){const list=Reflect.get(window,'__introFrames') as string[];list.push(args[0]);(Reflect.get(window,'__introFontSamples') as {text:string;size:number;y:number}[]).push({text:args[0],size:Number(this.font.match(/([0-9.]+)px/)?.[1]??0),y:args[2]});}return fill.apply(this,args);};
 });
 await mockApi(page);
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'Alpha',startMs:6000,endMs:6500,startOrigin:'source'},{text:'Bravo',startMs:6500,endMs:7300,startOrigin:'source'},{text:'Charlie',startMs:7300,endMs:7900,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.goto('/#/track/101');await expect(page.getByRole('button',{name:'Alpha',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();const introSlider=page.getByRole('slider',{name:'Позиция песни'});await expect(introSlider).toBeEnabled();await introSlider.press('Home');await expect(introSlider).toHaveValue('0');
 const displayFrames=()=>page.evaluate(()=>Reflect.get(window,'__introDisplayFrames') as {text:string;y:number;bottom:number;dock:number}[][]);
 const hasThree=(frame:{text:string}[])=>['Alpha','Bravo','Charlie'].every(text=>frame.some(row=>row.text===text));
 await page.evaluate(()=>{(Reflect.get(window,'__introDisplayFrames') as unknown[]).length=0;});
 await expect.poll(async()=> (await displayFrames()).length).toBeGreaterThan(1);
 expect((await displayFrames()).some(frame=>frame.some(row=>row.text==='Alpha'||/^[1-5]$/.test(row.text)))).toBe(false);
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 const frames=()=>page.evaluate(()=>Reflect.get(window,'__introFrames') as string[]);
 const digits=['5','4','3','2','1'];
 for(const digit of digits){await expect.poll(async()=> (await frames()).includes(digit),{timeout:5000}).toBe(true);await expect.poll(async()=> (await displayFrames()).some(frame=>hasThree(frame)&&frame.some(row=>row.text===digit)&&frame.at(-1)!.dock-frame.at(-1)!.bottom<50&&frame.at(-1)!.dock>=frame.at(-1)!.bottom)).toBe(true);}
 const sequence=(await frames()).filter(v=>digits.includes(v));expect([...new Set(sequence)]).toEqual(digits);
 expect(await page.evaluate(()=>Reflect.get(window,'__countdownCanvasMotion'))).toMatchObject({display:true,recorded:true});
 const samples=await page.evaluate(()=>Reflect.get(window,'__introFontSamples') as {text:string;size:number;y:number}[]);
 for(const digit of digits){const i=samples.findIndex(row=>row.text===digit);expect(samples[i+1]?.text).toBe('Alpha');expect(samples[i+1]?.size).toBe(samples[i].size);}
 await expect.poll(async()=> (await displayFrames()).some(frame=>frame.some(row=>row.text==='Alpha')&&!frame.some(row=>digits.includes(row.text))),{timeout:4000}).toBe(true);
 const screenFrames=await displayFrames();const before=screenFrames.find(frame=>frame.some(row=>row.text==='1')&&frame.some(row=>row.text==='Alpha'))?.find(row=>row.text==='Alpha');const after=screenFrames.find(frame=>frame.some(row=>row.text==='Alpha')&&!frame.some(row=>digits.includes(row.text)))?.find(row=>row.text==='Alpha');expect(before).toBeDefined();expect(after).toBeDefined();expect(before!.bottom-before!.y).toBeCloseTo(after!.bottom-after!.y,4);expect(Math.abs(before!.y-after!.y)).toBeLessThan(1);
 const introYs=screenFrames.filter(frame=>frame.some(row=>digits.includes(row.text))).map(frame=>frame.find(row=>row.text==='Alpha')?.y).filter((y):y is number=>y!==undefined);expect(introYs.length).toBeGreaterThan(0);expect(Math.max(...introYs)-Math.min(...introYs)).toBeLessThan(1);
 const recordedGeometry=async()=>{const recorded=await page.evaluate(()=>Reflect.get(window,'__introFontSamples') as {text:string;size:number;y:number}[]);const lastDigit=recorded.map(row=>row.text).lastIndexOf('1');const introAlpha=recorded.find((row,i)=>row.text==='Alpha'&&digits.includes(recorded[i-1]?.text));const firstActive=lastDigit<0?undefined:recorded.find((row,i)=>i>lastDigit+1&&row.text==='Alpha');return introAlpha&&firstActive?Math.abs(introAlpha.y-firstActive.y):Infinity;};await expect.poll(recordedGeometry).toBeLessThan(1);
 await page.evaluate(()=>{(Reflect.get(window,'__introFrames') as string[]).length=0;});
 await expect.poll(async()=> (await frames()).includes('Alpha')).toBe(true);expect((await frames()).some(v=>digits.includes(v))).toBe(false);
 await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
});


test('voice boost echo and reverb are live recording-only effects and persist locally',async({page})=>{
 await page.addInitScript(()=>{const connect=AudioNode.prototype.connect;Reflect.set(window,'__voiceEdges',[]);AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(connect,this,args);if(args[0] instanceof AudioNode)(Reflect.get(window,'__voiceEdges') as [AudioNode,AudioNode][]).push([this,args[0]]);return result} as typeof connect;});
 await mockApi(page);await page.goto('/#/track/101');await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled();await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();
 const boost=page.getByRole('slider',{name:'Усиление голоса'}),echo=page.getByRole('slider',{name:'Эхо',exact:true}),reverb=page.getByRole('slider',{name:'Реверберация'});await expect(boost).toHaveValue('3');await expect(echo).toHaveValue('10');await expect(reverb).toHaveValue('10');await boost.fill('6');await echo.fill('30');await reverb.fill('20');
 await page.getByRole('button',{name:'Закрыть настройки звука'}).click();await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 const graph=()=>page.evaluate(()=>{const edges=Reflect.get(window,'__voiceEdges') as [AudioNode,AudioNode][];const mic=edges.find(([from])=>from instanceof MediaStreamAudioSourceNode)?.[0];const children=(node:AudioNode)=>edges.filter(([from])=>from===node).map(([,to])=>to);const reachable=new Set<AudioNode>(),pending:AudioNode[]=mic?[mic]:[];while(pending.length){const node=pending.pop()!;if(reachable.has(node))continue;reachable.add(node);pending.push(...children(node));}const preamp=[...reachable].find((node):node is GainNode=>node instanceof GainNode&&children(node).some(c=>c instanceof GainNode&&children(c).some(x=>x instanceof DelayNode))&&children(node).some(c=>c instanceof GainNode&&children(c).some(x=>x instanceof ConvolverNode)));if(!preamp)return null;const seen=new Set<AudioNode>(),queue:AudioNode[]=[preamp];while(queue.length){const node=queue.pop()!;if(seen.has(node))continue;seen.add(node);queue.push(...children(node));}const sends=children(preamp).filter((node):node is GainNode=>node instanceof GainNode);const echo=sends.find(node=>children(node).some(to=>to instanceof DelayNode));const reverb=sends.find(node=>children(node).some(to=>to instanceof ConvolverNode));return {boost:preamp.gain.value,echo:echo?.gain.value,reverb:reverb?.gain.value,recording:[...seen].some(n=>n instanceof MediaStreamAudioDestinationNode),speaker:seen.has(preamp.context.destination)};});
 await expect.poll(async()=>{const g=await graph();return g&&[Math.round(g.boost*100),Math.round((g.echo??0)*1000),Math.round((g.reverb??0)*1000),g.recording,g.speaker]}).toEqual([200,96,90,true,false]);
 await page.getByRole('button',{name:'Настройки звука',exact:true}).click();await boost.fill('9');await echo.fill('50');await reverb.fill('35');await expect.poll(async()=>{const g=await graph();return g?Math.max(Math.abs(g.boost-Math.pow(10,9/20)),Math.abs((g.echo??0)-.16),Math.abs((g.reverb??0)-.1575)):10;}).toBeLessThan(.001);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus.video.voice-effects.v1')!))).toEqual({boostDb:9,echo:50,reverb:35});const effectsActions=page.locator('.video-effects-actions');const preset=effectsActions.getByRole('button',{name:'Пресет караоке',exact:true}),reset=effectsActions.getByRole('button',{name:'Сбросить',exact:true});await preset.scrollIntoViewIfNeeded();const pb=(await preset.boundingBox())!,rb=(await reset.boundingBox())!;expect(Math.abs(pb.y-rb.y)).toBeLessThan(2);expect(rb.x).toBeGreaterThan(pb.x);await preset.click();await expect(page.getByRole('slider',{name:'Эхо',exact:true})).toHaveValue('10');await expect(page.getByRole('slider',{name:'Реверберация',exact:true})).toHaveValue('10');await reset.click();await expect.poll(async()=>{const g=await graph();return g&&[Math.round(g.boost*100),Math.round((g.echo??0)*1000),Math.round((g.reverb??0)*1000)]}).toEqual([100,0,0]);
 await page.getByRole('button',{name:'Закрыть настройки звука'}).click();await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
});

for(const smart of [true,false])test('dry left-only microphone is centered in both recording channels, Smart Vocal '+smart,async({page})=>{
 await page.addInitScript(enabled=>{
  localStorage.setItem('anyminus:prototype:smart-vocal-v1',JSON.stringify({enabled,offsetDb:2}));
  // Measure the direct centered vocal, not the intentionally stereo room impulse.
  localStorage.setItem('anyminus.video.voice-effects.v1',JSON.stringify({boostDb:3,echo:0,reverb:0}));
  localStorage.setItem('anyminus:prototype:smart-latency-v1','false');
  const real=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  const create=AudioContext.prototype.createMediaStreamDestination;
  AudioContext.prototype.createMediaStreamDestination=function(){const destination=create.call(this);Reflect.set(window,'__latestStereoDestination',destination);return destination};
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async(c:MediaStreamConstraints)=>{
   const video=await real({video:c.video,audio:false});
   const ctx=new AudioContext();await ctx.resume();
   const oscillator=ctx.createOscillator(),gain=ctx.createGain(),merge=ctx.createChannelMerger(2),destination=create.call(ctx);
   oscillator.frequency.value=440;gain.gain.value=.12;oscillator.connect(gain);gain.connect(merge,0,0);merge.connect(destination);oscillator.start();
   Reflect.set(window,'__syntheticStereoMic',ctx);
   return new MediaStream([...video.getVideoTracks(),...destination.stream.getAudioTracks()]);
  }});
 },smart);
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();
 const panel=page.getByRole('region',{name:'Настройки звука видеозаписи'});await panel.getByRole('slider',{name:'Музыка в записи'}).fill('0');
 await panel.getByRole('checkbox',{name:'Автоматический баланс вокала'}).setChecked(smart);await panel.getByRole('checkbox',{name:'Измерять задержку перед записью'}).uncheck();
 await panel.getByRole('button',{name:'Закрыть настройки звука'}).click();await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 const measured=await page.evaluate(async()=>{
  const destination=Reflect.get(window,'__latestStereoDestination') as MediaStreamAudioDestinationNode;
  const ctx=new AudioContext();await ctx.resume();const source=ctx.createMediaStreamSource(destination.stream),split=ctx.createChannelSplitter(2),left=ctx.createAnalyser(),right=ctx.createAnalyser();source.connect(split);split.connect(left,0);split.connect(right,1);
  await new Promise(resolve=>setTimeout(resolve,500));const l=new Float32Array(left.fftSize),r=new Float32Array(right.fftSize);left.getFloatTimeDomainData(l);right.getFloatTimeDomainData(r);
  const rms=(x:Float32Array)=>Math.sqrt(x.reduce((sum,v)=>sum+v*v,0)/x.length);const a=rms(l),b=rms(r),difference=Math.sqrt(l.reduce((sum,v,j)=>sum+(v-r[j])**2,0)/l.length);await ctx.close();return {a,b,difference};
 });
 expect(measured.a).toBeGreaterThan(.005);expect(measured.b).toBeGreaterThan(.005);expect(measured.difference).toBeLessThan(Math.max(measured.a,measured.b)*.05);
 await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
});

test('headphone recording preset preserves echo and reverb and only changes specified parameters',async()=>{const {headphoneRecordingPreset,defaultVoiceEffects}=await import('../../src/recordingSync');expect(defaultVoiceEffects).toEqual({boostDb:3,echo:10,reverb:10});const effects={boostDb:9,echo:25,reverb:30};for(const headphones of [true,false])expect(headphoneRecordingPreset(headphones,effects)).toEqual({levels:{music:headphones?80:100,voice:100},effects:{...effects,boostDb:headphones?0:3},smart:{enabled:true,offsetDb:0},mastering:false,smartLatency:true});expect(effects.boostDb).toBe(9);});

test('HQ recording gains preserve backing at unity independently of vocal level',async()=>{const {recordingGains}=await import('../../src/recordingSync');expect(recordingGains({music:100,voice:100})).toEqual({music:1,voice:1});expect(recordingGains({music:100,voice:0})).toEqual({music:1,voice:0});expect(recordingGains({music:47,voice:100}).music).toBe(.47);expect(recordingGains({music:0,voice:100}).voice).toBe(1)});

for(const fallback of [false,true])test('Hi-Fi MediaStream monitor routes music once and restores output, fallback '+fallback,async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator,'platform',{configurable:true,value:'Linux armv8l'});Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Linux; Android 14) Chrome/134.0.0.0 Mobile Safari/537.36'});Object.defineProperty(navigator,'maxTouchPoints',{configurable:true,value:5})});
 await page.addInitScript(fail=>{
  const connect=AudioNode.prototype.connect,disconnect=AudioNode.prototype.disconnect,play=HTMLMediaElement.prototype.play;
  Reflect.set(window,'__hifiEdges',[]);
  AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){const value=Reflect.apply(connect,this,args);if(args[0] instanceof AudioNode)(Reflect.get(window,'__hifiEdges') as [AudioNode,AudioNode][]).push([this,args[0]]);return value} as typeof connect;
  AudioNode.prototype.disconnect=function(this:AudioNode,...args:unknown[]){const value=Reflect.apply(disconnect,this,args),edges=Reflect.get(window,'__hifiEdges') as [AudioNode,AudioNode][];for(let j=edges.length-1;j>=0;j--)if(edges[j][0]===this&&(!args.length||edges[j][1]===args[0]))edges.splice(j,1);return value} as typeof disconnect;
  HTMLMediaElement.prototype.play=function(){if(fail&&this.dataset.hifiMonitor)return Promise.reject(new DOMException('blocked','NotAllowedError'));return play.call(this)};
  localStorage.setItem('anyminus:prototype:smart-latency-v1','false');
 },fallback);
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();await page.getByLabel('Режим звука при записи').selectOption('stream');await page.getByRole('button',{name:'Закрыть настройки звука'}).click();await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 const inspect=()=>page.evaluate(()=>{const edges=Reflect.get(window,'__hifiEdges') as [AudioNode,AudioNode][];const el=document.querySelector<HTMLAudioElement>('audio[data-hifi-monitor]');const stream=el?.srcObject;const sink=edges.find(([,to])=>to instanceof MediaStreamAudioDestinationNode&&to.stream===stream)?.[1];const bus=edges.find(([,to])=>to===sink)?.[0];const directGains=edges.filter(([from,to])=>from instanceof GainNode&&to===from.context.destination).map(([from])=>from as GainNode);const micGains=directGains.filter(gain=>edges.some(([from,to])=>from instanceof MediaStreamAudioSourceNode&&to===gain));return {element:!!el,connected:!!sink,duplicate:!!bus&&edges.some(([from,to])=>from===bus&&to===bus.context.destination),direct:directGains.some(gain=>!micGains.includes(gain)),micGainValues:micGains.map(gain=>gain.gain.value)}});
 if(fallback){await page.getByRole('button',{name:'Настройки звука',exact:true}).click();await expect(page.getByText('Стандартный · Резервный вывод',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Закрыть настройки звука'}).click();expect(await inspect()).toMatchObject({element:false,direct:true,micGainValues:[0]})}else{expect(await inspect()).toMatchObject({element:true,connected:true,duplicate:false,direct:false,micGainValues:[0]})}
 await page.waitForTimeout(1100);await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();expect(await inspect()).toMatchObject({element:false,direct:true,micGainValues:[]});
});

test('vocal monitoring is opt-in, follows vocal effects, and disconnects on device change',async({page})=>{
 await page.addInitScript(()=>{
  const connect=AudioNode.prototype.connect,disconnect=AudioNode.prototype.disconnect;Reflect.set(window,'__vocalMonitorEdges',[]);
  AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(connect,this,args);if(args[0] instanceof AudioNode)(Reflect.get(window,'__vocalMonitorEdges') as [AudioNode,AudioNode][]).push([this,args[0]]);return result} as typeof connect;
  AudioNode.prototype.disconnect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(disconnect,this,args),edges=Reflect.get(window,'__vocalMonitorEdges') as [AudioNode,AudioNode][];for(let j=edges.length-1;j>=0;j--)if(edges[j][0]===this&&(!args.length||edges[j][1]===args[0]))edges.splice(j,1);return result} as typeof disconnect;
  localStorage.setItem('anyminus:prototype:hifi-output-v1','standard');localStorage.setItem('anyminus:prototype:smart-latency-v1','false');
 });
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();
 const check=page.getByRole('checkbox',{name:'Слышать себя в наушниках'});await expect(check).not.toBeChecked();await page.getByRole('slider',{name:'Эхо',exact:true}).fill('30');await page.getByRole('slider',{name:'Реверберация',exact:true}).fill('20');await check.check();
 await page.getByRole('button',{name:'Закрыть настройки звука'}).click();await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 const graph=()=>page.evaluate(()=>{const edges=Reflect.get(window,'__vocalMonitorEdges') as [AudioNode,AudioNode][];const limiter=edges.find(([from,to])=>from instanceof DynamicsCompressorNode&&from.threshold.value===-18&&from.ratio.value===20&&to===from.context.destination)?.[0];const gain=edges.find(([,to])=>to===limiter)?.[0];const voice=edges.find(([,to])=>to===gain)?.[0];return {enabled:!!limiter,volume:gain instanceof GainNode?gain.gain.value:0,echo:!!voice&&edges.some(([from,to])=>from instanceof DelayNode&&to===voice),reverb:!!voice&&edges.some(([from,to])=>from instanceof ConvolverNode&&to===voice),independent:!!voice&&edges.some(([from,to])=>from===voice&&to!==gain&&to instanceof GainNode)}});
 await expect.poll(async()=> (await graph()).volume).toBeGreaterThan(.07);expect(await graph()).toMatchObject({enabled:true,echo:true,reverb:true,independent:true});
 await page.getByRole('button',{name:'Настройки звука',exact:true}).click();await page.getByRole('slider',{name:'Громкость своего голоса'}).fill('50');await expect.poll(async()=> (await graph()).volume).toBeGreaterThan(.16);
 await page.evaluate(()=>navigator.mediaDevices.dispatchEvent(new Event('devicechange')));await expect(check).not.toBeChecked();expect((await graph()).enabled).toBe(false);
 await check.check();await expect.poll(async()=> (await graph()).enabled).toBe(true);await page.getByRole('button',{name:'Закрыть настройки звука'}).click();await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();expect((await graph()).enabled).toBe(false);
});

test('Smart Mastering opt-in preserves original video on unavailable processing',async({page})=>{
 await page.addInitScript(()=>{const Original=window.Worker;window.Worker=class extends Original{constructor(url:string|URL,options?:WorkerOptions){if(String(url).includes('masteringWorker'))throw Error('worker unavailable');super(url,options)}}});
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();const check=page.getByRole('checkbox',{name:'Автоматический мастеринг видео'});await expect(check).not.toBeChecked();const target=page.getByRole('slider',{name:'Целевая громкость видео'});await expect(target).toHaveCount(0);await check.check();await expect(target).toHaveValue('-14');await target.fill('-12');await expect(target).toHaveValue('-12');expect(await page.evaluate(()=>localStorage.getItem('anyminus:recording-mastering-target-v1'))).toBe('-12');await page.getByRole('button',{name:'Закрыть настройки звука'}).click();await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});await page.waitForTimeout(1100);await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();await expect(page.getByText('Мастеринг недоступен. Сохранена исходная запись.',{exact:true})).toBeVisible();expect(await page.evaluate(()=>localStorage.getItem('anyminus:prototype:smart-mastering-v1'))).toBe('true');
});


test('portrait recording sound settings preserve fullscreen camera and transport',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();const camera=page.getByLabel('Предпросмотр камеры');await expect(camera).toBeVisible();
 const cameraBefore=(await camera.boundingBox())!,dock=page.locator('.karaoke-dock'),dockBefore=(await dock.boundingBox())!;
 await page.getByRole('button',{name:'Настройки звука',exact:true}).click();const panel=page.getByRole('region',{name:'Настройки звука видеозаписи'});
 await expect(panel).toBeVisible();await expect(page.getByRole('dialog',{name:'Настройки звука',exact:true})).toBeVisible();
 const p=(await panel.boundingBox())!,d=(await dock.boundingBox())!,cam=(await camera.boundingBox())!;
 expect(p.height).toBeGreaterThan(350);expect(p.y+p.height).toBeLessThanOrEqual(844);expect(Math.abs(cam.y-cameraBefore.y)).toBeLessThanOrEqual(2);expect(Math.abs(d.y-dockBefore.y)).toBeLessThanOrEqual(2);
 await panel.evaluate(el=>{el.scrollTop=el.scrollHeight});await expect(panel.getByRole('button',{name:'Закрыть настройки звука'})).toBeInViewport({ratio:1});
 await panel.getByRole('button',{name:'Закрыть настройки звука'}).click();await expect(panel).toHaveCount(0);await expect(page.locator('.karaoke-lyrics')).toBeHidden();await expect(camera).toBeVisible();
});

 test('context help stacks over sound settings without changing values',async({page})=>{await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();const settings=page.getByRole('dialog',{name:'Настройки звука',exact:true});const music=settings.getByRole('slider',{name:'Музыка в записи',exact:true});const before=await music.inputValue();await expect(settings.locator('details .context-help-button')).toHaveCount(0);await expect(settings.locator('details .context-help-quiet')).toHaveCount(0);const master=settings.getByRole('checkbox',{name:'Автоматический мастеринг видео'});const masterBefore=await master.isChecked();const masterHelp=settings.locator('.audio-master .context-help-label');await expect(masterHelp).toHaveText('Автоматический мастеринг видео');await expect(settings.locator('#recording-master-description')).toBeVisible();await expect(settings.locator('#recording-master-description')).toContainText('После записи автоматически корректирует');await expect(master).toHaveAttribute('aria-describedby','recording-master-description');await expect(page.locator('.context-help-dialog')).toHaveCount(0);await expect(masterHelp).toHaveCSS('text-decoration-style','dotted');await masterHelp.click();const masterBubble=page.locator('.context-help-dialog');await expect(masterBubble).toBeVisible();await masterBubble.getByRole('button',{name:'Понятно',exact:true}).click();expect(await master.isChecked()).toBe(masterBefore);const advanced=settings.locator('.audio-advanced');const advancedHelp=advanced.locator(':scope>summary .context-help-label');await expect(advancedHelp).toHaveText('Дополнительные настройки');await advancedHelp.click();const advancedBubble=page.getByRole('dialog',{name:'Дополнительные настройки',exact:true});await expect(advancedBubble).toBeVisible();await advancedBubble.getByRole('button',{name:'Понятно',exact:true}).click();await expect(advanced).toHaveAttribute('open','');await advanced.locator(':scope>summary').press('Enter');await expect(advanced).not.toHaveAttribute('open','');await advanced.locator(':scope>summary').press('Enter');await expect(advanced).toHaveAttribute('open','');await expect(advanced.locator('.context-help-quiet')).toHaveCount(0);await expect(advanced.locator('.audio-select-heading .context-help-label')).toHaveCSS('text-decoration-style','dotted');await advanced.locator(':scope>summary').press('Enter');await expect(advanced).not.toHaveAttribute('open','');const trigger=settings.getByRole('button',{name:'Справка: Музыка в записи',exact:true});await expect(trigger).toHaveText('Музыка в записи');await expect(trigger).toHaveCSS('text-decoration-style','dotted');await trigger.click();const help=page.getByRole('dialog',{name:'Музыка в записи',exact:true});await expect(help).toBeVisible();await expect(help.locator('.help-bubble-tail')).toBeVisible();expect((await help.boundingBox())!.width).toBeLessThanOrEqual(301);await help.getByRole('button',{name:'Понятно',exact:true}).click();await expect(help).toHaveCount(0);await expect(settings).toBeVisible();await expect(music).toHaveValue(before);await settings.getByRole('button',{name:'Закрыть настройки звука'}).click();await expect(settings).toHaveCount(0);});

test('sound groups start expanded with inline descriptions and preserve adjusted values',async({page})=>{await mockApi(page);await page.setViewportSize({width:320,height:700});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();const trigger=page.getByRole('button',{name:'Настройки звука',exact:true});await trigger.click();const dialog=page.getByRole('dialog',{name:'Настройки звука',exact:true});await expect(dialog.locator('details.ds-settings-disclosure')).toHaveCount(5);await expect(dialog.locator('details.ds-settings-disclosure[open]')).toHaveCount(5);const levels=dialog.locator('[data-settings-group="levels"]'),automation=dialog.locator('[data-settings-group="automation"]'),music=dialog.getByRole('slider',{name:'Музыка в записи'});await expect(dialog.locator('#recording-level-music-description')).toBeVisible();await expect(dialog.locator('#recording-latency-description')).toBeVisible();await expect(dialog.locator('#recording-effect-echo-description')).toHaveText('Добавляет затухающие повторы голоса.');await expect(music).toHaveAttribute('aria-describedby','recording-level-music-description');expect(await dialog.locator('#video-sync-settings').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);await levels.locator('summary').press('Enter');await automation.locator('summary').press('Enter');await expect(dialog.locator('details.ds-settings-disclosure[open]')).toHaveCount(3);await expect(music).toHaveCount(0);await levels.locator('summary').press('Enter');await expect(music).toBeVisible();await music.fill('54');await dialog.getByRole('button',{name:'Закрыть настройки звука'}).click();await trigger.click();await expect(dialog.locator('details.ds-settings-disclosure[open]')).toHaveCount(5);await expect(dialog.getByRole('slider',{name:'Музыка в записи'})).toHaveValue('54');});


test('camera layer is mirrored in preview and recording while text stays readable',async({page})=>{
 await page.addInitScript(()=>{
  const draw=CanvasRenderingContext2D.prototype.drawImage,fill=CanvasRenderingContext2D.prototype.fillText,capture=HTMLCanvasElement.prototype.captureStream,start=MediaRecorder.prototype.start;
  let track:MediaStreamTrack|null=null,recording=false;
  const samples={previewCamera:0,recordCamera:0,previewText:0,recordText:0,previewLogo:0,recordLogo:0,incorrect:0};Reflect.set(window,'__mirrorSamples',samples);
  HTMLCanvasElement.prototype.captureStream=function(rate?:number){const stream=capture.call(this,rate);if(this.classList.contains('video-overlay'))track=stream.getVideoTracks()[0];return stream;};
  MediaRecorder.prototype.start=function(...args:Parameters<MediaRecorder['start']>){if(this.stream.getVideoTracks()[0]===track)recording=true;return start.apply(this,args);};
  CanvasRenderingContext2D.prototype.drawImage=function(...args:Parameters<CanvasRenderingContext2D['drawImage']>){
   if(this.canvas.classList.contains('video-overlay')&&args[0] instanceof HTMLVideoElement){const t=this.getTransform(),w=this.canvas.width,h=this.canvas.height,v=args[0],cover=Math.max(w/v.videoWidth,h/v.videoHeight);if(t.a===-1&&t.d===1&&Math.abs(t.e-(w+v.videoWidth*cover)/2)<.01&&Math.abs(t.f-(h-v.videoHeight*cover)/2)<.01)samples[recording?'recordCamera':'previewCamera']++;else samples.incorrect++;}
   if(this.canvas.classList.contains('video-overlay')&&args[0] instanceof HTMLImageElement&&args[0].src.includes('v0.8.0-logo')){const t=this.getTransform();if(t.a===1&&t.d===1&&t.e===0&&t.f===0)samples[recording?'recordLogo':'previewLogo']++;else samples.incorrect++;}
   return Reflect.apply(draw,this,args);
  };
  CanvasRenderingContext2D.prototype.fillText=function(...args:Parameters<CanvasRenderingContext2D['fillText']>){
   if(this.canvas.classList.contains('video-overlay')&&['Test song one','Test artist','AnyMinus'].includes(args[0])){const t=this.getTransform();if(t.a===1&&t.d===1&&t.e===0&&t.f===0)samples[recording?'recordText':'previewText']++;else samples.incorrect++;}
   return fill.apply(this,args);
  };
 });
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await expect(page.getByLabel('Предпросмотр камеры')).toBeVisible();
 const stats=()=>page.evaluate(()=>Reflect.get(window,'__mirrorSamples') as {previewCamera:number;recordCamera:number;previewText:number;recordText:number;previewLogo:number;recordLogo:number;incorrect:number});
 await expect.poll(async()=>(await stats()).previewCamera).toBeGreaterThan(1);await expect.poll(async()=>(await stats()).previewText).toBeGreaterThan(1);await expect.poll(async()=>(await stats()).previewLogo).toBeGreaterThan(1);
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 await expect.poll(async()=>(await stats()).recordCamera).toBeGreaterThan(1);await expect.poll(async()=>(await stats()).recordText).toBeGreaterThan(1);await expect.poll(async()=>(await stats()).recordLogo).toBeGreaterThan(1);expect((await stats()).incorrect).toBe(0);
 await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
});


// Default Playwright context emulates iPhone 13; override all device hints.
for(const [device,platform,userAgent,maxTouchPoints,noticeDevice] of [
 ['iPhone','iPhone','Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',5,'iPhone'],
 ['iPad','iPad','Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',5,'iPad'],
 ['iPad desktop UA','MacIntel','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',5,'iPad'],
 ['Mac desktop','MacIntel','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',0,null],
 ['Android','Linux armv8l','Mozilla/5.0 (Linux; Android 14) Chrome/134.0.0.0 Mobile Safari/537.36',5,null],
 ['desktop','Linux x86_64','Mozilla/5.0 (X11; Linux x86_64) Chrome/134.0.0.0 Safari/537.36',0,null],
] as const){
 test('headphone survey recording quality notice on '+device,async({page})=>{
  await page.addInitScript(({platform,userAgent,maxTouchPoints})=>{Object.defineProperty(navigator,'platform',{configurable:true,value:platform});Object.defineProperty(navigator,'userAgent',{configurable:true,value:userAgent});Object.defineProperty(navigator,'maxTouchPoints',{configurable:true,value:maxTouchPoints})},{platform,userAgent,maxTouchPoints});
  await mockApi(page);await page.setViewportSize({width:320,height:664});await page.goto('/');
  await page.getByRole('button',{name:'Test song one',exact:true}).click();
  await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
  await page.getByRole('button',{name:/Записать видео/}).click();
  const survey=page.getByRole('dialog',{name:'Вы в наушниках?'}),notice=survey.locator('.ds-headphone-survey-copy');
  await expect(survey.getByRole('heading',{name:'Вы в наушниках?',exact:true})).toBeVisible();
  if(noticeDevice){await expect(notice).toBeVisible();await expect(notice).toHaveText('Не переживайте, во время записи на '+noticeDevice+' музыка может звучать чуть хуже обычного. В готовом видео звук будет чистым и красивым. А вы — как всегда, великолепны! ❤️');}
  else await expect(notice).toHaveCount(0);
  for(const name of ['Да','Нет'])await expect(survey.getByRole('button',{name,exact:true})).toBeInViewport();
  await expect(survey.getByRole('button')).toHaveCount(2);
 });
}

test('mandatory headphone survey applies both recording presets before camera permission',async({page})=>{
 await page.addInitScript(()=>{
  const native=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  Reflect.set(window,'__headphoneSurveyCameraCalls',0);
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:(constraints:MediaStreamConstraints)=>{
   Reflect.set(window,'__headphoneSurveyCameraCalls',Number(Reflect.get(window,'__headphoneSurveyCameraCalls'))+1);return native(constraints);
  }});
 });
 await mockApi(page);await page.setViewportSize({width:320,height:664});await page.goto('/');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 const trigger=page.getByRole('button',{name:/Записать видео/}),survey=page.getByRole('dialog',{name:'Вы в наушниках?'}),camera=page.getByLabel('Предпросмотр камеры');
 const calls=()=>page.evaluate(()=>Number(Reflect.get(window,'__headphoneSurveyCameraCalls')));
 await trigger.click();await expect(survey).toBeVisible();expect(await calls()).toBe(0);await expect(camera).toHaveCount(0);
 // The default iPhone 13 context must show the notice before either answer.
 await expect(survey.locator('.ds-headphone-survey-copy')).toBeVisible();
 for(const label of ['Да','Нет']){const b=await survey.getByRole('button',{name:label,exact:true}).boundingBox();expect(b!.height).toBeGreaterThanOrEqual(44);expect(b!.width).toBeGreaterThanOrEqual(44)}
 await expect(survey.getByRole('button')).toHaveCount(2);await page.keyboard.press('Escape');await expect(survey).toBeVisible();expect(await calls()).toBe(0);
 await page.locator('.modal-backdrop').click({position:{x:1,y:1}});await expect(survey).toBeVisible();expect(await calls()).toBe(0);
 for(const [index,answer] of ['Да','Нет'].entries()){
  if(index)await trigger.click();await expect(survey).toBeVisible();expect(await calls()).toBe(index);
  await survey.getByRole('button',{name:answer,exact:true}).click();await expect(survey).toHaveCount(0);await expect(camera).toBeVisible();await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();expect(await calls()).toBe(index+1);
  await page.getByRole('button',{name:'Настройки звука',exact:true}).click();
  await expect(page.getByRole('checkbox',{name:'Маска: ноты'})).toHaveCount(0);
  
  await expect(page.getByRole('slider',{name:'Музыка в записи',exact:true})).toHaveValue(index?'100':'80');
  await expect(page.getByRole('slider',{name:'Голос в записи',exact:true})).toHaveValue('100');
  await expect(page.getByRole('slider',{name:'Усиление голоса',exact:true})).toHaveValue(index?'3':'0');
  await expect(page.getByRole('slider',{name:'Эхо',exact:true})).toHaveValue(index?'27':'10');
  await expect(page.getByRole('slider',{name:'Реверберация',exact:true})).toHaveValue('10');
  await expect(page.getByRole('checkbox',{name:'Автоматический баланс вокала'})).toBeChecked();
  await expect(page.getByRole('slider',{name:'Вокал относительно музыки'})).toHaveValue('0');
  await expect(page.getByRole('checkbox',{name:'Автоматический мастеринг видео'})).not.toBeChecked();
  await expect(page.getByRole('checkbox',{name:'Измерять задержку перед записью'})).toBeChecked();
  if(!index)await page.getByRole('slider',{name:'Эхо',exact:true}).fill('27');
  await page.getByRole('button',{name:'Закрыть настройки звука'}).click();
  await page.locator('.karaoke-header').getByRole('button',{name:'Закрыть',exact:true}).click();await expect(camera).toHaveCount(0);
 }
});

test('music cancellation has one exclusive device-local choice before recording',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('anyminus:recording-bleed-mode-v1','system');const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async(c:MediaStreamConstraints)=>{Reflect.set(window,'__bleedRequest',c.audio);return gum(c)}})});
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 await page.getByRole('button',{name:'Настройки звука',exact:true}).click();
 const select=page.getByRole('combobox',{name:'Удаление музыки из микрофона'});
 if(!await select.isVisible())await page.locator('.audio-automation').locator('..').locator('summary').click();
 await expect(select).toHaveValue('system');expect(await page.evaluate(()=>Reflect.get(window,'__bleedRequest'))).toEqual({echoCancellation:true,noiseSuppression:false,autoGainControl:false});
 await select.selectOption('anyminus');await expect(select).toHaveValue('anyminus');await select.selectOption('off');await expect(select).toHaveValue('off');expect(await page.evaluate(()=>localStorage.getItem('anyminus:recording-bleed-mode-v1'))).toBe('off');
});

test('share recording sound preset, confirm exact version, reject cancellation and mismatch',async({page})=>{
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();
 await page.getByRole('slider',{name:'Эхо',exact:true}).fill('27');
 await page.getByRole('button',{name:'Поделиться настройками звука',exact:true}).click();const link=await page.getByRole('textbox',{name:'Ссылка на настройки звука',exact:true}).inputValue();
 await page.goto('/');await page.evaluate(()=>localStorage.setItem('anyminus.video.voice-effects.v1',JSON.stringify({boostDb:3,echo:8,reverb:40})));
 const dialog=page.getByRole('dialog',{name:'Применить настройки звука?'});
 await page.goto(link);await expect(dialog).toBeVisible();await dialog.getByRole('button',{name:'Нет',exact:true}).click();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus.video.voice-effects.v1')!).echo)).toBe(8);
 const mismatch=await page.evaluate(url=>{const u=new URL(url),q=new URLSearchParams(u.hash.split('?')[1]);const raw=q.get('data')!.slice(4).replaceAll('-','+').replaceAll('_','/');const a=JSON.parse(atob(raw));a[0]='0.0.0';q.set('data','rp1_'+btoa(JSON.stringify(a)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''));u.hash='#/recording-preset?'+q;return u.href},link);
 await page.goto(mismatch);await expect(dialog.getByRole('alert')).toBeVisible();await expect(dialog.getByRole('button',{name:'Да',exact:true})).toHaveCount(0);await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus.video.voice-effects.v1')!).echo)).toBe(8);
 await page.goto(link);await expect(dialog).toBeVisible();await dialog.getByRole('button',{name:'Да',exact:true}).click();await expect(dialog).toHaveCount(0);expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('anyminus.video.voice-effects.v1')!).echo)).toBe(27);
});

test('automatically aligned LRC supports the same video lyrics setting and seeking',async({page})=>{
 await mockApi(page);
 await page.addInitScript(()=>{const draw=CanvasRenderingContext2D.prototype.fillText;Reflect.set(window,'__generatedVideoLyrics',[]);CanvasRenderingContext2D.prototype.fillText=function(...args:Parameters<CanvasRenderingContext2D['fillText']>){if(this.canvas.classList.contains('fullscreen-video-display')&&this.globalAlpha>0){const items=Reflect.get(window,'__generatedVideoLyrics') as string[];items.push(args[0]);if(items.length>100)items.shift()}return draw.apply(this,args)}});
 const lines=[{text:'Generated first line',startMs:0,endMs:null,startOrigin:'aligned'},{text:'Generated second line',startMs:3000,endMs:null,startOrigin:'aligned'}];
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',source:'yandex',timing:'line',timingOrigin:'aligned',reviewRequired:true,modelRevision:'a'.repeat(40),sourceBaseHash:'b'.repeat(64),text:lines.map(l=>l.text).join('\n'),lines},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 const lyrics=page.locator('.karaoke-lyrics.timed');await expect(lyrics.getByRole('button')).toHaveCount(2);
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Настройки звука',exact:true}).click();await expect(page.getByRole('checkbox',{name:'Текст на видео'})).toBeEnabled();await page.getByRole('button',{name:'Закрыть настройки звука'}).click();
 const slider=page.getByRole('slider',{name:'Позиция песни'});await expect(page.locator('.fullscreen-video-display')).toBeVisible();await expect(lyrics).toBeHidden();await seekTimeline(slider,4);await expect.poll(async()=>Number(await slider.inputValue())).toBeGreaterThan(3);await expect.poll(()=>page.evaluate(()=> (Reflect.get(window,'__generatedVideoLyrics') as string[]).includes('Generated second line'))).toBe(true);
 await page.locator('.karaoke-header').getByRole('button',{name:'Закрыть',exact:true}).click();await expect(page.getByLabel('Предпросмотр камеры')).toHaveCount(0);
});

test('video mode preserves the shared mixer visibility preference in both directions',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 const panel=page.locator('.karaoke-mix-tools'),show=page.getByRole('button',{name:'Показать микшер',exact:true}),hide=page.getByRole('button',{name:'Свернуть микшер',exact:true}),record=page.getByRole('button',{name:'Начать запись',exact:true});
 const enter=async()=>{await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await expect(record).toBeEnabled()};
 const exit=async()=>{await page.locator('.karaoke-header').getByRole('button',{name:'Закрыть',exact:true}).click();await expect(page.getByLabel('Предпросмотр камеры')).toHaveCount(0)};
 await expect(panel).toBeVisible();await hide.click();await expect(panel).toHaveCount(0);await enter();await expect(panel).toHaveCount(0);await expect(show).toHaveAttribute('aria-expanded','false');
 await show.click();await expect(panel).toBeVisible();await exit();await expect(panel).toBeVisible();await enter();await expect(panel).toBeVisible();await hide.click();await exit();await expect(panel).toHaveCount(0);await enter();await expect(panel).toHaveCount(0);await exit();await page.reload();await expect(show).toBeVisible();await expect(panel).toHaveCount(0);
});

test('camera switch and dual PiP preserve microphone and canvas recording stream',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator,'platform',{configurable:true,value:'Linux armv8l'});Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Linux; Android 14) Chrome/134.0.0.0 Mobile Safari/537.36'});Object.defineProperty(navigator,'maxTouchPoints',{configurable:true,value:5})});
 await page.addInitScript(()=>{
  const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices),draw=CanvasRenderingContext2D.prototype.drawImage;
  Reflect.set(window,'__dualDraws',0);Reflect.set(window,'__dualMic',null);
  navigator.mediaDevices.enumerateDevices=async()=>['user','environment'].map(facing=>({kind:'videoinput',deviceId:'fake-'+facing,groupId:'fake-'+facing,label:facing,toJSON(){return {}}}));
  navigator.mediaDevices.getUserMedia=async constraints=>{
   if(constraints?.audio===false&&typeof constraints.video==='object'&&typeof constraints.video.facingMode==='object'&&'exact' in constraints.video.facingMode){
    const facing=String(constraints.video.facingMode.exact),canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const ctx=canvas.getContext('2d')!;const paint=()=>{ctx.fillStyle=facing==='user'?'#5577cc':'#cc7755';ctx.fillRect(0,0,640,480)};paint();const stream=canvas.captureStream(15),track=stream.getVideoTracks()[0],settings=track.getSettings.bind(track);Object.defineProperty(track,'getSettings',{value:()=>({...settings(),facingMode:facing,deviceId:'fake-'+facing})});const timer=setInterval(()=>{if(track.readyState==='ended'){clearInterval(timer);return;}paint();},65);return stream;
   }
   const stream=await gum(constraints);if(constraints?.audio)Reflect.set(window,'__dualMic',stream.getAudioTracks()[0]);return stream;
  };
  CanvasRenderingContext2D.prototype.drawImage=function(...args:Parameters<CanvasRenderingContext2D['drawImage']>){if(this.canvas.classList.contains('video-overlay')&&args[0] instanceof HTMLVideoElement){const expected=args[0].dataset.cameraFacing==='environment'?1:-1;if(this.getTransform().a!==expected)Reflect.set(window,'__dualMirrorError',true);if(args[0].closest('.video-pip-window'))Reflect.set(window,'__dualDraws',Number(Reflect.get(window,'__dualDraws'))+1);}return Reflect.apply(draw,this,args);};
 });
 await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 const start=page.getByRole('button',{name:'Начать запись',exact:true}),flip=page.getByRole('button',{name:'Сменить камеру'}),dual=page.getByRole('button',{name:'Картинка в картинке'}),primary=page.getByLabel('Предпросмотр камеры'),pip=page.locator('.video-pip-window video'),cv=page.locator('canvas.video-overlay');
 await expect(start).toBeEnabled();await flip.click();await expect(primary).toHaveAttribute('data-camera-facing','environment');await expect(start).toBeEnabled();
 await dual.click();await expect(dual).toHaveAttribute('aria-pressed','true');await expect(pip).toBeVisible();await expect(pip).toHaveAttribute('data-camera-facing','user');await expect(start).toBeEnabled();
 const box=(await pip.boundingBox())!,header=(await page.locator('.karaoke-header').boundingBox())!;expect(box.x).toBeLessThan(30);expect(box.y).toBeGreaterThanOrEqual(header.y+header.height-2);
 await flip.click();await expect(primary).toHaveAttribute('data-camera-facing','user');await expect(pip).toHaveAttribute('data-camera-facing','environment');
 await start.click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});const size=await cv.evaluate(el=>({w:(el as HTMLCanvasElement).width,h:(el as HTMLCanvasElement).height}));await expect.poll(()=>page.evaluate(()=>Number(Reflect.get(window,'__dualDraws')))).toBeGreaterThan(0);
 await flip.click();await expect(primary).toHaveAttribute('data-camera-facing','environment');await expect(pip).toHaveAttribute('data-camera-facing','user');await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});expect(await cv.evaluate(el=>({w:(el as HTMLCanvasElement).width,h:(el as HTMLCanvasElement).height}))).toEqual(size);
 await dual.click();await expect(dual).toHaveAttribute('aria-pressed','false');await expect(pip).toBeHidden();await expect(primary).toHaveCSS('transform','none');expect(await page.evaluate(()=>Boolean(Reflect.get(window,'__dualMirrorError')))).toBe(false);expect(await page.evaluate(()=>((Reflect.get(window,'__dualMic') as MediaStreamTrack).readyState))).toBe('live');await page.waitForTimeout(500);await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
});

test('Mini App recording presets share and copy only Telegram launch links',async({page})=>{
 await mockApi(page);await page.addInitScript(()=>{
  Object.defineProperty(window,'Telegram',{configurable:true,value:{WebApp:{platform:'ios',initData:'',isFullscreen:true,safeAreaInset:{top:48},contentSafeAreaInset:{top:44},ready(){},expand(){}}}});
  Object.defineProperty(navigator,'share',{configurable:true,value:async (value:ShareData)=>Reflect.set(window,'__presetShared',value.url)});
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async (value:string)=>Reflect.set(window,'__presetCopied',value)}});
 });
 await page.goto('/');await expect(page.locator('html')).toHaveAttribute('data-telegram-fullscreen','');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 await expect(page.getByRole('button',{name:'Начать запись',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Настройки звука',exact:true}).click();
 await page.getByRole('button',{name:'Поделиться настройками звука',exact:true}).click();
 const input=page.getByRole('textbox',{name:'Ссылка на настройки звука',exact:true}),link=await input.inputValue(),url=new URL(link);
 expect(url.origin).toBe('https://t.me');expect(url.pathname).toBe('/anyminusbot');expect(url.searchParams.has('mode')).toBe(false);expect(url.searchParams.get('startapp')).toMatch(/^rp1_[A-Za-z0-9_-]+$/);
 await expect(page.getByRole('textbox',{name:'Ссылка на настройки для Telegram',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Поделиться',exact:true}).click();await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__presetShared'))).toBe(link);
 await page.getByRole('button',{name:'Копировать ссылку',exact:true}).click();await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__presetCopied'))).toBe(link);
 await page.goto('/?tgWebAppStartParam='+url.searchParams.get('startapp'));const dialog=page.getByRole('dialog',{name:'Применить настройки звука?'});await expect(dialog).toBeVisible();await expect(dialog.getByRole('button',{name:'Да',exact:true})).toBeVisible();await dialog.getByRole('button',{name:'Нет',exact:true}).click();await expect(dialog).toHaveCount(0);
});

test('fullscreen lyric stack stays separated during wrapped-line transitions and stays above the dock',async({page})=>{
 await page.addInitScript(()=>{
  const clear=CanvasRenderingContext2D.prototype.clearRect,fill=CanvasRenderingContext2D.prototype.fillText;
  const frames:{y:number;size:number;text:string;alpha:number}[][]=[];Reflect.set(window,'__wrappedFrames',frames);
  CanvasRenderingContext2D.prototype.clearRect=function(...args:Parameters<CanvasRenderingContext2D['clearRect']>){if(this.canvas.classList.contains('fullscreen-video-display')){frames.push([]);if(frames.length>400)frames.shift();}return clear.apply(this,args)};
  CanvasRenderingContext2D.prototype.fillText=function(...args:Parameters<CanvasRenderingContext2D['fillText']>){if(this.canvas.classList.contains('fullscreen-video-display')&&this.globalAlpha>0&&frames.length){frames.at(-1)!.push({text:args[0],y:args[2],size:Number(this.font.match(/([0-9.]+)px/)?.[1]??0),alpha:this.globalAlpha});}return fill.apply(this,args)};
 });
 await mockApi(page);await page.emulateMedia({reducedMotion:'no-preference'});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:Array.from({length:5},(_,i)=>({text:'Verse '+i+' with a particularly long phrase that wraps across two lines on the screen',startMs:i*1400,endMs:(i+1)*1400,startOrigin:'source'}))},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 const start=page.getByRole('button',{name:'Начать запись',exact:true}),timeline=page.getByRole('slider',{name:'Позиция песни'});
 await expect(start).toBeEnabled();await timeline.press('Home');await expect(timeline).toHaveValue('0');await start.click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 const frames=()=>page.evaluate(()=>Reflect.get(window,'__wrappedFrames') as {text:string;y:number;size:number;alpha:number}[][]);
 await expect.poll(async()=>(await frames()).some(frame=>frame.length>=6&&frame.some(row=>row.alpha>0&&row.alpha<.5)),{timeout:8000}).toBe(true);
 const all=(await frames()).filter(frame=>frame.length>1);expect(all.length).toBeGreaterThan(0);
 for(const frame of all){const rows=frame.slice().sort((a,b)=>a.y-b.y);for(let i=1;i<rows.length;i++)expect(rows[i].y+0.5).toBeGreaterThanOrEqual(rows[i-1].y+rows[i-1].size);}
 const height=await page.locator('.fullscreen-video-display').evaluate(el=>(el as HTMLCanvasElement).height);
 const dockTop=await page.locator('.fullscreen-video-display').evaluate(el=>{const box=el.getBoundingClientRect(),dock=document.querySelector('.karaoke-dock')!.getBoundingClientRect();return (dock.top-box.top)*(el as HTMLCanvasElement).height/box.height;});
 expect(all.some(frame=>frame.length>=5&&frame[0].y<height*.65)).toBe(true);
 expect(all.every(frame=>frame.every(row=>row.y+row.size<=dockTop+1))).toBe(true);
 await page.getByRole('button',{name:'Остановить',exact:true}).click();await expect(page.getByRole('link',{name:'Сохранить видео'})).toBeVisible();
});

test('verified Mini App admin saves video and both audio stems as original local files without media navigation',async({page})=>{
 await mockApi(page,'accepted');await page.route('**/v1/recording-story/access',async route=>{const req=route.request(),headers={'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization','Access-Control-Allow-Methods':'GET, OPTIONS'};if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return}expect(req.headers().authorization).toBe('Bearer test-telegram-only');await route.fulfill({json:{admin:true},headers});});
 await page.addInitScript(()=>{
  const sdk=Reflect.get(window,'Telegram').WebApp;Object.assign(sdk,{platform:'ios',isFullscreen:true,safeAreaInset:{top:48},contentSafeAreaInset:{top:44},expand(){}});
  Reflect.set(window,'__savedRecordingFiles',[]);
  Object.defineProperty(navigator,'canShare',{configurable:true,value:(data:ShareData)=>data.files?.length===1&&data.files[0] instanceof File});
  Object.defineProperty(navigator,'share',{configurable:true,value:async(data:ShareData)=>{const file=data.files?.[0];(Reflect.get(window,'__savedRecordingFiles') as unknown[]).push({name:file?.name,type:file?.type,size:file?.size,keys:Object.keys(data),report:file?.type==='application/json'?await file.text():undefined});if(Reflect.get(window,'__cancelSave'))throw new DOMException('Cancelled','AbortError');}});
 });
 await page.goto('/');await expect(page.locator('html')).toHaveAttribute('data-telegram-fullscreen','');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});await page.waitForTimeout(1200);await page.getByRole('button',{name:'Остановить',exact:true}).click();
 await expect(page.getByRole('button',{name:'Технические параметры записи'})).toBeVisible();await expect(page.getByRole('button',{name:'Опубликовать в Stories'})).toBeEnabled();await expect(page.getByRole('button',{name:'Скачать музыку'})).toHaveCount(0);await expect(page.locator('.video-take-report')).toHaveCount(0);
 await page.getByRole('button',{name:'Технические параметры записи'}).click();
 const before=page.url(),save=page.getByRole('button',{name:'Сохранить видео',exact:true}),music=page.getByRole('button',{name:'Скачать музыку',exact:true}),voice=page.getByRole('button',{name:'Скачать вокал',exact:true});
 await expect(save).toBeEnabled();await expect(music).toBeEnabled();await expect(voice).toBeEnabled();
 for(const button of [save,music,voice]){await button.click();await expect(button).toBeEnabled();expect(page.url()).toBe(before);}
 const files=await page.evaluate(()=>Reflect.get(window,'__savedRecordingFiles') as {name:string;type:string;size:number;keys:string[]}[]);
 expect(files).toHaveLength(3);expect(files[0].type).toMatch(/^video\//);expect(files[1].name).toMatch(/-music\./);expect(files[2].name).toMatch(/-voice\./);for(const file of files){expect(file.size).toBeGreaterThan(0);expect(file.keys).toEqual(['files']);}
 await page.locator('.video-take-report > summary').click();
 const reportBox=page.getByRole('textbox',{name:'Отчёт диагностики'}),reportSave=page.getByRole('button',{name:'Сохранить отчёт',exact:true});await expect(reportBox).toBeVisible();await expect(reportSave).toBeEnabled();
 const report=JSON.parse(await reportBox.inputValue());expect(report).toMatchObject({schema:1,initialSettings:{headphonesAnswer:false,recordingLevels:{music:100,voice:100}},files:{stemsPending:false}});expect(report.version).toBeTruthy();expect(report.files.stems).toHaveLength(2);
 expect(report.events.map((e:{kind:string})=>e.kind)).toEqual(expect.arrayContaining(['prepare-start','calibration','recorder-start','stem-recorders','playback-start-confirmed','recorder-stop']));
 const calibration=report.events.find((e:{kind:string})=>e.kind==='calibration').value;
 expect(calibration).toMatchObject({delay:{correctionMs:0,processingAllowanceMs:0,voiceRelativeOffsetMs:0},probeDetails:{algorithm:'verified-pair-v2',hits:expect.any(Array)},activeHiFi:expect.any(String),monitorPath:expect.any(String)});
 const attempts=calibration.probeDetails.attempts;expect(attempts.length).toBeGreaterThanOrEqual(1);expect(attempts.length).toBeLessThanOrEqual(2);
 expect(attempts[0]).toMatchObject({warmupMs:2000,maxLagMs:600,hits:expect.any(Array)});
 expect(attempts[0].spacingMs).toBeCloseTo(900,0);expect(attempts[0].hits).toHaveLength(2);
 if(attempts.length===2){expect(attempts[0].status).toBe('rejected');expect(attempts[1]).toMatchObject({warmupMs:0,maxLagMs:2000});expect(attempts[1].spacingMs).toBeCloseTo(2250,0);expect(attempts[1].hits).toHaveLength(2);}
 expect(JSON.stringify(report)).not.toMatch(/test-telegram-only|"deviceId"|"groupId"|"sinkId"|"micLabel"/);
 await reportSave.click();await expect(reportSave).toBeEnabled();expect(page.url()).toBe(before);
 const exported=await page.evaluate(()=>Reflect.get(window,'__savedRecordingFiles').at(-1));expect(exported.name).toMatch(/-diagnostics\.json$/);expect(exported.type).toBe('application/json');expect(JSON.parse(exported.report)).toEqual(report);
 await page.evaluate(()=>Reflect.set(window,'__cancelSave',true));await save.click();await expect(save).toBeEnabled();expect(page.url()).toBe(before);
 await page.evaluate(()=>{Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});Reflect.deleteProperty(window,'showSaveFilePicker');Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined})});await music.click();await expect(page.getByText('Сохранение файлов недоступно в этой версии Telegram. Обновите Telegram и повторите.',{exact:true})).toBeVisible();expect(page.url()).toBe(before);
 await page.evaluate(()=>{const sdk=(window as unknown as {Telegram:{WebApp:{openLink?:(url:string)=>void;close?:()=>void}}}).Telegram.WebApp;const calls:string[]=[];Reflect.set(window,'__socialNativeCalls',calls);sdk.openLink=url=>calls.push(url);sdk.close=()=>calls.push('close')});
 for(const platform of ['Instagram','TikTok']){await page.getByRole('button',{name:'Опубликовать в '+platform,exact:true}).click();await page.getByRole('link',{name:'Открыть '+platform,exact:true}).click();expect(page.url()).toBe(before);await expect(save).toBeEnabled();await expect(music).toBeEnabled();await expect(voice).toBeEnabled();}
 expect(await page.evaluate(()=>Reflect.get(window,'__socialNativeCalls'))).toEqual(['https://www.instagram.com/','https://www.tiktok.com/upload']);
});

test('PiP is hidden with one camera or after concurrent capture is rejected',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator,'platform',{configurable:true,value:'Linux armv8l'});Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Linux; Android 14) Chrome/134.0.0.0 Mobile Safari/537.36'});Object.defineProperty(navigator,'maxTouchPoints',{configurable:true,value:5})});
 await page.addInitScript(()=>{
  const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  Reflect.set(window,'__cameraCount',1);Reflect.set(window,'__dualRequests',0);
  navigator.mediaDevices.enumerateDevices=async()=>Array.from({length:Number(Reflect.get(window,'__cameraCount'))},(_,i)=>({kind:'videoinput',deviceId:'camera'+i,groupId:'camera'+i,label:'Camera '+i,toJSON(){return {}}}));
  navigator.mediaDevices.getUserMedia=async constraints=>{if(constraints?.audio===false){Reflect.set(window,'__dualRequests',Number(Reflect.get(window,'__dualRequests'))+1);throw new DOMException('Concurrent capture unavailable','NotReadableError');}return gum(constraints);};
 });
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 const start=page.getByRole('button',{name:'Начать запись',exact:true}),dual=page.getByRole('button',{name:'Картинка в картинке'}),flip=page.getByRole('button',{name:'Сменить камеру'});
 await expect(start).toBeEnabled();await expect(flip).toBeVisible();await expect(dual).toHaveCount(0);
 await page.evaluate(()=>{Reflect.set(window,'__cameraCount',2);navigator.mediaDevices.dispatchEvent(new Event('devicechange'));});
 await expect(dual).toBeVisible();expect(await page.evaluate(()=>Reflect.get(window,'__dualRequests'))).toBe(0);
 await dual.click();await expect(dual).toHaveCount(0);await expect(start).toBeEnabled();await expect(flip).toBeVisible();
 expect(await page.evaluate(()=>Reflect.get(window,'__dualRequests'))).toBe(1);await expect(page.getByLabel('Предпросмотр камеры')).toBeVisible();
});

 test('personal story upload does not lock local Save or Share, uses parallel referral and reuses uploaded media',async({page})=>{
 await mockApi(page,'accepted');await page.addInitScript(()=>{Object.defineProperty(navigator,'platform',{configurable:true,value:'iPhone'});Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{}});const sdk=Reflect.get(window,'Telegram').WebApp;sdk.shareToStory=(url:string,params:unknown)=>{const calls=Reflect.get(window,'__recordStoryCalls')??[];calls.push({url,params});Reflect.set(window,'__recordStoryCalls',calls);if(calls.length===1)throw Error('native editor unavailable')};sdk.isVersionAtLeast=()=>true;sdk.initDataUnsafe={user:{id:42,is_premium:false}}});
 let uploads=0,links=0;let unblock:()=>void=()=>{};const gate=new Promise<void>(resolve=>{unblock=resolve});const cors=(req:import('@playwright/test').Request)=>({'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET, POST, OPTIONS'});
 await page.route('**/v1/recording-story/access',async r=>{const headers=cors(r.request());if(r.request().method()==='OPTIONS')await r.fulfill({status:204,headers});else await r.fulfill({json:{admin:false},headers})});
 await page.route('**/v1/share/prepare',async r=>{const headers=cors(r.request());if(r.request().method()==='OPTIONS'){await r.fulfill({status:204,headers});return}links++;await gate;await r.fulfill({json:{code:'0123456789abcdef0123456789abcdef',url:'https://t.me/anyminusbot?startapp=sh1_0123456789abcdef0123456789abcdef_t_101'},headers})});
 await page.route('**/v1/recording-story/upload',async r=>{const req=r.request(),headers=cors(req);if(req.method()==='OPTIONS'){await r.fulfill({status:204,headers});return}uploads++;expect(req.headers()['content-type']).toBe('video/mp4');await gate;const expiresAt=Date.now()+900000;await r.fulfill({json:{url:new URL(req.url()).origin+'/v1/recording-story/media/'+expiresAt+'-0123456789abcdef0123456789abcdef.mp4',expiresAt},headers})});
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});await page.waitForTimeout(1100);await page.getByRole('button',{name:'Остановить',exact:true}).click();
 const story=page.getByRole('button',{name:'Опубликовать в Stories'});await expect(story).toHaveAttribute('aria-disabled','true');await story.click({force:true});const premiumHint=page.locator('#recording-story-premium-hint');await expect(premiumHint).toBeVisible();await expect(premiumHint).toHaveText('Функция доступна подписчикам Telegram Premium');const premiumLink=premiumHint.getByRole('link',{name:'Telegram Premium',exact:true});await expect(premiumLink).toHaveAttribute('href','tg://premium_offer');await expect(premiumLink).toBeVisible();expect([uploads,links]).toEqual([0,0]);await expect(page.getByRole('button',{name:'Сохранить видео'})).toBeEnabled();await expect(page.getByRole('button',{name:'Поделиться',exact:true})).toBeEnabled();
 // Simulate a new SDK entitlement snapshot before dismissing the bubble and retrying.
 await page.evaluate(()=>{Reflect.get(window,'Telegram').WebApp.initDataUnsafe.user.is_premium=true});await page.getByRole('button',{name:'Закрыть подсказку'}).click();await expect(story).toBeEnabled();await story.click();
 try{await expect.poll(()=>[uploads,links]).toEqual([1,1]);await expect(page.locator('.recording-story-waiting-line')).toBeVisible();await expect(page.getByRole('progressbar')).toBeVisible();await expect(page.getByRole('button',{name:'Сохранить видео'})).toBeEnabled();await expect(page.getByRole('button',{name:'Поделиться',exact:true})).toBeEnabled();await expect(page.getByRole('button',{name:'Отменить передачу'})).toBeEnabled();await expect(page.getByLabel('Записанное видео')).toBeVisible();}finally{unblock()}
 await expect(page.getByText('Не удалось подготовить Stories. Повторите попытку или сохраните видео.')).toBeVisible();await story.click();await expect(page.getByText('Открываем Stories в Telegram…',{exact:true})).toBeVisible();await expect(page.locator('.recording-story-waiting-line')).toBeVisible();await expect(page.getByRole('progressbar')).toHaveCount(0);await expect(page.getByRole('button',{name:'Сохранить видео'})).toBeEnabled();await expect(page.getByRole('button',{name:'Поделиться',exact:true})).toBeEnabled();expect(uploads).toBe(1);expect(links).toBe(1);expect(await page.evaluate(()=>Reflect.get(window,'__recordStoryCalls').length)).toBe(2);const nativeStory=await page.evaluate(()=>Reflect.get(window,'__recordStoryCalls').at(-1).params);expect(nativeStory).toEqual({text:"🎤 Твой голос. Твоя сцена!\n\nЛюбимые песни в караоке прямо в Telegram. Меняй тональность и темп, пой под синхронный текст, записывай видео и делись выступлениями.\n\nПопробуй и спой по-своему! 🎶",widget_link:{url:'https://t.me/anyminusbot?startapp=sh1_0123456789abcdef0123456789abcdef_t_101',name:'Спеть караоке'}});
 });


test('native Mini App video sharing prepares a video message for user confirmation without Premium or system file share',async({page})=>{
 await mockApi(page,'accepted');await page.addInitScript(()=>{Object.defineProperty(navigator,'platform',{configurable:true,value:'iPhone'});const sdk=Reflect.get(window,'Telegram').WebApp;sdk.initDataUnsafe={user:{id:42,is_premium:false}};sdk.isVersionAtLeast=()=>true;sdk.shareMessage=(id:string,done:(sent:boolean)=>void)=>{Reflect.set(window,'__videoMessage',id);done(true)};Object.defineProperty(navigator,'share',{configurable:true,value:()=>{throw Error('unexpected OS file share')}})});
 let prepared=0,reported=0;const cors=(req:import('@playwright/test').Request)=>({'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET, POST, OPTIONS'});
 // Use the same real iOS MP4 recording path as the successful personal Stories scenario.
 // Linux headless Chromium cannot transcode WebM to AVC/AAC; that codec boundary is not a Telegram share contract.
 await page.route('**/v1/recording-story/access',async r=>{const headers=cors(r.request());if(r.request().method()==='OPTIONS')await r.fulfill({status:204,headers});else await r.fulfill({json:{admin:false},headers})});
 await page.route('**/v1/analytics/events',async r=>{const headers=cors(r.request());if(r.request().method()==='OPTIONS')await r.fulfill({status:204,headers});else await r.fulfill({json:{accepted:true},headers})});
 await page.route(/^https:\/\/[^/]+\/v1\/recording-share\/prepare\?/,async r=>{const req=r.request(),headers=cors(req);if(req.method()==='OPTIONS'){await r.fulfill({status:204,headers});return}prepared++;const u=new URL(req.url());expect(u.searchParams.get('trackId')).toBe('101');expect(u.searchParams.get('locale')).toBe('ru');expect(req.headers()['content-type']).toBe('video/mp4');expect(req.headers().authorization).toBe('Bearer test-telegram-only');await r.fulfill({json:{code:'0123456789abcdef0123456789abcdef',url:'https://t.me/anyminusbot?startapp=sh1_0123456789abcdef0123456789abcdef_t_101',messageId:'video-fixture',expiresAt:Math.floor(Date.now()/1000)+600},headers})});
 await page.route('**/v1/share/result',async r=>{const headers=cors(r.request());if(r.request().method()==='OPTIONS'){await r.fulfill({status:204,headers});return}reported++;expect(r.request().postDataJSON().kind).toBe('sent');await r.fulfill({json:{accepted:true},headers})});
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});await page.waitForTimeout(1100);await page.getByRole('button',{name:'Остановить',exact:true}).click();const share=page.getByRole('button',{name:'Поделиться',exact:true});await expect(share).toBeEnabled();expect(prepared).toBe(0);const videoType=await page.getByLabel('Записанное видео').evaluate(async element=>{const video=element as HTMLVideoElement;return (await (await fetch(video.currentSrc||video.src)).blob()).type});expect(videoType).toBe('video/mp4');await share.click();await expect.poll(async()=>({prepared,reported,confirmation:await page.evaluate(()=>Reflect.get(window,'__videoMessage')??null),status:await page.locator('.recording-result-status').allTextContents()}),{timeout:15000,message:'Native video preparation and confirmed callback; report visible status on failure'}).toMatchObject({prepared:1,reported:1,confirmation:'video-fixture'});await expect(page.getByText('Видео отправлено.',{exact:true})).toBeVisible();expect(await page.evaluate(()=>Reflect.get(window,'__videoMessage'))).toBe('video-fixture');await expect(page.getByRole('button',{name:'Сохранить видео'})).toBeEnabled();
 // A real upstream rejection must expose only its safe diagnostic code and keep the original available.
 await page.route(/^https:\/\/[^/]+\/v1\/recording-share\/prepare\?/,async r=>{const headers=cors(r.request());if(r.request().method()==='OPTIONS'){await r.fulfill({status:204,headers});return}await r.fulfill({status:503,json:{error:'telegram_media_unavailable'},headers})});
 await share.click();await expect(page.locator('.recording-result-status').filter({hasText:'(telegram_media_unavailable)'})).toBeVisible({timeout:15000});await expect(page.getByRole('button',{name:'Сохранить видео'})).toBeEnabled();expect(reported).toBe(1);
});

test('compact camera uses one visible lyric layer without relational CSS selectors',async({page})=>{
 await page.setViewportSize({width:320,height:568});
 await mockApi(page);
 await page.goto('/');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Записать видео/}).click();
 await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 const player=page.locator('.karaoke-screen'),camera=page.getByLabel('Предпросмотр камеры'),live=page.locator('canvas.fullscreen-video-display'),exportCanvas=page.locator('canvas.video-overlay'),header=page.locator('.karaoke-header');
 await expect(player).toHaveClass(/karaoke-capture-active/);
 await expect(camera).toBeVisible();
 // Emulate old WebKit dropping entire rules whose selector contains :has().
 // Only touch same-origin CSS; the app uses local Vite assets.
 const removed=await page.evaluate(()=>{
  let count=0;
  function strip(group:CSSStyleSheet|CSSGroupingRule){
   for(let i=group.cssRules.length-1;i>=0;i--){
    const rule=group.cssRules[i];
    if(rule instanceof CSSStyleRule&&rule.selectorText.includes(':has(')){group.deleteRule(i);count++;}
    else if(rule instanceof CSSGroupingRule)strip(rule);
   }
  }
  for(const sheet of Array.from(document.styleSheets)){try{strip(sheet);}catch{/* cross-origin styles */}}
  const root=document.documentElement;root.setAttribute('data-telegram-fullscreen','');root.style.setProperty('--am-tg-safe-top','20px');root.style.setProperty('--am-tg-content-top','44px');
  return count;
 });
 expect(removed).toBeGreaterThan(0);
 async function layers(){
  await expect(page.locator('.karaoke-lyrics')).toBeHidden();
  await expect(exportCanvas).toHaveCSS('visibility','hidden');
  await expect(exportCanvas).toHaveCSS('opacity','0');
  await expect(live).toBeVisible();
  const a=(await camera.boundingBox())!,b=(await live.boundingBox())!;
  expect(a.width).toBeGreaterThan(310);
  expect(a.width/a.height).toBeCloseTo(9/16,2);
  for(const key of ['x','y','width','height'] as const)expect(b[key]).toBeCloseTo(a[key],0);
 }
 await layers();
 await expect.poll(async()=>(await header.boundingBox())!.y).toBeCloseTo(68,0);
 // A notched phone must still reserve the full native strip.
 await page.evaluate(()=>{const root=document.documentElement;root.style.setProperty('--am-tg-safe-top','54px');root.style.setProperty('--am-tg-content-top','48px')});
 await expect.poll(async()=>(await header.boundingBox())!.y).toBeCloseTo(106,0);
 await page.evaluate(()=>{const root=document.documentElement;root.style.setProperty('--am-tg-safe-top','20px');root.style.setProperty('--am-tg-content-top','44px')});
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();
 await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});
 await layers();
 await page.waitForTimeout(1100);
 await page.getByRole('button',{name:'Остановить',exact:true}).click();
 const save=page.getByRole('link',{name:'Сохранить видео'});
 await expect(save).toBeVisible();
 expect(await page.evaluate(async href=>(await (await fetch(href!)).blob()).size,await save.getAttribute('href'))).toBeGreaterThan(1000);
 await expect(player).not.toHaveClass(/karaoke-capture-active/);
});

test('Windows Telegram saves the original WebM with explicit native-download consent and never opens OS Share',async({page})=>{
 await mockApi(page,'accepted');
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'platform',{configurable:true,value:'Win32'});
  Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36'});
  Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined});
  Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
  Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{Reflect.set(window,'__unexpectedOSShare',true)}});
  const sdk=Reflect.get(window,'Telegram').WebApp;sdk.platform='tdesktop';sdk.isVersionAtLeast=()=>true;
  sdk.downloadFile=(params:unknown,done:(ok:boolean)=>void)=>{Reflect.set(window,'__nativeDownload',params);done(true)};
  const supports=MediaRecorder.isTypeSupported.bind(MediaRecorder);Reflect.set(window,'__desktopCodecAttempts',[]);
  MediaRecorder.isTypeSupported=(type:string)=>{if(type.startsWith('video/')){(Reflect.get(window,'__desktopCodecAttempts') as string[]).push(type);if(type.startsWith('video/mp4'))return false}return supports(type)};
 });
 let uploads=0,uploaded:Buffer|null=null;const cors=(req:import('@playwright/test').Request)=>({'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET, POST, OPTIONS'});
 await page.route('**/v1/recording-story/access',async r=>{const headers=cors(r.request());if(r.request().method()==='OPTIONS')await r.fulfill({status:204,headers});else await r.fulfill({json:{admin:false},headers})});
 await page.route('**/v1/recording-story/download',async r=>{const req=r.request(),headers=cors(req);if(req.method()==='OPTIONS'){await r.fulfill({status:204,headers});return}uploads++;expect(req.headers()['content-type']).toBe('video/webm');expect(req.headers().authorization).toBe('Bearer test-telegram-only');uploaded=req.postDataBuffer();const expiresAt=Date.now()+900000;await r.fulfill({json:{url:new URL(req.url()).origin+'/v1/recording-story/media/'+expiresAt+'-0123456789abcdef0123456789abcdef-download.webm',expiresAt},headers})});
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});await page.waitForTimeout(1200);await page.getByRole('button',{name:'Остановить',exact:true}).click();
 const preview=page.getByLabel('Записанное видео'),save=page.getByRole('button',{name:'Сохранить видео',exact:true});
 await expect(save).toBeEnabled();
 const original=await preview.evaluate(async el=>Array.from(new Uint8Array(await (await fetch((el as HTMLVideoElement).src)).arrayBuffer())));
 expect((await page.evaluate(()=>Reflect.get(window,'__desktopCodecAttempts') as string[])).find(type=>type.startsWith('video/'))).toMatch(/^video\/mp4/);
 await save.click();const consent=page.getByRole('dialog',{name:'Сохранить видео',exact:true});await expect(consent).toBeVisible();expect(uploads).toBe(0);
 await consent.getByRole('button',{name:'Отмена',exact:true}).click();await expect(consent).toHaveCount(0);expect(uploads).toBe(0);
 await save.click();await consent.getByRole('button',{name:'Сохранить',exact:true}).click();
 await expect.poll(()=>uploads).toBe(1);await expect(page.getByText('Запрошено скачивание видео. Проверьте папку загрузок.')).toBeVisible();
 expect(uploaded).toEqual(Buffer.from(original));expect(await page.evaluate(()=>Reflect.get(window,'__nativeDownload'))).toMatchObject({url:expect.stringMatching(/-download\.webm$/),file_name:expect.stringMatching(/\.webm$/)});expect(await page.evaluate(()=>Reflect.get(window,'__unexpectedOSShare'))).toBeFalsy();await expect(preview).toBeVisible();await expect(save).toBeEnabled();
 // A genuine local picker takes precedence over OS share and avoids upload.
 await page.evaluate(()=>{Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:async(options:{suggestedName:string})=>({createWritable:async()=>({write:async(file:File)=>{Reflect.set(window,'__pickedRecording',{name:options.suggestedName,bytes:Array.from(new Uint8Array(await file.arrayBuffer()))})},close:async()=>{}})})})});
 await save.click();await expect.poll(async()=>await page.evaluate(()=>Reflect.get(window,'__pickedRecording')?.name)).toMatch(/\.webm$/);await expect(save).toBeEnabled();
 expect(await page.evaluate(()=>Reflect.get(window,'__pickedRecording')?.bytes)).toEqual(original);expect(uploads).toBe(1);expect(await page.evaluate(()=>Reflect.get(window,'__unexpectedOSShare'))).toBeFalsy();
 // Cancellation never starts a server transfer; sandbox rejection offers consent.
 await page.evaluate(()=>Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:async()=>{throw new DOMException('Cancelled','AbortError')}}));
 await save.click();await expect(save).toBeEnabled();await expect(consent).toHaveCount(0);expect(uploads).toBe(1);
 await page.evaluate(()=>Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:async()=>{throw new DOMException('Blocked','SecurityError')}}));
 await save.click();await expect(consent).toBeVisible();await consent.getByRole('button',{name:'Отмена',exact:true}).click();expect(uploads).toBe(1);

});

test('Windows Telegram remuxes AVC/Opus to AVC/AAC, shares and reuses the same prepared video for Stories',async({page})=>{
 // Synthetic 0.3s black/silent 16x32 MP4 generated by FFmpeg/libx264/libopus, not a user recording.
 const fixture=Buffer.from('AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAVsbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAASwAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAmF0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAASwAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAABAAAAAgAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAEsAAAAAAABAAAAAAHZbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAoAAAADABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABhG1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAURzdGJsAAAAuHN0c2QAAAAAAAAAAQAAAKhhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAABAAIABIAAAASAAAAAAAAAABFUxhdmM2MS4xOS4xMDEgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAALmF2Y0MBQsAK/+EAFmdCwArZFbARAAADAAEAAAMAFA8SJkgBAAVoy4PLIAAAABBwYXNwAAAAAQAAAAEAAAAUYnRydAAAAAAAAAOKAAAAAAAAABhzdHRzAAAAAAAAAAEAAAADAAAEAAAAABRzdHNzAAAAAAAAAAEAAAABAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAABAAAAAQAAACBzdHN6AAAAAAAAAAAAAAADAAAADwAAAAkAAAAKAAAAHHN0Y28AAAAAAAAAAwAABZ8AAAW9AAAF1QAAAjZ0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAACAAAAAAAAASwAAAAAAAAAAAAAAAEBAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAEsAAABOAABAAAAAAGubWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAC7gAAAOXhVxAAAAAAALWhkbHIAAAAAAAAAAHNvdW4AAAAAAAAAAAAAAABTb3VuZEhhbmRsZXIAAAABWW1pbmYAAAAQc21oZAAAAAAAAAAAAAAAJGRpbmYAAAAcZHJlZgAAAAAAAAABAAAADHVybCAAAAABAAABHXN0YmwAAABbc3RzZAAAAAAAAAABAAAAS09wdXMAAAAAAAAAAQAAAAAAAAAAAAIAEAAAAAC7gAAAAAAAE2RPcHMAAgE4AAC7gAAAAAAAABRidHJ0AAAAAAABdwAAAATkAAAAIHN0dHMAAAAAAAAAAgAAAA8AAAPAAAAAAQAAATgAAAAoc3RzYwAAAAAAAAACAAAAAQAAAAEAAAABAAAAAgAAAAUAAAABAAAAFHN0c3oAAAAAAAAAAwAAABAAAAAgc3RjbwAAAAAAAAAEAAAFnAAABa4AAAXGAAAF3wAAABpzZ3BkAQAAAHJvbGwAAAACAAAAAf/8AAAAJHNiZ3AAAAAAcm9sbAAAAAIAAAAEAAAAAAAAAAwAAAABAAAAYXVkdGEAAABZbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAbWRpcmFwcGwAAAAAAAAAAAAAAAAsaWxzdAAAACSpdG9vAAAAHGRhdGEAAAABAAAAAExhdmY2MS43LjEwMwAAAAhmcmVlAAAAWm1kYXT8//4AAAALZYiED/JigADD7Xj8//78//78//78//78//4AAAAFQZo4He78//78//78//78//78//4AAAAGQZpUBvuA/P/+/P/+/P/+/P/+/P/+','base64');
 await mockApi(page,'accepted');
 await page.addInitScript(bytes=>{
  Object.defineProperty(navigator,'platform',{configurable:true,value:'Win32'});
  Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36'});
  const sdk=Reflect.get(window,'Telegram').WebApp;sdk.platform='tdesktop';sdk.isVersionAtLeast=()=>true;sdk.initDataUnsafe={user:{id:42,is_premium:true}};
  sdk.shareMessage=(id:string,done:(ok:boolean)=>void)=>{Reflect.set(window,'__desktopShareMessage',id);done(true)};
  sdk.shareToStory=(url:string,params:unknown)=>Reflect.set(window,'__desktopStory',{url,params});
  Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{Reflect.set(window,'__unexpectedOSShare',true)}});
  // The actual recording lifecycle stays in place. Replace only the final
  // video bytes with a known codec fixture, independent of Linux encoder availability.
  const descriptor=Object.getOwnPropertyDescriptor(MediaRecorder.prototype,'ondataavailable')!;
  Object.defineProperty(MediaRecorder.prototype,'ondataavailable',{configurable:true,get:descriptor.get,set(this:MediaRecorder,handler:((e:BlobEvent)=>void)|null){
   if(!handler||!this.stream.getVideoTracks().length){descriptor.set!.call(this,handler);return}
   let emitted=false;descriptor.set!.call(this,(e:BlobEvent)=>{if(!emitted&&e.data.size){emitted=true;handler.call(this,new BlobEvent('dataavailable',{data:new Blob([new Uint8Array(bytes)],{type:'video/mp4'})}))}});
  }});
 },Array.from(fixture));
 const cors=(req:import('@playwright/test').Request)=>({'Access-Control-Allow-Origin':req.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET, POST, OPTIONS'});
 let chat:Buffer|null=null,story:Buffer|null=null;
 const {Input,BlobSource,ALL_FORMATS,EncodedPacketSink}=await import('mediabunny');
 async function validate(body:Buffer|null){
  expect(body).not.toBeNull();const input=new Input({source:new BlobSource(new Blob([new Uint8Array(body!)])),formats:ALL_FORMATS});
  const source=new Input({source:new BlobSource(new Blob([new Uint8Array(fixture)])),formats:ALL_FORMATS});
  try{
   const video=await input.getPrimaryVideoTrack(),audio=await input.getPrimaryAudioTrack(),sourceVideo=await source.getPrimaryVideoTrack();
   expect(await video?.getCodec()).toBe('avc');expect(await audio?.getCodec()).toBe('aac');
   expect(Math.abs(await input.computeDuration()-.3)).toBeLessThan(.25);
   const packet=await new EncodedPacketSink(video!).getFirstPacket(),original=await new EncodedPacketSink(sourceVideo!).getFirstPacket();
   expect(packet?.data).toEqual(original?.data);
  }finally{input.dispose();source.dispose()}
 }
 await page.route('**/v1/recording-story/access',async r=>{const headers=cors(r.request());if(r.request().method()==='OPTIONS')await r.fulfill({status:204,headers});else await r.fulfill({json:{admin:false},headers})});
 await page.route('**/v1/share/result',async r=>{const headers=cors(r.request());if(r.request().method()==='OPTIONS')await r.fulfill({status:204,headers});else await r.fulfill({json:{accepted:true},headers})});
 await page.route('**/v1/share/prepare',async r=>{const headers=cors(r.request());if(r.request().method()==='OPTIONS')await r.fulfill({status:204,headers});else await r.fulfill({json:{code:'0123456789abcdef0123456789abcdef',url:'https://t.me/anyminusbot?startapp=sh1_0123456789abcdef0123456789abcdef_t_101'},headers})});
 await page.route(/^https:\/\/[^/]+\/v1\/recording-share\/prepare\?/,async r=>{const req=r.request(),headers=cors(req);if(req.method()==='OPTIONS'){await r.fulfill({status:204,headers});return}expect(req.headers()['content-type']).toBe('video/mp4');expect(req.headers().authorization).toBe('Bearer test-telegram-only');chat=req.postDataBuffer();await validate(chat);await r.fulfill({json:{code:'0123456789abcdef0123456789abcdef',url:'https://t.me/anyminusbot?startapp=sh1_0123456789abcdef0123456789abcdef_t_101',messageId:'desktop-video-fixture',expiresAt:Math.floor(Date.now()/1000)+600},headers})});
 await page.route('**/v1/recording-story/upload',async r=>{const req=r.request(),headers=cors(req);if(req.method()==='OPTIONS'){await r.fulfill({status:204,headers});return}expect(req.headers()['content-type']).toBe('video/mp4');story=req.postDataBuffer();expect(story).toEqual(chat);const expiresAt=Date.now()+900000;await r.fulfill({json:{url:new URL(req.url()).origin+'/v1/recording-story/media/'+expiresAt+'-0123456789abcdef0123456789abcdef.mp4',expiresAt},headers})});
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 await page.getByRole('button',{name:'Начать запись',exact:true}).click();await expect(page.getByRole('timer').filter({hasText:/^REC \d+:\d{2}$/})).toBeVisible({timeout:20000});await page.waitForTimeout(1200);await page.getByRole('button',{name:'Остановить',exact:true}).click();
 const preview=page.getByLabel('Записанное видео');await expect(preview).toBeVisible();
 await page.getByRole('button',{name:'Поделиться',exact:true}).click();await expect(page.getByText('Видео отправлено.',{exact:true})).toBeVisible({timeout:25000});expect(chat).not.toBeNull();expect(await page.evaluate(()=>Reflect.get(window,'__desktopShareMessage'))).toBe('desktop-video-fixture');
 await page.getByRole('button',{name:'Опубликовать в Stories'}).click();await expect(page.getByText('Открываем Stories в Telegram…',{exact:true})).toBeVisible({timeout:15000});expect(story).toEqual(chat);expect(await page.evaluate(()=>Reflect.get(window,'__desktopStory'))).toBeTruthy();
 const unchanged=await preview.evaluate(async el=>Array.from(new Uint8Array(await (await fetch((el as HTMLVideoElement).src)).arrayBuffer())));
 expect(Buffer.from(unchanged)).toEqual(fixture);expect(await page.evaluate(()=>Reflect.get(window,'__unexpectedOSShare'))).toBeFalsy();
});
