import {test,expect} from '@playwright/test';import {mockApi} from './fixture';
// Worker-scoped browser launch options must be declared at file scope.
test.use({launchOptions:{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']},permissions:['camera','microphone']});
test('audio session is prepared for playback and gain graph emits a nonzero signal',async({page})=>{
 await page.addInitScript(()=>{
 const session={type:'auto'};Object.defineProperty(navigator,'audioSession',{configurable:true,value:session});
 const state={session,contexts:[] as AudioContext[],meters:[] as AnalyserNode[]};
 Object.defineProperty(window,'__audioTest',{value:state});
 const original=AudioContext.prototype.createGain;
 AudioContext.prototype.createGain=function(){const gain=original.call(this);const meter=this.createAnalyser();meter.fftSize=256;gain.connect(meter);state.meters.push(meter);if(!state.contexts.includes(this))state.contexts.push(this);return gain};
 });
 const api=await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 
 expect(await page.evaluate(()=> (window as any).__audioTest.session.type)).toBe('playback');
 
 await expect.poll(()=>page.evaluate(()=>{const t=(window as any).__audioTest;return t.meters.map((m:AnalyserNode)=>{const data=new Float32Array(m.fftSize);m.getFloatTimeDomainData(data);return Math.max(...data.map(Math.abs))}).some((peak:number)=>peak>0.01)}),{intervals:[25,50,100],timeout:1500}).toBe(true);
 await page.getByRole('button',{name:'Приглушить: Музыка'}).click();await page.getByRole('button',{name:'Приглушить: Голос артиста'}).click();await expect(page.getByRole('button',{name:'Звук выключен · Включить музыку'})).toBeVisible();await page.getByRole('button',{name:'Звук выключен · Включить музыку'}).click();await expect(page.getByRole('slider',{name:'Музыка'})).toHaveValue('100');expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});


test.describe('CarPlay Hi-Fi camera transition',()=>{
 test('CarPlay Hi-Fi uses playback session and one mixed MediaStream, then releases it for camera',async({page})=>{
 await page.addInitScript(()=>{
  const session={type:'auto'};Object.defineProperty(navigator,'audioSession',{configurable:true,value:session});
  const native=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  const state={session,cameraCalls:0,monitorAtCamera:-1};Reflect.set(window,'__carplayHiFiTest',state);
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:(c:MediaStreamConstraints)=>{state.cameraCalls++;state.monitorAtCamera=document.querySelectorAll('audio[data-hifi-monitor]').length;return native(c)}});
 });
 const api=await mockApi(page);await page.goto('/#/profile');
 await page.getByRole('combobox',{name:'Режим аудиовыхода',exact:true}).selectOption('carplay-hifi');
 await expect(page.getByRole('combobox',{name:'Режим аудиовыхода',exact:true})).toHaveValue('carplay-hifi');
 await page.reload();await expect(page.getByRole('combobox',{name:'Режим аудиовыхода',exact:true})).toHaveValue('carplay-hifi');
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 const monitor=page.locator('audio[data-hifi-monitor]');await expect(monitor).toHaveCount(1);
 expect(await page.evaluate(()=>Reflect.get(window,'__carplayHiFiTest').session.type)).toBe('playback');
 expect(await monitor.evaluate(e=>{const a=e as HTMLAudioElement;return {tracks:(a.srcObject as MediaStream).getAudioTracks().length,paused:a.paused}})).toEqual({tracks:1,paused:false});
 expect(await page.evaluate(()=>Reflect.get(window,'__carplayHiFiTest').cameraCalls)).toBe(0);
 await page.getByRole('button',{name:'Пауза',exact:true}).click();await page.getByRole('button',{name:'Воспроизвести',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect(monitor).toHaveCount(1);
 await page.getByRole('button',{name:/Записать видео/}).click();await page.getByRole('dialog',{name:'Вы записываетесь в наушниках?'}).getByRole('button',{name:'Нет',exact:true}).click();
 await expect.poll(async()=>await page.getByLabel('Предпросмотр камеры').isVisible()?'preview':(await page.locator('.video-karaoke-error,.karaoke-error').allTextContents()).join(' | ')||'preparing',{timeout:10000}).toBe('preview');await expect(monitor).toHaveCount(0);
 expect(await page.evaluate(()=>Reflect.get(window,'__carplayHiFiTest').monitorAtCamera)).toBe(0);expect(api.media).toBe(2);
 await page.getByRole('button',{name:'Отмена',exact:true}).click();await expect(page.getByLabel('Предпросмотр камеры')).toHaveCount(0);
 await page.getByRole('button',{name:'Воспроизвести',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect(monitor).toHaveCount(1);expect(await page.evaluate(()=>Reflect.get(window,'__carplayHiFiTest').session.type)).toBe('playback');expect(api.media).toBe(2);
 });
});

test('CarPlay Hi-Fi blocked stream falls back to music playback without microphone or additional downloads',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('anyminus:carplay-hifi-device-v1','true');const session={type:'auto'};Object.defineProperty(navigator,'audioSession',{configurable:true,value:session});Reflect.set(window,'__hifiSession',session);
  const native=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(this.dataset.hifiMonitor)return Promise.reject(new DOMException('blocked','NotAllowedError'));return native.call(this)};
 });
 const api=await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await expect(page.getByText('CarPlay Hi-Fi недоступен. Используется обычный вывод.',{exact:true})).toBeVisible();await expect(page.locator('audio[data-hifi-monitor]')).toHaveCount(0);expect(await page.evaluate(()=>Reflect.get(window,'__hifiSession').type)).toBe('playback');expect(api.media).toBe(2);
});
