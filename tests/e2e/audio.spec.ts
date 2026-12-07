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


test('migrates old experiments to one high-quality CarPlay route',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('migration-test')){localStorage.setItem('anyminus:carplay-experiment-device-v2','carplay-aac-44');localStorage.setItem('migration-test','1')}});
 await mockApi(page);await page.goto('/?diagnostics=1#/settings');
 const select=page.getByRole('combobox',{name:'Режим аудиовыхода',exact:true});
 await expect(select).toHaveValue('carplay-native-close');
 await expect(select.locator('option')).toHaveCount(3);await expect(select.locator('option[value="carplay"]')).toHaveCount(0);
 await select.selectOption('standard');await page.reload();await expect(select).toHaveValue('standard');
 expect(await page.evaluate(()=>localStorage.getItem('anyminus:carplay-experiment-device-v2'))).toBeNull();
 await select.selectOption('carplay-native-close');await page.reload();await expect(select).toHaveValue('carplay-native-close');
});
test('CarPlay Native uses ordinary local PCM audio with a closed Web Audio context',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('anyminus:carplay-experiment-device-v2','carplay-native-close');const session={type:'auto'};Object.defineProperty(navigator,'audioSession',{configurable:true,value:session});Reflect.set(window,'__nativeSession',session);
  const contexts:AudioContext[]=[];const orig=AudioContext.prototype.createGain;AudioContext.prototype.createGain=function(){if(!contexts.includes(this))contexts.push(this);return orig.call(this)};Reflect.set(window,'__nativeContexts',contexts);
 });
 const api=await mockApi(page);await page.goto('/?diagnostics=1#/settings');await expect(page.getByRole('combobox',{name:'Режим аудиовыхода',exact:true})).toHaveValue('carplay-native-close');
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible({timeout:15000});
 const audio=page.locator('audio[data-native-mix]');await expect(audio).toHaveCount(1);
 const inspect=()=>audio.evaluate(async el=>{const a=el as HTMLAudioElement;const blob=await (await fetch(a.src)).blob();const h=new DataView(await blob.slice(0,44).arrayBuffer());return {src:a.src,channels:h.getUint16(22,true),rate:h.getUint32(24,true),playbackRate:a.playbackRate,preservesPitch:a.preservesPitch,stream:!!a.srcObject}});
 const initial=await inspect();expect(initial.channels).toBe(2);expect(initial.playbackRate).toBe(1);expect(initial.preservesPitch).toBe(false);expect(initial.stream).toBe(false);expect(initial.src).toMatch(/^blob:/);
 expect(await page.evaluate(()=>Reflect.get(window,'__nativeSession').type)).toBe('playback');expect(await page.evaluate(()=>Reflect.get(window,'__nativeContexts').every((c:AudioContext)=>c.state==='closed'))).toBe(true);
 await page.getByRole('button',{name:'Пауза',exact:true}).click();
 await page.getByRole('button',{name:'Приглушить: Голос артиста'}).click();await expect.poll(async()=>(await inspect()).src,{timeout:10000}).not.toBe(initial.src);
 await page.getByRole('button',{name:'Повысить тональность',exact:true}).click();await expect.poll(async()=>(await inspect()).rate).toBeGreaterThan(initial.rate);
 await expect.poll(async()=>{const v=await inspect();return v.playbackRate*v.rate/initial.rate}).toBeCloseTo(1,4);
 await page.getByRole('button',{name:'Увеличить скорость',exact:true}).click();await expect.poll(async()=>{const v=await inspect();return v.playbackRate*v.rate/initial.rate}).toBeCloseTo(1.1,4);
 await page.getByRole('button',{name:'Понизить тональность',exact:true}).click();await expect.poll(async()=>{const v=await inspect();return v.playbackRate*v.rate/initial.rate}).toBeCloseTo(1.1,4);
 expect((await inspect()).preservesPitch).toBe(true);await page.getByRole('button',{name:'Уменьшить скорость',exact:true}).click();await expect.poll(async()=> (await inspect()).playbackRate).toBe(1);expect((await inspect()).preservesPitch).toBe(false);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});

