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


test('replaces obsolete experiments and persists new device-local modes',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('anyminus:carplay-hifi-device-v1','true'));
 await mockApi(page);await page.goto('/#/profile');
 const select=page.getByRole('combobox',{name:'Режим аудиовыхода',exact:true});
 await expect(select.locator('option[value="carplay-hifi"],option[value="carplay-native"]')).toHaveCount(0);
 for(const mode of ['carplay-native-close','carplay-native-44','carplay-session-reset','carplay-web-44','carplay-buffer','carplay-aac-48','carplay-aac-44']){
  await select.selectOption(mode);await expect(select).toHaveValue(mode);
 }
 await page.reload();await expect(select).toHaveValue('carplay-aac-44');
 await select.selectOption('standard');await expect(select).toHaveValue('standard');
 expect(await page.evaluate(()=>localStorage.getItem('anyminus:carplay-experiment-device-v2'))).toBeNull();
});
test('44.1 kHz Web Audio keeps musical session',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('anyminus:carplay-experiment-device-v2','carplay-web-44');const session={type:'auto'};Object.defineProperty(navigator,'audioSession',{configurable:true,value:session});const contexts:AudioContext[]=[];const orig=AudioContext.prototype.createGain;AudioContext.prototype.createGain=function(){if(!contexts.includes(this))contexts.push(this);return orig.call(this)};Reflect.set(window,'__test441',{contexts,session});});
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>{const x=Reflect.get(window,'__test441');return x.session.type==='playback'&&x.contexts.some((c:AudioContext)=>c.sampleRate===44100&&c.state==='running')})).toBe(true);
});
test('CarPlay Native uses ordinary local PCM audio with a closed Web Audio context',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('anyminus:carplay-experiment-device-v2','carplay-native-close');const session={type:'auto'};Object.defineProperty(navigator,'audioSession',{configurable:true,value:session});Reflect.set(window,'__nativeSession',session);
  const contexts:AudioContext[]=[];const orig=AudioContext.prototype.createGain;AudioContext.prototype.createGain=function(){if(!contexts.includes(this))contexts.push(this);return orig.call(this)};Reflect.set(window,'__nativeContexts',contexts);
 });
 const api=await mockApi(page);await page.goto('/#/profile');await expect(page.getByRole('combobox',{name:'Режим аудиовыхода',exact:true})).toHaveValue('carplay-native-close');
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible({timeout:15000});
 const audio=page.locator('audio[data-native-mix]');await expect(audio).toHaveCount(1);
 const inspect=()=>audio.evaluate(async el=>{const a=el as HTMLAudioElement;const blob=await (await fetch(a.src)).blob();const h=new DataView(await blob.slice(0,44).arrayBuffer());return {src:a.src,channels:h.getUint16(22,true),rate:h.getUint32(24,true),playbackRate:a.playbackRate,preservesPitch:a.preservesPitch,stream:!!a.srcObject}});
 const initial=await inspect();expect(initial.channels).toBe(2);expect(initial.stream).toBe(false);expect(initial.src).toMatch(/^blob:/);
 expect(await page.evaluate(()=>Reflect.get(window,'__nativeSession').type)).toBe('playback');expect(await page.evaluate(()=>Reflect.get(window,'__nativeContexts').every((c:AudioContext)=>c.state==='closed'))).toBe(true);
 await page.getByRole('button',{name:'Пауза',exact:true}).click();
 await page.getByRole('button',{name:'Приглушить: Голос артиста'}).click();await expect.poll(async()=>(await inspect()).src,{timeout:10000}).not.toBe(initial.src);
 await page.getByRole('button',{name:'Повысить тональность',exact:true}).click();await expect.poll(async()=>(await inspect()).rate).toBeGreaterThan(initial.rate);
 await expect.poll(async()=>{const v=await inspect();return v.playbackRate*v.rate/initial.rate}).toBeCloseTo(1,4);
 await page.getByRole('button',{name:'Увеличить скорость',exact:true}).click();await expect.poll(async()=>{const v=await inspect();return v.playbackRate*v.rate/initial.rate}).toBeCloseTo(1.1,4);
 await page.getByRole('button',{name:'Понизить тональность',exact:true}).click();await expect.poll(async()=>{const v=await inspect();return v.playbackRate*v.rate/initial.rate}).toBeCloseTo(1.1,4);
 expect((await inspect()).preservesPitch).toBe(true);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});

test('opt-in route calibration asks for confirmation and stores only local diagnostic fields',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('anyminus:route-diagnostics-enabled-v1','true');Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{configurable:true,value:async()=>[{kind:'audiooutput',label:'CarPlay Private Device',deviceId:'private-device-id',groupId:'private-group-id'}]})});
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 const question=page.getByRole('dialog',{name:'Вы подключены к CarPlay?'});await expect(question).toBeVisible();await question.getByRole('button',{name:'Да',exact:true}).click();await expect(question).toHaveCount(0);
 await page.getByRole('button',{name:'Отметить заикание',exact:true}).click();
 const report=await page.evaluate(()=>localStorage.getItem('anyminus:route-diagnostics-log-v1')||'[]');const entries=JSON.parse(report);
 expect(entries.some((e:any)=>e.kind==='answer'&&e.answer===true)).toBe(true);expect(entries.some((e:any)=>e.kind==='audible-stutter')).toBe(true);
 expect(report).not.toContain('private-device-id');expect(report).not.toContain('CarPlay Private Device');expect(report).not.toContain('private-group-id');
 expect(await page.evaluate(()=>localStorage.getItem('anyminus:carplay-native-device-v1'))).toBeNull();
});

test('auto output asks after sustained high latency and uses compatibility only after confirmation',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('anyminus:audio-output-mode','auto');const session={type:'auto'};Object.defineProperty(navigator,'audioSession',{configurable:true,value:session});Reflect.set(window,'__autoRouteSession',session);
  Object.defineProperty(AudioContext.prototype,'outputLatency',{configurable:true,get:()=>1.614});
  Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{configurable:true,value:async()=>[]});
 });
 const api=await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 const question=page.getByRole('dialog',{name:'Вы подключены к CarPlay?'});
 await expect(question).toHaveCount(0);await expect(question).toBeVisible({timeout:7000});
 expect(await page.evaluate(()=>Reflect.get(window,'__autoRouteSession').type)).toBe('playback');
 await question.getByRole('button',{name:'Да',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__autoRouteSession').type)).toBe('play-and-record');
 await expect(question).toHaveCount(0);expect(api.media).toBe(2);
 expect(await page.evaluate(()=>localStorage.getItem('anyminus:audio-output-mode'))).toBe('auto');
});
