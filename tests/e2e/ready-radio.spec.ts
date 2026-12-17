import {test,expect,type Page} from '@playwright/test';
import {mockApi,songs} from './fixture';

async function setup(page:Page,enabled:boolean,kind:'normal'|'empty'|'paginated'='normal'){
 if(enabled)await page.addInitScript(()=>localStorage.setItem('anyminus:karaoke-autoplay-v1','true'));
 const api=await mockApi(page,'guest',true);
 const ready=songs.map((item,index)=>({...item,pairOperationId:'00000000-0000-4000-8000-'+String(index+1).padStart(12,'0'),durationMs:8000,karaokeAvailable:true}));
 const calls:URL[]=[];
 await page.route(/\/demo\/catalog\/media\/[^/]+\/lyrics(?:\?|$)/,r=>{
  const slot=new URL(r.request().url()).pathname.split('/').at(-2)?.at(-1);
  return r.fulfill({json:{state:'available',format:'LRC',timing:'line',lines:[{text:'Radio first '+slot,startMs:0,endMs:1100,startOrigin:'source'},{text:'Radio following '+slot,startMs:1200,endMs:7300,startOrigin:'source'}]},headers:{'access-control-allow-origin':r.request().headers().origin||'http://127.0.0.1:4173','access-control-allow-credentials':'true'}});
 });
 await page.route(/^https:\/\/[^/]+\/v1\/karaoke\/recommendations(?:\?|$)/,async route=>{
  const req=route.request(),headers={'access-control-allow-origin':req.headers().origin||'http://127.0.0.1:4173','access-control-allow-methods':'GET, OPTIONS','access-control-allow-headers':'authorization,content-type'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  const url=new URL(req.url());calls.push(url);
  const hasCursor=url.searchParams.has('cursor');
  const firstPage=kind==='paginated'&&!hasCursor;
  return route.fulfill({json:{schemaVersion:1,items:kind==='empty'?[]:firstPage?[ready[0],{...ready[2],karaokeAvailable:false}]:[ready[0],{...ready[2],karaokeAvailable:false},ready[1]],nextCursor:firstPage?'page_2':null},headers});
 });
 await page.goto('/');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 return {api,calls};
}
test('ready radio advances on natural end once and preserves back to the catalog',async({page})=>{
 const {calls,api}=await setup(page,true,'paginated');
 await expect(page.locator('.karaoke-next-card .karaoke-next-title')).toHaveText('Test song two',{timeout:15000});
 await expect(page).toHaveURL(/#\/track\/102$/,{timeout:10000});
 await expect(page.getByRole('heading',{name:'Test song two',exact:true})).toBeVisible();
 const player=page.getByRole('region',{name:'Плеер караоке'});
 await expect(player.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await expect(player.locator('.karaoke-lyrics [aria-current="true"]')).toHaveText('Radio following 2',{timeout:7000});
 expect(calls).toHaveLength(2);
 expect(calls.map(x=>x.searchParams.get('trackId'))).toEqual(['101','101']);
 expect(calls.map(x=>x.searchParams.get('cursor'))).toEqual([null,'page_2']);
 expect(api.enqueued).toBe(0);
 await page.getByRole('button',{name:'Назад',exact:true}).click();
 await expect(page).toHaveURL(/#\/home$/);
});
test('pause and seek to end never trigger autoplay, manual Next survives empty recommendations',async({page})=>{
 const {calls,api}=await setup(page,true,'empty');
 const player=page.getByRole('region',{name:'Плеер караоке'});
 await player.getByRole('button',{name:'Пауза',exact:true}).click();
 await player.getByRole('slider',{name:'Позиция песни'}).press('End');
 await expect(page.getByText('Песня закончилась',{exact:true})).toBeVisible();
 expect(calls).toHaveLength(0);
 await player.getByRole('button',{name:'Дальше',exact:true}).click();
 await expect(player.getByText('Больше готовых рекомендаций нет',{exact:true})).toBeVisible();
 expect(calls).toHaveLength(1);
 expect(api.enqueued).toBe(0);
 await expect(page).toHaveURL(/#\/track\/101$/);
});
test('autoplay defaults off and a guest can opt in or continue manually',async({page})=>{
 const {calls}=await setup(page,false);
 const player=page.getByRole('region',{name:'Плеер караоке'});
 await expect(player.getByText('Песня закончилась',{exact:true})).toBeVisible({timeout:15000});
 const toggle=player.getByRole('switch',{name:'Непрерывное караоке',exact:true});
 await expect(toggle).not.toBeChecked();
 expect(calls).toHaveLength(0);
 await toggle.click();
 await expect(toggle).toBeChecked();
 await player.getByRole('button',{name:'Дальше',exact:true}).click();
 await expect(page).toHaveURL(/#\/track\/102$/,{timeout:10000});
});

test('network loss cancels a visible scheduled transition without losing the completed song',async({page})=>{
 const {calls,api}=await setup(page,true);
 const player=page.getByRole('region',{name:'Плеер караоке'});
 await expect(player.getByRole('button',{name:'Отменить автопереход'})).toBeVisible({timeout:15000});
 await page.evaluate(()=>{
  Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
  window.dispatchEvent(new Event('offline'));
 });
 await expect(player.getByText('Нет соединения. Нажмите «Далее», когда сеть вернётся.',{exact:true})).toBeVisible();
 await expect(player.getByRole('button',{name:'Отменить автопереход'})).toHaveCount(0);
 await expect(page).toHaveURL(/#\/track\/101$/);
 expect(calls).toHaveLength(1);
 expect(api.enqueued).toBe(0);
});

 test('manual next is right of playback and has its own coaching step',async({page})=>{
 const {calls}=await setup(page,true);const player=page.getByRole('region',{name:'Плеер караоке'});await player.getByRole('button',{name:'Пауза',exact:true}).click();const next=player.getByRole('button',{name:'Следующее караоке',exact:true});await expect(next).toBeVisible();await expect(player.locator('.transport-right > button').first()).toHaveAttribute('aria-label','Следующее караоке');for(const width of [320,390]){await page.setViewportSize({width,height:844});const n=(await next.boundingBox())!,p=(await player.locator('.play-main').boundingBox())!,f=(await player.getByRole('button',{name:'В любимое',exact:true}).boundingBox())!;expect(n.x).toBeGreaterThanOrEqual(p.x+p.width-1);expect(n.x+n.width).toBeLessThanOrEqual(f.x+1)}
 await player.getByRole('button',{name:'Подсказки плеера',exact:true}).click();const tip=player.locator('.player-coach-panel');await expect(tip).toBeVisible();for(let i=0;i<10&&await tip.getAttribute('data-step')!=='next';i++)await tip.getByRole('button',{name:'Далее',exact:true}).click();await expect(tip).toHaveAttribute('data-step','next');await expect(next).toHaveAttribute('data-player-coach-target','true');await tip.getByRole('button',{name:'Закрыть подсказки',exact:true}).click();expect(calls).toHaveLength(0);await next.click();await expect(page).toHaveURL(/#\/track\/102$/,{timeout:10000});
 });

test('manual Next recovers from a transient recommendation failure using verified catalog rows',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('anyminus:karaoke-autoplay-v1','true'));
 await mockApi(page,'guest',true);
 await page.route(/^https:\/\/[^/]+\/v1\/karaoke\/recommendations(?:\?|$)/,r=>r.fulfill({status:503,json:{error:'catalog_unavailable'},headers:{'access-control-allow-origin':'*'}}));
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\?/,async r=>{
  const url=new URL(r.request().url());
  if(url.searchParams.get('limit')==='100'&&url.searchParams.has('seed')){
   const items=songs.map((item,index)=>({...item,pairOperationId:'00000000-0000-4000-8000-'+String(index+1).padStart(12,'0'),karaokeAvailable:index===1,lyricsFormat:index===1?'LRC':'TEXT'}));
   return r.fulfill({json:{items,nextCursor:null},headers:{'access-control-allow-origin':'*'}});
  }
  return r.fallback();
 });
 await page.goto('/');
 await page.getByRole('button',{name:'Test song one',exact:true}).click();
 const player=page.getByRole('region',{name:'Плеер караоке'});
 await player.getByRole('button',{name:'Пауза',exact:true}).click();
 await player.getByRole('button',{name:'Следующее караоке',exact:true}).click();
 await expect(page).toHaveURL(/#\/track\/102$/,{timeout:15000});
});

test('system next opens ready karaoke with autoplay off and previous returns to the played track',async({page})=>{
 await page.addInitScript(()=>{
  const handlers:Record<string,(()=>void)|null>={};
  const session={metadata:null,playbackState:'none',setActionHandler(action:string,handler:typeof handlers[string]){handlers[action]=handler},setPositionState(){}};
  Object.defineProperty(navigator,'mediaSession',{configurable:true,value:session});
  Object.defineProperty(window,'__radioMedia',{value:handlers});
 });
 const {api,calls}=await setup(page,false);
 const action=async(name:string)=>{
  await expect.poll(()=>page.evaluate(name=>typeof (window as any).__radioMedia[name],name)).toBe('function');
  await page.evaluate(name=>(window as any).__radioMedia[name](),name);
 };
 await action('nexttrack');
 await expect(page).toHaveURL(/#\/track\/102$/,{timeout:10000});
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 await action('previoustrack');
 await expect(page).toHaveURL(/#\/track\/101$/,{timeout:10000});
 await expect(page.getByRole('button',{name:'Пауза',exact:true})).toBeVisible();
 expect(calls.map(x=>x.searchParams.get('trackId'))).toEqual(['101']);
 expect(api.enqueued).toBe(0);
 await page.getByRole('button',{name:'Назад',exact:true}).click();
 await expect(page).toHaveURL(/#\/home$/);
});