test('CarPlay name activates native music without a question and diagnostics preserve privacy',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('anyminus:route-diagnostics-enabled-v1','true');Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{configurable:true,value:async()=>[{kind:'audiooutput',label:'CarPlay Private Device',deviceId:'private-device-id',groupId:'private-group-id'}]})});
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.locator('audio[data-native-mix]')).toHaveCount(1,{timeout:15000});
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await expect(page.getByRole('dialog',{name:'Вы подключены к CarPlay?'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Отметить заикание',exact:true})).toHaveCount(0);
 const report=await page.evaluate(()=>localStorage.getItem('anyminus:route-diagnostics-log-v1')||'[]');const entries=JSON.parse(report);
 expect(entries.some((e:any)=>e.kind==='auto-route'&&e.answer===true)).toBe(true);
 expect(report).not.toContain('private-device-id');expect(report).not.toContain('CarPlay Private Device');expect(report).not.toContain('private-group-id');
});

test('auto output uses native music after sustained high latency without a question',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('anyminus:audio-output-mode','auto');const session={type:'auto'};Object.defineProperty(navigator,'audioSession',{configurable:true,value:session});Reflect.set(window,'__autoRouteSession',session);
  Object.defineProperty(AudioContext.prototype,'outputLatency',{configurable:true,get:()=>1.614});
  Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{configurable:true,value:async()=>[]});
 });
 const api=await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 const question=page.getByRole('dialog',{name:'Вы подключены к CarPlay?'});
 await expect(question).toHaveCount(0);
 await expect(page.locator('audio[data-native-mix]')).toHaveCount(1,{timeout:15000});
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>Reflect.get(window,'__autoRouteSession').type)).toBe('playback');
 await expect(question).toHaveCount(0);expect(api.media).toBe(2);
 expect(await page.evaluate(()=>localStorage.getItem('anyminus:audio-output-mode'))).toBe('auto');
});

test('auto mode does not expose manual stutter button with hidden route and normal clock',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('anyminus:audio-output-mode','auto');const session={type:'auto'};Object.defineProperty(navigator,'audioSession',{configurable:true,value:session});Reflect.set(window,'__stutterSession',session);Object.defineProperty(AudioContext.prototype,'outputLatency',{configurable:true,get:()=>.015});Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{configurable:true,value:async()=>[]});});
 const api=await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect(page.locator('audio[data-native-mix]')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Отметить заикание',exact:true})).toHaveCount(0);
 await expect(page.locator('audio[data-native-mix]')).toHaveCount(0);await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>Reflect.get(window,'__stutterSession').type)).toBe('playback');expect(api.media).toBe(2);
});
test('legacy low-quality CarPlay preference migrates to high quality',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('anyminus:audio-output-mode','carplay'));
 await mockApi(page);await page.goto('/?diagnostics=1#/settings');await expect(page.getByRole('combobox',{name:'Режим аудиовыхода',exact:true})).toHaveValue('carplay-native-close');
});

