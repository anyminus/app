import {test,expect} from '@playwright/test';import {mockApi} from './fixture';
test('karaoke fits portrait viewports, blocks mobile landscape and restores controls on return',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('anyminus:bright-player-background','false'));const api=await mockApi(page);
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,async r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:Array.from({length:20},(_,i)=>({text:'Test lyric '+i+' with a long line to wrap',startMs:i*45,endMs:(i+1)*45,startOrigin:'source'}))},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.setViewportSize({width:390,height:664});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await page.getByRole('button',{name:'Пауза',exact:true}).click();
 const screen=page.getByRole('region',{name:'Плеер караоке'}), lyrics=page.getByLabel('Текст песни',{exact:true}),play=page.getByRole('button',{name:'Воспроизвести',exact:true}),slider=page.getByRole('slider',{name:'Позиция песни'}),mixer=page.getByRole('region',{name:'Микшер'});await expect(screen).toBeVisible();await expect(lyrics.getByRole('button')).toHaveCount(20);const hint=page.getByText('Нажмите на любую строку, чтобы перейти к ней',{exact:true});await expect(hint).toBeVisible();await expect(lyrics).toHaveAttribute('aria-describedby','lyric-seek-hint');
 async function fits(locator:typeof screen){await expect(locator).toBeInViewport({ratio:0.99});const b=await locator.boundingBox();const v=page.viewportSize()!;expect(b!.x).toBeGreaterThanOrEqual(-1);expect(b!.x+b!.width).toBeLessThanOrEqual(v.width+1);expect(b!.y).toBeGreaterThanOrEqual(-1);expect(b!.y+b!.height).toBeLessThanOrEqual(v.height+1)}
 const favorite=page.getByRole('button',{name:'В любимое',exact:true}),share=page.getByRole('button',{name:'Поделиться песней',exact:true});await expect(page.locator('.karaoke-header').getByRole('button',{name:'В любимое',exact:true})).toHaveCount(0);await expect(page.locator('.transport-right > button').nth(0)).toHaveAttribute('aria-label','В любимое');await expect(page.locator('.transport-right > button').nth(1)).toHaveAttribute('aria-label','Поделиться песней');await expect(page.locator('.transport-left > button')).toHaveAttribute('aria-label','Свернуть микшер');const f=(await favorite.boundingBox())!,s=(await share.boundingBox())!,p=(await play.boundingBox())!;expect(f.x).toBeGreaterThan(p.x+p.width);expect(s.x-f.x-f.width).toBeCloseTo(8,0);expect(s.x+s.width).toBeCloseTo(370,0);await expect(page.locator('.karaoke-header .karaoke-focus-toggle')).toHaveCount(0);await expect(page.getByRole('button',{name:'Только текст',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Свернуть микшер',exact:true})).toHaveAttribute('aria-expanded','true'); await expect(page.getByRole('button',{name:/^(Назад|Вперёд) 10 секунд$/})).toHaveCount(0);await fits(favorite);await fits(share);await fits(screen);await fits(play);await fits(slider);await fits(mixer);await fits(hint);await expect(page.getByRole('navigation')).toBeHidden();
 const cover=page.locator('.karaoke-header .karaoke-cover .artwork'),heading=page.locator('.karaoke-heading');
 async function checkHeader(){const record=page.locator('.karaoke-header').getByRole('button',{name:'Записать видео',exact:true});await expect(record).toBeVisible();const label=record.locator('.video-trigger-label'),camera=record.locator('svg');await expect(label).toHaveText('Записать видео');await expect(label).toBeVisible();await expect(record.locator('.video-trigger-beta')).toHaveCount(0);await expect(camera).toBeVisible();const lb=await label.boundingBox(),cb=await camera.boundingBox();expect(cb!.width).toBeCloseTo(22,0);expect(cb!.height).toBeCloseTo(22,0);expect(cb!.x+cb!.width).toBeLessThanOrEqual(lb!.x+1);const lineHeight=await label.evaluate(el=>parseFloat(getComputedStyle(el).lineHeight));expect(lb!.height/lineHeight).toBeCloseTo(2,1);expect((await record.boundingBox())!.width).toBeLessThan(100);await expect(page.locator('.video-karaoke .video-karaoke-trigger')).toHaveCount(0);await fits(record);const r=await record.boundingBox(),headingBox=await heading.boundingBox();expect(r!.x).toBeGreaterThanOrEqual(headingBox!.x+headingBox!.width-1);await expect(cover).toBeVisible();await expect(cover.locator('.cover-slot')).toHaveAttribute('data-cover-state','loaded');await expect(heading.locator('.song-lyrics-status')).toHaveCount(0);const a=await cover.boundingBox(),b=await heading.boundingBox();expect(Math.abs(a!.height-b!.height)).toBeLessThan(1);expect(Math.abs(a!.width-a!.height)).toBeLessThan(1);expect(Math.abs(a!.y-b!.y)).toBeLessThan(1)}
 await checkHeader();
 const adjustments=screen.locator('.karaoke-pitch .pitch-buttons button');
 await expect(adjustments).toHaveCount(4);await expect(screen.locator('.ds-stepper')).toHaveCount(2);
 const compact=screen.locator('.karaoke-mix-tools.compact-studio');
 await expect(compact).toHaveCSS('background-color','rgba(0, 0, 0, 0)');await expect(compact).toHaveCSS('border-top-width','0px');
 const palette=(el:Element)=>[getComputedStyle(el,'::before').backgroundColor,getComputedStyle(el).color];
 const defaultPalette=await adjustments.first().evaluate(palette);
 const playPalette=await play.evaluate(el=>{const s=getComputedStyle(el);return [s.backgroundColor,s.color]});
 expect(defaultPalette).not.toEqual(playPalette);
 await cover.click();await expect(screen).toHaveClass(/karaoke-cover-background-on/);await expect(compact).toHaveCSS('background-color','rgba(0, 0, 0, 0)');await expect(screen.locator('.karaoke-cover-background img')).toHaveCSS('filter','blur(12px)');await expect(screen.locator('.karaoke-cover-background')).toHaveCSS('opacity','1');
 for(const button of await adjustments.all()){
  const appearance=await button.evaluate(el=>{
   const s=getComputedStyle(el),canvas=document.createElement('canvas');canvas.width=canvas.height=1;
   const ctx=canvas.getContext('2d')!;ctx.fillStyle=getComputedStyle(el,'::before').backgroundColor;ctx.fillRect(0,0,1,1);
   const alpha=ctx.getImageData(0,0,1,1).data[3]/255;
   return {alpha,color:s.color,textColor:getComputedStyle(el.closest('.app')!).color};
  });
  expect(appearance.alpha).toBeCloseTo(.35,2);expect(appearance.color).toBe(appearance.textColor);
 }
 await cover.click();await expect(screen).not.toHaveClass(/karaoke-cover-background-on/);await expect(screen.locator('.karaoke-cover-background')).toHaveCSS('opacity','0');
 for(const button of await adjustments.all())expect(await button.evaluate(palette)).toEqual(defaultPalette);
 await slider.fill('0.8');await expect.poll(()=>lyrics.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);expect(await page.evaluate(()=>window.scrollY)).toBe(0);await fits(play);
 await page.getByRole('button',{name:'Свернуть микшер',exact:true}).click();await expect(mixer).toHaveCount(0);await expect(page.getByRole('button',{name:'Показать микшер',exact:true})).toHaveAttribute('aria-expanded','false');await fits(play);await fits(slider);await fits(screen);await fits(hint);await fits(favorite);await checkHeader();
 await page.getByRole('button',{name:'Показать микшер',exact:true}).click();await fits(mixer);await checkHeader();
 for(const size of [{width:320,height:568}]){await page.setViewportSize(size);await fits(screen);await fits(play);await fits(slider);await fits(mixer);await fits(hint);await fits(favorite);await fits(share);await checkHeader();expect(await page.evaluate(()=>document.documentElement.scrollHeight)).toBeLessThanOrEqual(size.height+1)}
 await page.setViewportSize({width:667,height:375});const portraitNotice=page.locator('.portrait-notice');await expect(portraitNotice).toBeVisible();await expect(portraitNotice).toContainText('Поверните телефон вертикально');await expect(page.getByRole('button',{name:'Свернуть микшер',exact:true}).click({trial:true,timeout:700})).rejects.toThrow();
 await page.setViewportSize({width:390,height:664});await expect(portraitNotice).toHaveCount(0);await fits(screen);await fits(mixer);await checkHeader();
 await page.getByRole('button',{name:'Свернуть микшер',exact:true}).click();await fits(play);await fits(slider);await page.getByRole('button',{name:'Воспроизвести',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
 await page.getByRole('button',{name:'Назад',exact:true}).click();await expect(page.getByRole('navigation')).toBeVisible();await expect(page.locator('body')).not.toHaveClass(/karaoke-open/);
});

test('active and immediate adjacent lyrics scale to 100 percent and distant lyrics to 75 percent',async({page})=>{
 await mockApi(page);await page.emulateMedia({reducedMotion:'no-preference'});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,async r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:Array.from({length:7},(_,i)=>({text:'Motion line '+i,startMs:i*1000,endMs:(i+1)*1000,startOrigin:'source'}))},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await page.getByRole('button',{name:'Пауза',exact:true}).click();
 const lines=page.locator('.karaoke-lyrics .lyric');await expect(lines).toHaveCount(7);const slider=page.getByRole('slider',{name:'Позиция песни'});await slider.fill('0');await expect(lines.nth(0)).toHaveAttribute('aria-current','true');
 const scale=(i:number)=>lines.nth(i).locator('.lyric-text').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)/parseFloat(getComputedStyle(el.parentElement!).fontSize));
 await expect.poll(()=>scale(0)).toBeCloseTo(1,2);await expect.poll(()=>scale(1)).toBeCloseTo(1,2);await expect.poll(()=>scale(2)).toBeCloseTo(.75,2);
 expect(await lines.nth(0).locator('.lyric-text').evaluate(el=>getComputedStyle(el).transitionDuration)).not.toBe('0s');
 await slider.fill('4');await expect(lines.nth(4)).toHaveAttribute('aria-current','true');await expect.poll(()=>scale(4)).toBeCloseTo(1,2);await expect.poll(()=>scale(3)).toBeCloseTo(1,2);await expect.poll(()=>scale(5)).toBeCloseTo(1,2);await expect.poll(()=>scale(2)).toBeCloseTo(.75,2);await expect.poll(()=>scale(6)).toBeCloseTo(.75,2);await expect.poll(()=>scale(0)).toBeCloseTo(.75,2);
 await expect.poll(()=>page.locator('.karaoke-lyrics').evaluate(el=>el.scrollTop)).toBeGreaterThan(0);expect(await page.evaluate(()=>window.scrollY)).toBe(0);
 await page.emulateMedia({reducedMotion:'reduce'});await slider.fill('2');await expect(lines.nth(2)).toHaveAttribute('aria-current','true');await expect.poll(()=>scale(2)).toBeCloseTo(1,2);await expect(lines.nth(2).locator('.lyric-text')).toHaveCSS('transition-duration','0s');
});

