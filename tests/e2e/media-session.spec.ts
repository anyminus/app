import {test,expect} from '@playwright/test';import {mockApi} from './fixture';
test('system media controls publish metadata, seek both stems, pause, resume and clean up',async({page})=>{
 await page.addInitScript(()=>{
  const handlers:Record<string,((details:Record<string,unknown>)=>void)|null>={};
  const session={metadata:null as MediaMetadata|null,playbackState:'none',position:null as MediaPositionState|null,setActionHandler(action:string,handler:typeof handlers[string]){handlers[action]=handler},setPositionState(value?:MediaPositionState){this.position=value??null}};
  Object.defineProperty(navigator,'mediaSession',{configurable:true,value:session});
  Object.defineProperty(window,'__systemMedia',{value:{session,handlers}});
  const audioSession=Object.assign(new EventTarget(),{type:'auto',state:'active'});
  Object.defineProperty(navigator,'audioSession',{configurable:true,value:audioSession});
  const wake={requests:0,releases:0,active:0};
  Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:async()=>{
   wake.requests++;wake.active++;
   const lock=Object.assign(new EventTarget(),{released:false,release:async()=>{if(!lock.released){lock.released=true;wake.releases++;wake.active--;lock.dispatchEvent(new Event('release'))}}});
   return lock;
  }}});
  Object.defineProperty(window,'__playerLifecycle',{value:{wake,interrupt:(state:string)=>{audioSession.state=state;audioSession.dispatchEvent(new Event('statechange'))}}});
  const output=(deviceId:string,groupId:string)=>({kind:'audiooutput',deviceId,groupId,label:''});
  let outputs=[output('default','headphones'),output('headphones-id','headphones'),output('speaker-id','speaker')];
  let reads=0;
  Object.defineProperty(navigator.mediaDevices,'enumerateDevices',{configurable:true,value:async()=>{reads++;return outputs}});
  Object.defineProperty(window,'__outputRoute',{value:{reads:()=>reads,change:(mode:string)=>{
   if(mode==='input')outputs=[...outputs];
   if(mode==='switch')outputs=[output('default','speaker'),output('headphones-id','headphones'),output('speaker-id','speaker')];
   if(mode==='restore')outputs=[output('default','headphones'),output('headphones-id','headphones'),output('speaker-id','speaker')];
   if(mode==='disconnect')outputs=[output('default','speaker'),output('speaker-id','speaker')];
   navigator.mediaDevices.dispatchEvent(new Event('devicechange'));
  }}});
 });
 const api=await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 const state=()=>page.evaluate(()=>{const {session,handlers}=(window as any).__systemMedia;return {title:session.metadata?.title,artist:session.metadata?.artist,artwork:session.metadata?.artwork[0]?.src,playback:session.playbackState,position:session.position,actions:Object.keys(handlers).filter(k=>handlers[k])}});
 await expect.poll(async()=> (await state()).title).toBe('Test song one');expect((await state()).artist).toBe('Test artist');expect((await state()).artwork).toMatch(/\/demo\/artwork\/101$/);expect((await state()).position.duration).toBeCloseTo(8,3);
 const action=async(name:string,details:Record<string,unknown>={})=>page.evaluate(({name,details})=>(window as any).__systemMedia.handlers[name](details),{name,details});
 const wake=()=>page.evaluate(()=>(window as any).__playerLifecycle.wake.active);
 await expect.poll(wake).toBe(1);
 await page.evaluate(()=>window.dispatchEvent(new Event('anyminus:telegram-deactivated')));
 await expect.poll(wake).toBe(0);
 await page.evaluate(()=>window.dispatchEvent(new Event('anyminus:telegram-resume')));
 await expect.poll(wake).toBe(1);
 await page.evaluate(()=>(window as any).__playerLifecycle.interrupt('interrupted'));
 await expect(page.getByRole('button',{name:'Воспроизвести',exact:true})).toBeVisible();
 await expect.poll(wake).toBe(0);
 await page.evaluate(()=>(window as any).__playerLifecycle.interrupt('inactive'));
 await expect(page.getByRole('button',{name:'Воспроизвести',exact:true})).toBeVisible();
 await action('play');await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect.poll(wake).toBe(1);
 await expect.poll(()=>page.evaluate(()=>(window as any).__outputRoute.reads())).toBeGreaterThan(0);
 const routeChange=async(mode:string)=>{const before=await page.evaluate(()=>(window as any).__outputRoute.reads());await page.evaluate(mode=>(window as any).__outputRoute.change(mode),mode);await expect.poll(()=>page.evaluate(()=>(window as any).__outputRoute.reads())).toBeGreaterThan(before)};
 await routeChange('input');await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await routeChange('switch');await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await routeChange('restore');await routeChange('disconnect');
 await expect(page.getByRole('button',{name:'Воспроизвести',exact:true})).toBeVisible();await expect.poll(async()=>(await state()).playback).toBe('paused');
 await action('play');await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await action('pause');await expect(page.getByRole('button',{name:'Воспроизвести',exact:true})).toBeVisible();await expect.poll(async()=>(await state()).playback).toBe('paused');
 await action('seekto',{seekTime:4});await expect(page.getByRole('slider',{name:'Позиция песни'})).toHaveValue('4');await expect.poll(async()=>(await state()).position.position).toBe(4);
 await action('seekbackward',{seekOffset:2});await expect(page.getByRole('slider',{name:'Позиция песни'})).toHaveValue('2');
 await action('seekforward',{seekOffset:1});await expect(page.getByRole('slider',{name:'Позиция песни'})).toHaveValue('3');
 await action('previoustrack');await expect(page.getByRole('slider',{name:'Позиция песни'})).toHaveValue('0');
 await action('seekto',{seekTime:8});
 // Decoded audio may end a fraction of a sample before 8 s; the range
 // snaps to its 0.1s step, but Media Session must retain the exact end.
 await expect(page.getByText('Песня закончилась',{exact:true})).toBeVisible();
 await expect.poll(async()=>{const p=(await state()).position;return Math.abs(p.position-p.duration)}).toBeLessThan(.001);
 await action('seekto',{seekTime:3,fastSeek:true});await expect(page.getByRole('slider',{name:'Позиция песни'})).toHaveValue('3');
 await page.evaluate(()=>{(window as any).__systemMedia.session.position=null;document.dispatchEvent(new Event('visibilitychange'))});await expect.poll(async()=>(await state()).position?.position).toBe(3);
 await action('play');await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect.poll(async()=>(await state()).playback).toBe('playing');
 await action('seekto',{seekTime:5});await expect.poll(async()=>Number(await page.getByRole('slider',{name:'Позиция песни'}).inputValue())).toBeGreaterThanOrEqual(5);
 await page.getByRole('button',{name:'Назад',exact:true}).click();await expect(page.getByRole('navigation')).toBeVisible();await expect.poll(wake).toBe(0);await expect.poll(async()=>(await state()).actions).toEqual([]);expect((await state()).playback).toBe('none');expect((await state()).title).toBeUndefined();expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
});