test('original karaoke bypasses DSP at zero pitch and normal speed, including after changing both controls',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('anyminus:audio-output-mode','standard');
  const edges=new Map<AudioNode,Set<AudioNode>>(),sources:AudioBufferSourceNode[]=[];
  const connect=AudioNode.prototype.connect,disconnect=AudioNode.prototype.disconnect,start=AudioBufferSourceNode.prototype.start;
  AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(connect,this,args);if(args[0] instanceof AudioNode){if(!edges.has(this))edges.set(this,new Set());edges.get(this)!.add(args[0])}return result} as typeof connect;
  AudioNode.prototype.disconnect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(disconnect,this,args);if(args.length===0)edges.delete(this);else if(args[0] instanceof AudioNode)edges.get(this)?.delete(args[0]);return result} as typeof disconnect;
  AudioBufferSourceNode.prototype.start=function(this:AudioBufferSourceNode,...args:Parameters<AudioBufferSourceNode['start']>){sources.push(this);return Reflect.apply(start,this,args)};
  Reflect.set(window,'__dryGraph',()=>sources.slice(-2).map(source=>{
   const paths:string[][]=[];function visit(node:AudioNode,path:string[],seen:Set<AudioNode>){if(seen.has(node))return;const next=[...path,node.constructor.name];if(node===node.context.destination){paths.push(next);return}const visited=new Set(seen).add(node);for(const child of edges.get(node)??[])visit(child,next,visited)}
   visit(source,[],new Set());return {rate:source.playbackRate.value,paths};
  }));
 });
 const api=await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();const pause=page.getByRole('button',{name:'Пауза',exact:true});await expect(pause).toBeVisible();
 const graph=()=>page.evaluate(()=>Reflect.get(window,'__dryGraph')() as {rate:number;paths:string[][]}[]);
 const dry=[{rate:1,paths:[['AudioBufferSourceNode','GainNode','GainNode','AudioDestinationNode']]},{rate:1,paths:[['AudioBufferSourceNode','GainNode','GainNode','AudioDestinationNode']]}];
 await expect.poll(graph).toEqual(dry);
 const pitchUp=page.getByRole('button',{name:'Повысить тональность',exact:true}),pitchDown=page.getByRole('button',{name:'Понизить тональность',exact:true}),speedUp=page.getByRole('button',{name:'Увеличить скорость',exact:true}),speedDown=page.getByRole('button',{name:'Уменьшить скорость',exact:true});
 await pitchUp.click();await expect(page.getByLabel('Тональность в полутонах')).toHaveText('+1');await expect.poll(async()=> (await graph()).every(s=>s.paths.some(p=>p.includes('AudioWorkletNode')))).toBe(true);
 await pitchDown.click();await expect(page.getByLabel('Тональность в полутонах')).toHaveText('0');await expect.poll(graph).toEqual(dry);await expect(pause).toBeVisible();
 await speedUp.click();await expect(page.getByLabel('Скорость воспроизведения')).toHaveText('1.1×');
 await pitchUp.click();await expect(page.getByLabel('Тональность в полутонах')).toHaveText('+1');
 await speedDown.click();await expect(page.getByLabel('Скорость воспроизведения')).toHaveText('1.0×');await expect.poll(async()=> (await graph()).every(s=>s.paths.some(p=>p.includes('AudioWorkletNode')))).toBe(true);
 await pause.click();await pitchDown.click();await expect(page.getByLabel('Тональность в полутонах')).toHaveText('0');await page.getByRole('button',{name:'Воспроизвести',exact:true}).click();await expect(pause).toBeVisible();await expect.poll(graph).toEqual(dry);
 await speedUp.click();await expect(page.getByLabel('Скорость воспроизведения')).toHaveText('1.1×');await speedDown.click();await expect(page.getByLabel('Скорость воспроизведения')).toHaveText('1.0×');await expect.poll(graph).toEqual(dry);expect(api.media).toBe(2);
});

test('auto switches to native on a latency change during an already playing song',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('anyminus:audio-output-mode','auto');
  Reflect.set(window,'__liveOutputLatency',.015);
  Object.defineProperty(AudioContext.prototype,'outputLatency',{configurable:true,get:()=>Reflect.get(window,'__liveOutputLatency')});
  Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{configurable:true,value:async()=>[]});
 });
 const api=await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await expect(page.locator('audio[data-native-mix]')).toHaveCount(0);
 await page.waitForTimeout(700);
 await page.evaluate(()=>Reflect.set(window,'__liveOutputLatency',1.614));
 const native=page.locator('audio[data-native-mix]');
 await expect(native).toHaveCount(1,{timeout:3000});
 await expect.poll(()=>native.evaluate(el=>{const a=el as HTMLAudioElement;return !a.paused&&a.currentTime>.2}),{timeout:5000}).toBe(true);
 expect(api.media).toBe(2);expect(await page.evaluate(()=>localStorage.getItem('anyminus:audio-output-mode'))).toBe('auto');
});