test('player heading keeps collaborating artists and punctuation on a single line',async({page})=>{
 await mockApi(page);
 await page.route(/^https:\/\/[^/]+\/demo\/catalog(?:\?|$)/,r=>r.fulfill({json:{items:[{providerTrackId:'101',title:'Collaboration',artist:'Kai Angel, 9mice',artistCredits:[{author_id:'16509384',name:'Kai Angel'},{author_id:'13739916',name:'9mice'}],durationSeconds:8,pairOperationId:'00000000-0000-4000-8000-000000000001'}],nextCursor:null},headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.setViewportSize({width:390,height:664});await page.goto('/');await page.getByRole('button',{name:'Collaboration',exact:true}).click();
 const heading=page.locator('.karaoke-heading'),artists=heading.locator('.artist-credits');await expect(artists).toHaveText('Kai Angel, 9mice');await expect(artists.getByRole('button')).toHaveCount(2);
 for(const width of [390,320,540]){await page.setViewportSize({width,height:664});const first=await artists.getByRole('button',{name:'Kai Angel',exact:true}).boundingBox();const second=await artists.getByRole('button',{name:'9mice',exact:true}).boundingBox();expect(first&&second).toBeTruthy();expect(Math.abs(first!.y-second!.y)).toBeLessThan(2);expect(second!.x).toBeGreaterThan(first!.x);await expect(artists).toHaveCSS('white-space','nowrap');}
 await artists.getByRole('button',{name:'9mice',exact:true}).click();await expect(page).toHaveURL(/#\/artist\/9mice\?author_id=13739916$/);
});

test('stalled Web Audio clock after creating a song recovers on explicit play without new downloads',async({page})=>{
 await page.addInitScript(()=>{const Native=window.AudioContext;Reflect.set(window,'__freezeTestAudioClock',true);Reflect.set(window,'__testAudioContexts',0);class TestContext extends Native{constructor(options?:AudioContextOptions){super(options);Reflect.set(window,'__testAudioContexts',Number(Reflect.get(window,'__testAudioContexts'))+1);if(Reflect.get(window,'__freezeTestAudioClock'))Object.defineProperty(this,'currentTime',{configurable:true,get:()=>0})}}Object.defineProperty(window,'AudioContext',{configurable:true,value:TestContext})});
 // Wait for verified account hydration before entering search: the guest
 // AppContent is replaced by the authenticated profile gate during bootstrap.
 const api=await mockApi(page,'accepted');
 await page.goto('/#/profile');await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('anyminus:telegram-mini-session-v1')||'null')?.session?.name)).toBe('Test Telegram');await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveClass('ds-visually-hidden');
 await page.getByRole('navigation').getByRole('button',{name:'Поиск',exact:true}).click();await expect(page).toHaveURL(/#\/search$/);
 const search=page.getByRole('textbox',{name:'Поиск песни'});await search.fill('Test song two');await expect(search).toHaveValue('Test song two');await page.getByRole('button',{name:'Test song two',exact:true}).click();await page.getByRole('button',{name:'Создать караоке'}).click();
 await expect(page.getByText('Аудиовыход не запустился. Нажмите воспроизведение ещё раз.',{exact:true})).toBeVisible({timeout:15000});
 const play=page.getByRole('button',{name:'Воспроизвести',exact:true});await expect(play).toBeEnabled();expect(api.media).toBe(2);expect(api.enqueued).toBe(1);
 await expect(page.locator('.karaoke-resume-overlay,.karaoke-resume-layer,.karaoke-resume-scrim')).toHaveCount(0);
 const before=await page.evaluate(()=>Number(Reflect.get(window,'__testAudioContexts')));await page.evaluate(()=>Reflect.set(window,'__freezeTestAudioClock',false));await play.click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect.poll(async()=>Number(await page.getByRole('slider',{name:'Позиция песни'}).inputValue())).toBeGreaterThan(.2);expect(await page.evaluate(()=>Number(Reflect.get(window,'__testAudioContexts')))).toBe(before+1);
 expect(api.media).toBe(2);expect(api.enqueued).toBe(1);
});

test('player shows only final five seconds, preserves first lyric size, pauses and rewinds',async({page})=>{
 await mockApi(page);const pair='00000000-0000-4000-8000-000000000001';const duration=26,bytes=duration*48000;const wav=Buffer.alloc(44+bytes);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(bytes,40);
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/playback$/,r=>r.request().method()==='OPTIONS'?r.fallback():r.fulfill({json:{pairOperationId:pair,durationSeconds:duration,instrumental:'/demo/catalog/media/'+pair+'/instrumental',vocals:'/demo/catalog/media/'+pair+'/vocals'},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/(instrumental|vocals)$/,r=>r.fulfill({body:wav,contentType:'audio/wav',headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'First timed line',startMs:15000,endMs:18000,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.setViewportSize({width:390,height:664});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await page.getByRole('button',{name:'Пауза',exact:true}).click();
 const slider=page.getByRole('slider',{name:'Позиция песни'}),timer=page.getByRole('timer',{name:'До начала текста'});await expect.poll(async()=>Number(await slider.getAttribute('max'))).toBeCloseTo(26,2);await expect(slider).toBeEnabled();
 // Exercise actual user controls rather than range.fill's synthetic input event.
 await slider.press('Home');await expect(slider).toHaveValue('0');await expect(timer).toHaveCount(0);const first=page.getByRole('button',{name:'First timed line',exact:true}),firstText=first.locator('.lyric-text');await expect(first).toBeInViewport();const firstSize=await first.evaluate(el=>getComputedStyle(el).fontSize);await expect(firstText).toHaveCSS('font-size',firstSize);const firstY=(await firstText.boundingBox())!.y;const unchangedY=async()=>{await expect.poll(async()=>Math.abs((await firstText.boundingBox())!.y-firstY)).toBeLessThan(1);};const hint=page.getByText('Нажмите на любую строку, чтобы перейти к ней',{exact:true});await expect(hint).toBeInViewport();
 await slider.fill('10');await expect(slider).toHaveValue('10');await expect(timer.locator('strong')).toHaveText('5');await expect(timer).toBeInViewport();await expect(firstText).toHaveCSS('font-size',firstSize);await unchangedY();expect((await timer.boundingBox())!.y+(await timer.boundingBox())!.height).toBeLessThanOrEqual((await first.boundingBox())!.y+1);await page.waitForTimeout(1100);await expect(timer.locator('strong')).toHaveText('5');await unchangedY();
 await slider.press('ArrowRight');await expect(slider).toHaveValue('10.1');await expect(timer.locator('strong')).toHaveText('5');
 await page.getByRole('button',{name:'First timed line',exact:true}).click();await expect(slider).toHaveValue('15');await expect(timer).toHaveCount(0);await expect(hint).toBeInViewport();await expect(page.getByRole('button',{name:'First timed line'})).toHaveAttribute('aria-current','true');await unchangedY();
 const hintWrap=page.locator('.lyric-seek-hint-wrap'),lyrics=page.getByLabel('Текст песни',{exact:true});
 await slider.press('Home');await expect(slider).toHaveValue('0');
 await slider.fill('10');await expect(slider).toHaveValue('10');await expect(hintWrap).toHaveCSS('opacity','1');
 await slider.press('ArrowLeft');await expect(slider).toHaveValue('9.9');await expect(timer).toHaveCount(0);await unchangedY();
 await slider.fill('19.9');await expect(slider).toHaveValue('19.9');await expect(hint).toBeVisible();
 await slider.press('ArrowRight');await expect(slider).toHaveValue('20');await expect(hintWrap).toHaveClass(/is-hidden/);await expect(hintWrap).toHaveCSS('opacity','0');await expect(hint).toBeHidden();await expect.poll(async()=>Math.round((await hintWrap.boundingBox())!.height)).toBe(0);await expect(lyrics).not.toHaveAttribute('aria-describedby','lyric-seek-hint');
 await slider.press('Home');await expect(slider).toHaveValue('0');await expect(hint).toBeVisible();await expect(hintWrap).toHaveCSS('opacity','1');await expect(lyrics).toHaveAttribute('aria-describedby','lyric-seek-hint');

 await slider.press('Home');await expect(slider).toHaveValue('0');await expect(timer).toHaveCount(0);await expect(first).toBeInViewport();await expect(firstText).toHaveCSS('font-size',firstSize);expect(await page.evaluate(()=>window.scrollY)).toBe(0);
 await page.emulateMedia({reducedMotion:'no-preference'});await slider.fill('10');await expect(timer).toHaveText('5');await expect(timer.locator('.countdown-pop-old')).toHaveCount(0);
 await page.getByRole('button',{name:'Воспроизвести',exact:true}).click();await expect(timer).toHaveText('4');await expect(timer.locator('.countdown-pop-enter')).toHaveCSS('animation-name','countdown-pop-in');await expect(timer.locator('.countdown-pop-old')).toHaveAttribute('aria-hidden','true');await expect(timer.locator('.countdown-pop-old')).toHaveAttribute('data-digit','5');
 await page.emulateMedia({reducedMotion:'reduce'});await expect(timer.locator('.countdown-pop-enter')).toHaveCSS('animation-name','none');await expect(timer.locator('.countdown-pop-old')).toBeHidden();await page.getByRole('button',{name:'Пауза',exact:true}).click();await expect(timer.locator('.countdown-pop-old')).toHaveCount(0);
});

test('shared pitch shifter changes actual output frequency without changing duration or downloading stems again',async({page})=>{
 await page.addInitScript(()=>{const native=AudioNode.prototype.connect;AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(native,this,args);if(args[0]===this.context.destination&&this instanceof GainNode){const analyser=this.context.createAnalyser();analyser.fftSize=8192;Reflect.apply(native,this,[analyser]);Reflect.set(window,'__pitchAnalyser',analyser)}return result} as typeof native;});
 const api=await mockApi(page);await page.setViewportSize({width:390,height:664});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await page.getByRole('button',{name:'Пауза',exact:true}).click();
 const panel=page.getByRole('region',{name:'Тональность',exact:true});const plus=panel.getByRole('button',{name:'Повысить тональность'});const minus=panel.getByRole('button',{name:'Понизить тональность'});const value=panel.getByLabel('Тональность в полутонах');const slider=page.getByRole('slider',{name:'Позиция песни'});
 await expect(value).toHaveText('0');await expect(plus).toBeEnabled();const duration=Number(await slider.getAttribute('max'));await slider.press('Home');
 await plus.click();await expect(value, 'Pitch initialization: '+(await page.locator('.karaoke-error').allTextContents()).join(' ')).toHaveText('+1',{timeout:10000});await plus.click();await expect(value).toHaveText('+2');await expect(page.getByRole('button',{name:'Воспроизвести',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Воспроизвести',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 const frequency=()=>page.evaluate(()=>{const a=Reflect.get(window,'__pitchAnalyser') as AnalyserNode;if(!a)return 0;const bins=new Float32Array(a.frequencyBinCount);a.getFloatFrequencyData(bins);let peak=0;for(let i=1;i<bins.length;i++)if(bins[i]>bins[peak])peak=i;return bins[peak]>-70?peak*a.context.sampleRate/a.fftSize:0});
 // Fixture contains 440 Hz in both stems, +2 semitones should be about 494 Hz.
 await expect.poll(async()=>Math.abs(await frequency()-493.883),{timeout:5000}).toBeLessThan(15);
 await page.getByRole('button',{name:'Пауза',exact:true}).click();await expect(slider).toBeEnabled();expect(Number(await slider.getAttribute('max'))).toBeCloseTo(duration,3);expect(api.media).toBe(2);expect(api.enqueued).toBe(0);
 await minus.click();await expect(value).toHaveText('+1');await minus.click();await expect(value).toHaveText('0');
 for(const size of [{width:320,height:568},{width:667,height:375}]){await page.setViewportSize(size);await expect(panel).toBeInViewport({ratio:.95})}
});


test('tempo controls keep pitch, change source clock and both stem rates, and preserve seek',async({page})=>{
 await page.addInitScript(()=>{
  const connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start;
  AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){const result=Reflect.apply(connect,this,args);if(args[0]===this.context.destination&&this instanceof GainNode){const analyser=this.context.createAnalyser();analyser.fftSize=8192;Reflect.apply(connect,this,[analyser]);Reflect.set(window,'__tempoAnalyser',analyser)}return result} as typeof connect;
  AudioBufferSourceNode.prototype.start=function(this:AudioBufferSourceNode,...args:Parameters<AudioBufferSourceNode['start']>){const rates=(Reflect.get(window,'__tempoRates')??[]) as number[];rates.push(this.playbackRate.value);Reflect.set(window,'__tempoRates',rates);return Reflect.apply(start,this,args)};
 });
 const api=await mockApi(page);await page.setViewportSize({width:390,height:664});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await page.getByRole('button',{name:'Пауза',exact:true}).click();
 const panel=page.getByRole('region',{name:'Скорость',exact:true}),value=panel.getByLabel('Скорость воспроизведения'),plus=panel.getByRole('button',{name:'Увеличить скорость'}),minus=panel.getByRole('button',{name:'Уменьшить скорость'}),slider=page.getByRole('slider',{name:'Позиция песни'});
 await expect(value).toHaveText('1.0×');await slider.press('Home');
 await plus.click();await expect(value).toHaveText('1.1×',{timeout:10000});await plus.click();await expect(value).toHaveText('1.2×');
 await expect(page.getByLabel('Тональность в полутонах')).toHaveText('0');await page.getByRole('button',{name:'Воспроизвести',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 const rates=await page.evaluate(()=>Reflect.get(window,'__tempoRates').slice(-2));expect(rates[0]).toBeCloseTo(1.2,3);expect(rates[1]).toBeCloseTo(1.2,3);
 const frequency=()=>page.evaluate(()=>{const a=Reflect.get(window,'__tempoAnalyser') as AnalyserNode;if(!a)return 0;const bins=new Float32Array(a.frequencyBinCount);a.getFloatFrequencyData(bins);let peak=0;for(let i=1;i<bins.length;i++)if(bins[i]>bins[peak])peak=i;return bins[peak]>-70?peak*a.context.sampleRate/a.fftSize:0});
 await expect.poll(async()=>Math.abs(await frequency()-440),{timeout:4000}).toBeLessThan(15);
 const p0=Number(await slider.inputValue());await page.waitForTimeout(800);const p1=Number(await slider.inputValue());expect(p1-p0).toBeGreaterThan(.65);expect(p1-p0).toBeLessThan(1.35);
 await page.getByRole('button',{name:'Пауза',exact:true}).click();await slider.press('Home');await expect(slider).toHaveValue('0');
 await minus.click();await expect(value).toHaveText('1.1×');await minus.click();await expect(value).toHaveText('1.0×');expect(api.media).toBe(2);
 for(const size of [{width:320,height:568},{width:667,height:375}]){await page.setViewportSize(size);await expect(panel).toBeInViewport({ratio:.95})}
});

test('song ending offers artist navigation and playback can be rewound',async({page})=>{await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await page.getByRole('button',{name:'Пауза',exact:true}).click();const slider=page.getByRole('slider',{name:'Позиция песни'});await slider.press('End');const ending=page.getByRole('heading',{name:'Выбрать другую песню исполнителя'});await expect(ending).toBeVisible();await slider.press('Home');await expect(ending).toHaveCount(0);await slider.press('End');await expect(ending).toBeVisible();await page.locator('.karaoke-end-panel .karaoke-end-artist').first().click();await expect(page).toHaveURL(/#\/artist\//);});


test('song ending opens global search without restarting playback',async({page})=>{await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await page.getByRole('button',{name:'Пауза',exact:true}).click();await page.getByRole('slider',{name:'Позиция песни'}).press('End');await page.getByRole('button',{name:'Перейти в глобальный поиск',exact:true}).click();await expect(page).toHaveURL(/#\/search$/);await expect(page.getByRole('textbox',{name:'Поиск песни'})).toHaveValue('');await expect(page.locator('.karaoke-end-panel')).toHaveCount(0)});

test('inactive lyrics use their real smaller size to fit more words on a line',async({page})=>{
 await mockApi(page);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'Intro',startMs:0,endMs:1500,startOrigin:'source'},{text:'Adjacent',startMs:1500,endMs:3000,startOrigin:'source'},{text:'Karaoke melody night',startMs:3000,endMs:6000,startOrigin:'source'},{text:'End',startMs:6000,endMs:7900,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await page.getByRole('button',{name:'Пауза',exact:true}).click();
 // Deterministic fixture typography: twenty monospaced characters fit at
 // 24px but not 32px within the real 390px mobile player. Keep production
 // font-size, width, and wrapping rules under test.
 await page.addStyleTag({content:'.karaoke-lyrics{--lyric-size:32px!important}.karaoke-lyrics .lyric-text{font-family:monospace;letter-spacing:0}'});
 const slider=page.getByRole('slider',{name:'Позиция песни'});await slider.fill('0');const line=page.getByRole('button',{name:'Karaoke melody night',exact:true});await expect(line).toBeVisible();
 const span=line.locator('.lyric-text');
 await expect(span).toHaveCSS('font-size','24px');
 const widths=await span.evaluate(el=>{const range=document.createRange();range.selectNodeContents(el);const previous=el.style.whiteSpace;el.style.whiteSpace='nowrap';const actual=range.getBoundingClientRect().width;el.style.whiteSpace=previous;return {actual,available:el.clientWidth};});
 expect(widths.actual).toBeLessThan(widths.available);
 expect(widths.actual/0.75).toBeGreaterThan(widths.available);
 const rows=()=>span.evaluate(el=>{const range=document.createRange();range.selectNodeContents(el);return new Set(Array.from(range.getClientRects(),rect=>Math.round(rect.top))).size;});
 await expect.poll(rows).toBe(1);await line.click();await expect(line).toHaveAttribute('aria-current','true');await expect(span).toHaveCSS('font-size','32px');await expect.poll(rows).toBeGreaterThan(1);
 await slider.fill('0');await expect.poll(rows).toBe(1);
});

test('instrumental countdown appears only for gaps over ten seconds and uses active lyric typography',async({page})=>{
 await mockApi(page);await page.emulateMedia({reducedMotion:'reduce'});
 const pair='00000000-0000-4000-8000-000000000001',duration=35,bytes=duration*48000,wav=Buffer.alloc(44+bytes);
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(bytes,40);
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/playback$/,r=>r.request().method()==='OPTIONS'?r.fallback():r.fulfill({json:{pairOperationId:pair,durationSeconds:duration,instrumental:'/demo/catalog/media/'+pair+'/instrumental',vocals:'/demo/catalog/media/'+pair+'/vocals'},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/(instrumental|vocals)$/,r=>r.fulfill({body:wav,contentType:'audio/wav',headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'First verse',startMs:0,endMs:3000,startOrigin:'source'},{text:'Second verse',startMs:15000,endMs:17000,startOrigin:'source'},{text:'Third verse',startMs:27000,endMs:30000,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await page.getByRole('button',{name:'Пауза',exact:true}).click();
 const first=page.getByRole('button',{name:'First verse',exact:true}),second=page.getByRole('button',{name:'Second verse',exact:true}),third=page.getByRole('button',{name:'Third verse',exact:true}),slider=page.getByRole('slider',{name:'Позиция песни'}),timer=page.getByRole('timer',{name:'До следующей строки'});
 await first.click();await expect(first).toHaveAttribute('aria-current','true');
 const typography=async(locator:typeof first)=>locator.locator('.lyric-text').evaluate(el=>{const s=getComputedStyle(el);return [s.fontSize,s.fontWeight,s.fontFamily,s.color]});
 const activeStyle=await typography(first);
 await slider.fill('3');await expect(timer).toHaveText('12');await expect(timer).toBeInViewport();expect(await typography(timer)).toEqual(activeStyle);await expect(first).not.toHaveAttribute('aria-current','true');
 await slider.fill('14');await expect(timer).toHaveText('1');await page.waitForTimeout(1100);await expect(timer).toHaveText('1');
 await second.click();await expect(timer).toHaveCount(0);await expect(second).toHaveAttribute('aria-current','true');
 await slider.fill('20');await expect(timer).toHaveCount(0);
 await third.click();await expect(third).toHaveAttribute('aria-current','true');await slider.fill('32');await expect(timer).toHaveCount(0);
 await slider.fill('5');await expect(timer).toHaveText('10');await expect(timer).toBeInViewport();
});


test('pitch and speed stepper buttons stay inside their own panels across viewport widths and labels',async({page})=>{
 await mockApi(page);await page.goto('/#/track/101');await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});
 for(const size of [{width:320,height:568},{width:360,height:640},{width:375,height:667},{width:390,height:664},{width:430,height:932},{width:540,height:800},{width:667,height:375}]){
  await page.setViewportSize(size);
  for(const label of ['PITCH','TONALITÄT','TONALIDAD','ТОНАЛЬНОСТЬ']){
   const panels=page.locator('.karaoke-mix-tools > .karaoke-pitch');await expect(panels).toHaveCount(2);
   const pitchBox=await panels.nth(0).boundingBox(),speedBox=await panels.nth(1).boundingBox();expect(pitchBox&&speedBox).toBeTruthy();expect(Math.abs(pitchBox!.width-speedBox!.width),`equal control panels at ${size.width}px`).toBeLessThan(1);
   await panels.first().locator('.mixer-title').evaluate((el,value)=>{el.textContent=value},label);
   // A title must fit entirely on one line, not just have wrapping disabled.
   const titleFit=await panels.first().locator('.mixer-title').evaluate(el=>{const range=document.createRange();range.selectNodeContents(el);const rects=Array.from(range.getClientRects());const bounds=el.getBoundingClientRect();return rects.length===1&&rects[0].left>=bounds.left-1&&rects[0].right<=bounds.right+1;});expect(titleFit,`full title ${label} fits at ${size.width}px`).toBe(true);
   for(const panel of await panels.all()){
    const box=await panel.boundingBox();const buttons=await panel.locator('.pitch-buttons > button').all();const left=await buttons[0].boundingBox(),right=await buttons[1].boundingBox();
    expect(box&&left&&right).toBeTruthy();expect(left!.x).toBeGreaterThanOrEqual(box!.x-1);expect(right!.x+right!.width).toBeLessThanOrEqual(box!.x+box!.width+1);expect(left!.x+left!.width).toBeLessThanOrEqual(right!.x+1);expect(Math.abs(left!.y-right!.y)).toBeLessThan(2);expect(Math.abs(left!.width-right!.width)).toBeLessThan(2);expect(left!.height).toBeGreaterThanOrEqual(44);expect(right!.height).toBeGreaterThanOrEqual(44);
    for(const key of buttons){
     const visual=await key.evaluate(el=>{const paint=getComputedStyle(el,'::before');return [parseFloat(paint.width),parseFloat(paint.height)]});
     expect(visual).toEqual([32,32]);expect((await key.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    }
   }
  }
 }
});

test('bright background is on by default and cover and profile share a persistent setting',async({page})=>{
 await mockApi(page);await page.emulateMedia({reducedMotion:'no-preference'});await page.goto('/');
 const nav=page.getByRole('navigation'),setting=page.getByRole('checkbox',{name:'Яркий фон в плеере'}),screen=page.getByRole('region',{name:'Плеер караоке'}),cover=page.getByRole('button',{name:'Фон из обложки',exact:true}),background=screen.locator('.karaoke-cover-background');
 await page.goto('/#/settings');await expect(setting).toBeChecked();
 await nav.getByRole('button',{name:'Главная',exact:true}).click();await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:15000});await expect(cover).toHaveAttribute('aria-pressed','true');await expect(background).toHaveCSS('opacity','1');await expect(background).toHaveCSS('transition-duration','0.6s');
 await cover.click();await expect(cover).toHaveAttribute('aria-pressed','false');await expect(background).toHaveCSS('opacity','0');await expect(background.locator('img')).toHaveCount(1);
 await page.getByRole('button',{name:'Назад',exact:true}).click();await page.goto('/#/settings');await expect(setting).not.toBeChecked();await page.reload();await expect(setting).not.toBeChecked();
 await setting.check();await nav.getByRole('button',{name:'Главная',exact:true}).click();await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(background).toHaveCSS('opacity','1',{timeout:15000});
 await cover.click();await expect(background).toHaveCSS('opacity','0');await cover.click();await expect(background).toHaveCSS('opacity','1');await page.getByRole('button',{name:'Назад',exact:true}).click();await page.goto('/#/settings');await expect(setting).toBeChecked();
});

test('player tour replaces individual mixer help without changing playback',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 const music=page.getByRole('slider',{name:'Музыка',exact:true}),value=await music.inputValue();
 await expect(page.locator('.karaoke-mix-tools .context-help-button')).toHaveCount(0);
 await page.getByRole('button',{name:'Подсказки плеера',exact:true}).click();const tour=page.locator('.player-coach-panel');await expect(tour).toBeVisible();await tour.getByRole('button',{name:'Закрыть подсказки',exact:true}).click();await expect(tour).toHaveCount(0);await expect(music).toHaveValue(value);await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
});

test('mixer visibility persists globally across player reopen and reload, default expanded',async({page})=>{
 await mockApi(page);await page.addInitScript(()=>{localStorage.setItem('anyminus:cover-background-coach-v1','true');localStorage.setItem('anyminus:player-coach-v1',JSON.stringify({seen:[],skipped:true}))});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();const mixer=page.getByRole('region',{name:'Микшер'});await expect(mixer).toBeVisible();await page.getByRole('button',{name:'Свернуть микшер',exact:true}).click();await expect(mixer).toHaveCount(0);await page.getByRole('button',{name:'Назад',exact:true}).click();await expect(page).toHaveURL(/#\/home$/);await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Показать микшер',exact:true})).toBeVisible();await expect(mixer).toHaveCount(0);await page.reload();await expect(page.getByRole('button',{name:'Показать микшер',exact:true})).toBeVisible();await page.getByRole('button',{name:'Показать микшер',exact:true}).click();await expect(mixer).toBeVisible();await page.reload();await expect(mixer).toBeVisible();
});


test('Telegram fullscreen keeps header and recording below native controls without moving ordinary browser layout',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{const handlers=new Map<string,Set<()=>void>>();const app={platform:'ios',initData:'',isFullscreen:true,safeAreaInset:{top:54},contentSafeAreaInset:{top:48},ready(){},expand(){},onEvent(name:string,cb:()=>void){if(!handlers.has(name))handlers.set(name,new Set());handlers.get(name)!.add(cb)},offEvent(name:string,cb:()=>void){handlers.get(name)?.delete(cb)}};Reflect.set(window,'Telegram',{WebApp:app});Reflect.set(window,'__exitTelegramFullscreen',()=>{app.isFullscreen=false;handlers.get('fullscreenChanged')?.forEach(cb=>cb())});Reflect.set(window,'__resetTelegramInsets',()=>{app.safeAreaInset.top=0;app.contentSafeAreaInset.top=0;handlers.get('safeAreaChanged')?.forEach(cb=>cb());handlers.get('contentSafeAreaChanged')?.forEach(cb=>cb())})});
 await mockApi(page);await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 const header=page.locator('.karaoke-header'),record=header.locator('.video-karaoke-trigger');await expect(record).toBeVisible();await expect(page.locator('html')).toHaveAttribute('data-telegram-fullscreen','');
 const checkMiniHeader=async(minTop:number)=>{const h=(await header.boundingBox())!,r=(await record.boundingBox())!,heading=(await page.locator('.karaoke-heading').boundingBox())!;expect(h.y).toBeGreaterThanOrEqual(minTop);expect(r.y).toBeGreaterThanOrEqual(h.y-1);expect(r.y+r.height).toBeLessThanOrEqual(h.y+h.height+1);expect(r.x).toBeGreaterThanOrEqual(heading.x+heading.width-1);expect(r.x+r.width).toBeLessThanOrEqual(h.x+h.width+1);};
 await checkMiniHeader(110);await page.evaluate(()=>Reflect.get(window,'__resetTelegramInsets')());await checkMiniHeader(108);await page.setViewportSize({width:320,height:664});await checkMiniHeader(108);await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>Reflect.get(window,'__exitTelegramFullscreen')());await expect(page.locator('html')).not.toHaveAttribute('data-telegram-fullscreen','');const normal=await record.boundingBox(),heading=await page.locator('.karaoke-heading').boundingBox();expect(normal!.x).toBeGreaterThanOrEqual(heading!.x+heading!.width-1);
});

test('short player tour opens mixer temporarily and keeps header free of help badges',async({page})=>{await mockApi(page);await page.addInitScript(()=>localStorage.setItem('anyminus:karaoke-mixer-collapsed','true'));await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect(page.locator('.karaoke-header .context-help-button')).toHaveCount(0);await expect(page.locator('.player-coach-panel')).toHaveCount(0);await page.getByRole('button',{name:'Подсказки плеера',exact:true}).click();const tip=page.locator('.player-coach-panel');await expect(tip).toBeVisible();for(let i=0;i<8&&await tip.getAttribute('data-step')!=='mixer';i++)await tip.getByRole('button',{name:'Далее',exact:true}).click();await expect(tip).toHaveAttribute('data-step','mixer');await expect(tip.locator('.help-bubble-tail')).toBeVisible();await expect(tip.locator('.player-coach-dots .active')).toHaveCount(1);await expect(page.getByRole('region',{name:'Микшер'})).toBeVisible();await tip.getByRole('button',{name:'Закрыть подсказки',exact:true}).click();await expect(page.getByRole('region',{name:'Микшер'})).toHaveCount(0);await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();expect(await page.evaluate(()=>localStorage.getItem('anyminus:karaoke-mixer-collapsed'))).toBe('true')});

test('help geometry selects an edge facing the actual target',async()=>{const {placeHelpBubble}=await import('../../src/helpBubble');const bounds={left:10,top:100,right:380,bottom:800};const rect=(left:number,top:number,right:number,bottom:number)=>({left,top,right,bottom} as DOMRect);for(const anchor of [rect(22,120,110,143),rect(290,748,360,775),rect(110,400,145,423)]){const p=placeHelpBubble(anchor,bounds,140);expect(p.showArrow).toBe(true);expect(p.left).toBeGreaterThanOrEqual(bounds.left);expect(p.left+p.width).toBeLessThanOrEqual(bounds.right);if(p.side==='bottom')expect(p.top).toBeGreaterThanOrEqual(anchor.bottom);if(p.side==='top')expect(p.top+140).toBeLessThanOrEqual(anchor.top);const tipX=p.left+p.arrow+1;expect(tipX).toBeGreaterThanOrEqual(anchor.left);expect(tipX).toBeLessThanOrEqual(anchor.right)}expect(placeHelpBubble(rect(10,100,380,800),bounds,140).showArrow).toBe(false)});

test('song detail keeps compact artwork and creation action above floating navigation',async({page})=>{
 await mockApi(page,'accepted');
 await page.setViewportSize({width:390,height:844});
 await page.goto('/#/search');await page.getByRole('textbox',{name:'Поиск песни'}).fill('Test song');
 await page.getByRole('button',{name:'Test song two',exact:true}).click();
 const detail=page.locator('.ds-song-detail'),create=detail.getByRole('button',{name:'Создать караоке',exact:true}),cover=detail.locator('.artwork.large'),nav=page.getByRole('navigation');
 await expect(create).toBeEnabled();await expect(detail.locator('.ds-song-action-slot')).toHaveCSS('margin-top','0px');await expect(detail.locator('.ds-song-action-slot')).toHaveCSS('margin-bottom','0px');await expect(create).toHaveCSS('position','static');await expect(detail.locator('.ds-song-byline .ds-song-duration')).toHaveText('0:08');
 await detail.locator('h1').evaluate(el=>{el.textContent='В Беларуси Новый год — очень длинное название песни'});
 for(const viewport of [{width:390,height:844},{width:320,height:664}]){
  await page.setViewportSize(viewport);await page.evaluate(()=>window.scrollTo(0,0));
  await expect(create).toBeInViewport({ratio:1});
  const b=(await create.boundingBox())!,n=(await nav.boundingBox())!,a=(await cover.boundingBox())!,d=(await detail.boundingBox())!;
  expect(n.y-(b.y+b.height)).toBeGreaterThanOrEqual(11);expect(b.height).toBeGreaterThanOrEqual(44);
  expect(a.width).toBeLessThanOrEqual(d.width);expect(a.width).toBeCloseTo(a.height,0);expect(a.height).toBeLessThanOrEqual(viewport.height*.38+1);expect(b.y).toBeGreaterThanOrEqual(a.y+a.height);
  expect(await page.evaluate(()=>window.scrollY)).toBe(0);
 }
});

test('legacy TEXT waits for alignment, then uses the identical timed player',async({page})=>{
 await mockApi(page);let ready=false;
 const text='First generated line\n\nSecond generated line',lines=[{text:'First generated line',startMs:100,endMs:null,startOrigin:'aligned'},{text:'Second generated line',startMs:3000,endMs:null,startOrigin:'aligned'}];
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:ready?{state:'available',format:'LRC',source:'yandex',timing:'line',timingOrigin:'aligned',reviewRequired:true,modelRevision:'a'.repeat(40),sourceBaseHash:'b'.repeat(64),text,lines}:{state:'available',format:'TEXT',timing:'none',text,lines:[]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByText('Синхронизируем текст…',{exact:true})).toBeVisible();
 await expect(page.locator('.karaoke-lyrics .lyric-text')).toHaveCount(0);await expect(page.getByRole('button',{name:'Запросить текст'})).toHaveCount(0);
 await page.getByRole('button',{name:'Пауза',exact:true}).click();await expect(page.getByRole('button',{name:'Продолжить воспроизведение',exact:true})).toHaveCount(0);ready=true;await page.getByRole('button',{name:'Повторить загрузку текста'}).click();
 const lyrics=page.locator('.karaoke-lyrics.timed'),slider=page.getByRole('slider',{name:'Позиция песни'});
 await expect(lyrics.getByRole('button')).toHaveCount(2);await expect(page.getByText('Синхронизируем текст…',{exact:true})).toHaveCount(0);
 await lyrics.getByRole('button',{name:'Second generated line'}).click();await expect(slider).toHaveValue('3');
 await expect(page.getByRole('button',{name:'Записать видео',exact:true})).toBeVisible();
 await expect(page.locator('.karaoke-lyrics.plain')).toHaveCount(0);
});

test('song end hides recording entry and sing again starts from the beginning with existing media',async({page})=>{
 const mock=await mockApi(page);await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await page.getByRole('button',{name:'Пауза',exact:true}).click();
 const slider=page.getByRole('slider',{name:'Позиция песни'}),record=page.getByRole('button',{name:'Записать видео',exact:true}),again=page.getByRole('button',{name:'Спеть песню заново',exact:true});
 await expect(record).toBeVisible();await expect(again).toHaveCount(0);await slider.press('End');
 await expect(again).toBeVisible();await expect(record).toHaveCount(0);
 await again.click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await expect(again).toHaveCount(0);await expect(record).toBeVisible();
 await expect.poll(async()=>Number(await slider.inputValue())).toBeLessThan(3);expect(mock.media).toBe(2);
});

test('finished song buttons share symmetric internal insets',async({page})=>{await mockApi(page);await page.setViewportSize({width:320,height:664});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await page.getByRole('button',{name:'Пауза',exact:true}).click();await page.getByRole('slider',{name:'Позиция песни'}).press('End');const panel=page.locator('.karaoke-end-panel');await expect(panel).toBeVisible();const buttons=panel.getByRole('button');await expect(buttons).toHaveCount(5);for(const selector of ['.karaoke-end-replay','.karaoke-end-share','.karaoke-end-artist','.karaoke-end-search'])await expect(panel.locator(selector)).toHaveCount(1);const radio=panel.getByRole('region',{name:'Что спеть дальше',exact:true});await expect(radio.getByRole('button',{name:'Дальше',exact:true})).toHaveCount(1);await expect(radio.getByRole('switch',{name:'Непрерывное караоке',exact:true})).not.toBeChecked();await expect(panel.getByRole('button',{name:'Поделиться песней',exact:true})).toBeVisible();const next=radio.getByRole('button',{name:'Дальше',exact:true});await expect(next).toHaveClass('karaoke-next-trigger');const nextBox=(await next.boundingBox())!;expect(nextBox.width).toBeGreaterThan(nextBox.height*1.3);expect(nextBox.height).toBeGreaterThanOrEqual(48);for(const button of await buttons.all()){if(await button.getAttribute('class')==='karaoke-next-trigger')continue;await expect(button).toHaveCSS('padding-left','16px');await expect(button).toHaveCSS('padding-right','16px');expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48)}const artist=panel.locator('.karaoke-end-artist'),name=artist.locator('.karaoke-end-artist-name'),arrow=artist.locator('.karaoke-end-arrow');const b=(await artist.boundingBox())!,n=(await name.boundingBox())!,a=(await arrow.boundingBox())!;expect(n.x-b.x).toBeCloseTo(16,0);expect(b.x+b.width-a.x-a.width).toBeCloseTo(16,0);await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)});

test('compact karaoke lays out long lyric wraps without overlap and preserves normal sizing', async ({page}) => {
 const words=[
  'За горизонтом всё ещё светится широкая полоса вечернего неба',
  'Здесь мелодия тянется над крышами, и мы поём её до рассвета',
  'СверхдлиннаяСтрокаБезПробеловЧтобыПроверитьПереносНаКомпактномЭкране',
  'Последний куплет снова возвращает нас туда, где всё начиналось. '.repeat(8).trim(),
 ];
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.setViewportSize({width:320,height:568});
 await mockApi(page);
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({
  json:{state:'available',format:'LRC',timing:'line',lines:words.map((text,i)=>({text,startMs:i*2000,endMs:(i+1)*2000,startOrigin:'source'}))},
  headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'},
 }));
 await page.goto('/');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await page.getByRole('button',{name:'Пауза',exact:true}).click();
 const stage=page.getByLabel('Текст песни',{exact:true});
 const current=stage.locator('button[aria-current=true] .lyric-text');
 const size=()=>current.evaluate(el=>parseFloat(getComputedStyle(el).fontSize));

 for(const viewport of [{width:320,height:568},{width:375,height:667},{width:390,height:550}]){
  await page.setViewportSize(viewport);
  for(const text of words.slice(1,3)){
   await stage.getByRole('button',{name:text,exact:true}).click();
   await expect(current).toHaveText(text);
   const measure=()=>stage.evaluate(el=>{
    const stageBox=el.getBoundingClientRect();
    const rows=Array.from(el.querySelectorAll<HTMLButtonElement>('button.lyric')).map(button=>{
     const span=button.querySelector('.lyric-text')!,style=getComputedStyle(span),box=button.getBoundingClientRect();
     const range=document.createRange();
     range.selectNodeContents(span);
     const rects=Array.from(range.getClientRects());
     const tops=Array.from(new Set(rects.map(rect=>rect.top))).sort((a,b)=>a-b);
     return {top:box.top,bottom:box.bottom,wraps:tops.length,
      lineHeight:parseFloat(style.lineHeight),fontSize:parseFloat(style.fontSize),
      rowGap:tops.length>1?Math.min(...tops.slice(1).map((top,i)=>top-tops[i])):Infinity,
      fits:rects.every(rect=>rect.left>=stageBox.left-1&&rect.right<=stageBox.right+1)};
    });
    const active=el.querySelector('[aria-current=true]')!.getBoundingClientRect();
    return {rows,visible:active.top>=stageBox.top-1&&(active.height>el.clientHeight?active.top<stageBox.top+2:active.bottom<=stageBox.bottom+1)};
   });
   expect(await size()).toBeGreaterThanOrEqual(24);
   expect(await size()).toBeLessThanOrEqual(30);
   await expect.poll(async()=>(await measure()).visible).toBe(true);
   const geometry=await measure();
   expect(geometry.rows.slice(0,3).every(row=>row.wraps>1)).toBe(true);
   for(const [i,row] of geometry.rows.entries()){
    expect(row.fits).toBe(true);
    expect(row.lineHeight/row.fontSize).toBeGreaterThanOrEqual(1.3);
    expect(row.rowGap).toBeGreaterThanOrEqual(row.fontSize);
    if(i>0)expect(row.top).toBeGreaterThanOrEqual(geometry.rows[i-1].bottom-1);
   }
  }
 }
 // For a cue taller than the whole stage, start at the beginning, not
 // the middle, and leave the lower words in the scrollable stream.
 await page.setViewportSize({width:320,height:568});
 await page.getByRole('slider',{name:'Позиция песни'}).fill('6.2');
 await expect(current).toHaveText(words[3]);
 await expect.poll(()=>current.evaluate(el=>{
  const viewport=el.closest('.karaoke-lyrics')!,row=el.parentElement!;
  return row.offsetHeight>viewport.clientHeight&&Math.abs(row.getBoundingClientRect().top-viewport.getBoundingClientRect().top)<=2;
 })).toBe(true);
 await page.setViewportSize({width:430,height:850});
 await expect.poll(size).toBeCloseTo(32,0);
});

for(const width of [320,390]){
 test(`play and pause glyphs are centered in the circular transport at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:width===320?568:664});
  await mockApi(page);
  await page.goto('/');
  await page.getByRole('button',{name:'Test song one',exact:true}).click();
  const pause=page.getByRole('button',{name:'Пауза',exact:true});
  const play=page.getByRole('button',{name:'Воспроизвести',exact:true});
  async function centered(button:typeof pause,checkPauseInk=false){
   await expect(button).toBeVisible();
   await expect(button).toHaveCSS('padding','0px');
   await expect(button).toHaveCSS('appearance','none');
   const geometry=await button.evaluate((el,checkInk)=>{
    const icon=el.querySelector('svg')!;
    const a=el.getBoundingClientRect(),b=icon.getBoundingClientRect();
    const ink=icon.getBBox();
    const view=icon.viewBox.baseVal;
    return {dx:b.x+b.width/2-a.x-a.width/2,dy:b.y+b.height/2-a.y-a.height/2,
     square:a.width-a.height,inkDx:checkInk?ink.x+ink.width/2-view.x-view.width/2:0,
     inkDy:checkInk?ink.y+ink.height/2-view.y-view.height/2:0};
   },checkPauseInk);
   for(const delta of Object.values(geometry))expect(Math.abs(delta)).toBeLessThanOrEqual(0.5);
  }
  await centered(pause,true);
  await pause.click();
  await centered(play);
 });
}

for(const width of [320,390]){
 test(`paused karaoke keeps lyrics unobstructed and only the bottom Play at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:width===320?568:844});
  const api=await mockApi(page);
  await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'Ready lyric',startMs:100,endMs:900,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
  await page.goto('/');
  await page.getByRole('button',{name:'Test song one',exact:true}).click();
  const pause=page.getByRole('button',{name:'Пауза',exact:true});
  const play=page.getByRole('button',{name:'Воспроизвести',exact:true});
  const lyrics=page.getByLabel('Текст песни',{exact:true});
  const slider=page.getByRole('slider',{name:'Позиция песни'});
  const screen=page.locator('.karaoke-screen');
  const assertClear=async()=>{
   await expect(screen.locator('.karaoke-resume-layer,.karaoke-resume-overlay,.karaoke-resume-scrim,.karaoke-resume-visible')).toHaveCount(0);
   await expect(screen.getByRole('button',{name:'Продолжить воспроизведение',exact:true})).toHaveCount(0);
  };
  await expect(lyrics.getByRole('button',{name:'Ready lyric',exact:true})).toBeVisible();
  await expect(pause).toBeVisible();await assertClear();
  await pause.click();await expect(play).toHaveCount(1);await expect(play).toBeEnabled();await assertClear();
  await expect(screen.locator('.karaoke-dock').getByRole('button',{name:'Воспроизвести',exact:true})).toBeVisible();
  await lyrics.getByRole('button',{name:'Ready lyric',exact:true}).click();await expect(slider).toHaveValue('0.1');
  await play.click();await expect(pause).toBeVisible();await assertClear();
  await pause.click();await expect(play).toBeEnabled();await assertClear();
  await play.click();await expect(pause).toBeVisible();await assertClear();
  await pause.click();await slider.press('End');
  await expect(page.locator('.karaoke-end-panel')).toBeVisible();await assertClear();
  expect(api.media).toBe(2);
 });
}

test('karaoke dock stays hidden while stems and initial lyrics load, then fades in without reflow',async({page})=>{
 await mockApi(page);await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'no-preference'});
 let releaseStems!:()=>void,releaseLyrics!:()=>void;
 const stemsGate=new Promise<void>(resolve=>{releaseStems=resolve}),lyricsGate=new Promise<void>(resolve=>{releaseLyrics=resolve});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/(instrumental|vocals)(?:\?|$)/,async r=>{await stemsGate;await r.fallback()});
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,async r=>{await lyricsGate;await r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'Ready lyric',startMs:100,endMs:900,startOrigin:'source'}]},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}})});
 try{
  await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
  const dock=page.locator('.karaoke-dock'),timeline=page.locator('.karaoke-timeline'),resume=page.getByRole('button',{name:'Продолжить воспроизведение',exact:true});
  await expect(page.locator('.stem-loading')).toBeVisible();await expect(dock).toBeHidden();await expect(dock).toHaveAttribute('inert','');await expect(timeline).toBeHidden();await expect(resume).toHaveCount(0);
  await expect(page.getByRole('region',{name:'Микшер'})).toHaveCount(0);await expect(page.getByRole('button',{name:'В любимое',exact:true})).toHaveCount(0);
  releaseStems();await expect(page.getByText('Загрузка текста…',{exact:true})).toBeVisible();
  await expect(dock).toBeHidden();await expect(dock).toHaveAttribute('aria-hidden','true');await expect(page.getByRole('slider',{name:'Позиция песни'})).toHaveCount(0);
  const geometry=()=>dock.evaluate(el=>{const {y,height}=el.getBoundingClientRect();return {y,height}});const before=await geometry();
  releaseLyrics();await expect(page.getByRole('button',{name:'Ready lyric',exact:true})).toBeVisible();await expect(dock).toBeVisible();
  await expect(dock).not.toHaveAttribute('inert','');await expect(dock).toHaveAttribute('aria-hidden','false');await expect(dock).toHaveCSS('animation-name','karaoke-dock-reveal');await expect(dock).toHaveCSS('opacity','1');
  await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled();await expect(page.getByRole('region',{name:'Микшер'})).toBeVisible();
  const after=await geometry();expect(after.y).toBeCloseTo(before.y,0);expect(after.height).toBeCloseTo(before.height,0);
  await page.emulateMedia({reducedMotion:'reduce'});await expect(dock).toHaveCSS('animation-name','none');await expect(dock).toHaveCSS('opacity','1');
 }finally{releaseStems();releaseLyrics()}
});

 test('player coach stays above lyrics and highlights both pitch and speed in one outline',async({page})=>{
 await mockApi(page);
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,async r=>r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:Array.from({length:6},(_,i)=>({text:'Coach lyric '+i,startMs:i*1000,endMs:(i+1)*1000,startOrigin:'source'}))},headers:{'Access-Control-Allow-Origin':r.request().headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true'}}));
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();await page.getByRole('button',{name:'Пауза',exact:true}).click();
 await expect(page.locator('.karaoke-lyrics button.lyric')).toHaveCount(6);await expect(page.getByRole('button',{name:'Повысить тональность',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Подсказки плеера',exact:true}).click();const tip=page.locator('.player-coach-panel');await expect(tip).toBeVisible();
 for(let i=0;i<10&&await tip.getAttribute('data-step')!=='lyrics';i++)await tip.getByRole('button',{name:'Далее',exact:true}).click();await expect(tip).toHaveAttribute('data-step','lyrics');
 await expect.poll(()=>tip.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+Math.min(20,r.height/2)))})).toBe(true);
 for(let i=0;i<10&&await tip.getAttribute('data-step')!=='pitch';i++)await tip.getByRole('button',{name:'Далее',exact:true}).click();await expect(tip).toHaveAttribute('data-step','pitch');const outline=page.locator('.player-coach-group-outline'),panels=page.locator('.karaoke-mix-tools .karaoke-pitch');await expect(outline).toBeVisible();await expect(panels).toHaveCount(2);await expect.poll(async()=>{const o=await outline.boundingBox(),p=await panels.nth(0).boundingBox(),s=await panels.nth(1).boundingBox();return !!o&&!!p&&!!s&&[p,s].every(b=>o.x<=b.x+1&&o.y<=b.y+1&&o.x+o.width>=b.x+b.width-1&&o.y+o.height>=b.y+b.height-1)}).toBe(true);await tip.getByRole('button',{name:'Закрыть подсказки',exact:true}).click();await expect(outline).toHaveCount(0);
 });