test('CarPlay high-quality mode persists and requests playback without microphone access',async({page})=>{
 await page.addInitScript(()=>{
 const session={type:'auto'};Object.defineProperty(navigator,'audioSession',{configurable:true,value:session});
 Reflect.set(window,'__captureRequests',0);
 Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>{Reflect.set(window,'__captureRequests',Number(Reflect.get(window,'__captureRequests'))+1);throw Error('No capture expected')}});
 });
 await mockApi(page);await page.goto('/?diagnostics=1#/settings');const mode=page.getByRole('combobox',{name:'Режим аудиовыхода'});await expect(mode).toHaveValue('auto');await mode.selectOption('carplay-native-close');await page.reload();await expect(mode).toHaveValue('carplay-native-close');
 await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await expect(page.locator('audio[data-native-mix]')).toHaveCount(1);const session=()=>page.evaluate(()=>(navigator as Navigator&{audioSession:{type:string}}).audioSession.type);await expect.poll(session).toBe('playback');
 await page.getByRole('button',{name:'Пауза',exact:true}).click();await page.getByRole('slider',{name:'Позиция песни'}).fill('3');await page.getByRole('button',{name:'Воспроизвести',exact:true}).click();await expect.poll(session).toBe('playback');await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();expect(await page.evaluate(()=>Reflect.get(window,'__captureRequests'))).toBe(0);
 await page.getByRole('button',{name:'Назад',exact:true}).click();await page.getByRole('navigation').getByRole('button',{name:'Профиль',exact:true}).click();await mode.selectOption('standard');await page.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).click();await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect.poll(session).toBe('playback');await expect(page.locator('audio[data-native-mix]')).toHaveCount(0);
});