test('automatic CarPlay handoff retries a transient native play rejection without another tap',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('anyminus:audio-output-mode','auto');
  Reflect.set(window,'__handoffLatency',.015);Reflect.set(window,'__nativeStarts',0);
  Object.defineProperty(AudioContext.prototype,'outputLatency',{configurable:true,get:()=>Reflect.get(window,'__handoffLatency')});
  Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{configurable:true,value:async()=>[]});
  const play=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(){
   if(this.dataset.nativeMix){const count=Number(Reflect.get(window,'__nativeStarts'))+1;Reflect.set(window,'__nativeStarts',count);if(count===1)return Promise.reject(new DOMException('route settling','AbortError'))}
   return play.call(this);
  };
 });
 const api=await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 const pause=page.getByRole('button',{name:'Пауза',exact:true});await expect(pause).toBeEnabled();
 await page.waitForTimeout(750);await page.evaluate(()=>Reflect.set(window,'__handoffLatency',1.614));
 const native=page.locator('audio[data-native-mix]');await expect(native).toHaveCount(1,{timeout:3000});
 await expect.poll(()=>native.evaluate(el=>{const a=el as HTMLAudioElement;return !a.paused&&a.currentTime>.5}),{timeout:5000}).toBe(true);
 await expect(pause).toBeEnabled();expect(await page.evaluate(()=>Reflect.get(window,'__nativeStarts'))).toBe(2);expect(api.media).toBe(2);
});
test('native autoplay rejection retains the prepared mix for a single explicit Play gesture',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('anyminus:audio-output-mode','auto');
  Reflect.set(window,'__handoffLatency',.015);Reflect.set(window,'__nativeStarts',0);
  Object.defineProperty(AudioContext.prototype,'outputLatency',{configurable:true,get:()=>Reflect.get(window,'__handoffLatency')});
  Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{configurable:true,value:async()=>[]});
  const play=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(){
   if(this.dataset.nativeMix){const count=Number(Reflect.get(window,'__nativeStarts'))+1;Reflect.set(window,'__nativeStarts',count);if(count===1)return Promise.reject(new DOMException('gesture required','NotAllowedError'))}
   return play.call(this);
  };
 });
 const api=await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeEnabled();await page.waitForTimeout(750);
 await page.evaluate(()=>Reflect.set(window,'__handoffLatency',1.614));
 const native=page.locator('audio[data-native-mix]');await expect(native).toHaveCount(1,{timeout:3000});
 const play=page.getByRole('button',{name:'Воспроизвести',exact:true});await expect(play).toBeEnabled({timeout:5000});
 const url=await native.evaluate(el=>(el as HTMLAudioElement).src);
 expect(await page.evaluate(()=>Reflect.get(window,'__nativeStarts'))).toBe(1);
 await play.click();await expect.poll(()=>native.evaluate(el=>{const a=el as HTMLAudioElement;return !a.paused&&a.currentTime>.5}),{timeout:5000}).toBe(true);
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeEnabled();expect(await native.evaluate(el=>(el as HTMLAudioElement).src)).toBe(url);expect(await page.evaluate(()=>Reflect.get(window,'__nativeStarts'))).toBe(2);expect(api.media).toBe(2);
});

 test('Mini App restores the current karaoke position after a document reload without autoplay',async({page})=>{
 await mockApi(page,'accepted',false,undefined,'supported');await page.goto('/');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 const slider=page.getByRole('slider',{name:'Позиция песни'});
 await expect.poll(async()=>Number(await slider.inputValue())).toBeGreaterThan(.5);
 await page.getByRole('button',{name:'Пауза',exact:true}).click();
 const position=Number(await slider.inputValue());
 await page.reload();
 await expect(page.getByRole('button',{name:'Воспроизвести',exact:true})).toBeEnabled();
 await expect.poll(async()=>Math.abs(Number(await slider.inputValue())-position)).toBeLessThan(.35);
 });
