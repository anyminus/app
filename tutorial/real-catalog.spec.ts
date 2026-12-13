import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
const chosen={id:'47615319',title:'Еврейский портной',artist:'Михаил Шуфутинский'};
test('real guest catalog, choose and start the exact song',async({page})=>{
 const out='tutorial-raw';mkdirSync(out,{recursive:true});
 // No routes, mocked APIs, invented catalog entries, fake lyrics, or account session.
 await page.setViewportSize({width:390,height:844});
 await page.goto('https://anyminus.github.io/app/',{waitUntil:'domcontentloaded'});
 const search=page.getByRole('button',{name:'Найти песню',exact:true});await expect(search).toBeVisible({timeout:30000});
 const session=await page.context().newCDPSession(page);const frames:Array<{file:string,t:number}>=[],events:Array<{t:number,x:number,y:number,label:string}>=[];let start=Date.now(),id=0;
 const elapsed=()=>Math.max(0,(Date.now()-start)/1000);
 const snapshot=async()=>{const file=String(id++).padStart(6,'0')+'.jpg';const t=elapsed();await page.screenshot({path:out+'/'+file,type:'jpeg',quality:98});frames.push({file,t});return t};
 session.on('Page.screencastFrame',async e=>{const t=elapsed();try{const file=String(id++).padStart(6,'0')+'.jpg';writeFileSync(out+'/'+file,Buffer.from(e.data,'base64'));frames.push({file,t})}finally{await session.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{})}});
 const tap=async(locator:typeof search,label:string)=>{await expect(locator).toBeVisible();const b=await locator.boundingBox();if(!b)throw Error('Missing target '+label);events.push({t:elapsed(),x:(b.x+b.width/2)/390,y:(b.y+b.height/2)/844,label});await locator.click();};
 await snapshot();await session.send('Page.startScreencast',{format:'jpeg',quality:96,maxWidth:780,maxHeight:1688,everyNthFrame:1});
 try{
  await page.waitForTimeout(1700);await tap(search,'Поиск песни');const input=page.getByRole('textbox',{name:'Поиск песни'});await expect(input).toBeVisible({timeout:12000});
  await input.pressSequentially(chosen.title,{delay:75});const rows=page.getByRole('button',{name:chosen.title,exact:true});
  await expect(rows.first()).toBeVisible({timeout:25000});await input.blur();
  // Select only the uniquely identifiable matching artist where the real UI exposes that row.
  let row=rows.first();if(await rows.count()>1){const matching=rows.filter({has:page.getByText(chosen.artist,{exact:true})});if(await matching.count()===1)row=matching;else throw Error('Ambiguous public search results for selected song');}
  const resultTime=await snapshot();await page.waitForTimeout(1400);await tap(row,'Выбор песни');
  await expect.poll(()=>page.url(),{timeout:15000}).toContain('/track/'+chosen.id);
  const pause=page.getByRole('button',{name:'Пауза',exact:true}),play=page.getByRole('button',{name:'Воспроизвести',exact:true}),seek=page.getByRole('slider',{name:'Позиция песни'});
  await expect(seek).toBeEnabled({timeout:45000});
  if(!(await pause.isVisible())){await expect(play).toBeEnabled();await tap(play,'Воспроизведение');}
  await expect(pause).toBeVisible({timeout:10000});await expect.poll(async()=>Number(await seek.inputValue()),{timeout:12000}).toBeGreaterThan(.1);
  const playingTime=await snapshot();await page.waitForTimeout(7200);await expect.poll(async()=>Number(await seek.inputValue()),{timeout:5000}).toBeGreaterThan(3);
  const endTime=await snapshot();await session.send('Page.stopScreencast');
  frames.sort((a,b)=>a.t-b.t);expect(frames.length).toBeGreaterThan(20);
  const selection=events.find(e=>e.label==='Выбор песни')!.t;
  // Retain genuine typing and interactions. Omit only long network waits between
  // completed input and rendered results, and between selection and playback.
  const segments=[{from:0,to:Math.min(resultTime,events[0].t+3.1),output:4.7},{from:Math.max(resultTime-.15,selection-1.6),to:selection+.35,output:2.1},{from:Math.max(selection+.35,playingTime-.5),to:endTime,output:8.2}];
  writeFileSync(out+'/timeline.json',JSON.stringify({duration:15,track:chosen,screen:{width:390,height:844},frames,events,segments,data:'Live public guest catalog, actual playback, no account, no network mocks',lyricsVisible:await page.locator('.karaoke-lyrics .lyric').count()>0,capture:'Chromium CDP variable capture cadence'},null,2));
  console.log('Verified exact live track '+chosen.id+'; '+frames.length+' frames; '+events.length+' actions');
 }finally{await session.send('Page.stopScreencast').catch(()=>{});}
});