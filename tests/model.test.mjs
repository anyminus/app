import {test} from 'node:test';import assert from 'node:assert/strict';import {defaults,clampVolume,parseRoute,formatTime} from '../src/model.mjs';test('independent default mixer values',()=>{assert.deepEqual(defaults,{music:100,vocals:15});assert.equal(clampVolume(125),100);assert.equal(clampVolume(-5),0)});test('lyrics timing and deep links',()=>{assert.deepEqual(parseRoute('#/artist/luna'),{page:'artist',id:'luna'});assert.equal(formatTime(96),'1:36')});
import {registerProfileTap,addPlaylist,renamePlaylist,deletePlaylist,addTrack,removeTrack} from '../src/playlists.mjs';
test('five profile taps within four seconds, expired sequence resets',()=>{let p={count:0,startedAt:0};for(let i=0;i<5;i++)p=registerProfileTap(p,1000+i*300);assert.equal(p.count,5);assert.equal(registerProfileTap(p,6000).count,1);});
test('playlist CRUD and no duplicate tracks',()=>{let p=addPlaylist([],'new','  Вечер  ');assert.equal(p.at(-1).name,'Вечер');p=renamePlaylist(p,'new','Хиты');p=addTrack(p,'new','123');p=addTrack(p,'new','123');p=addTrack(p,'new','bad');assert.deepEqual(p.at(-1),{id:'new',name:'Хиты',trackIds:['123']});p=removeTrack(p,'new','123');assert.deepEqual(p.at(-1).trackIds,[]);p=deletePlaylist(p,'new');assert.deepEqual(p,[]);});

import {effectiveVolume} from '../src/mixer.mjs';
test('mute masks stored levels without changing them',()=>{const levels={music:73,vocals:28};assert.equal(effectiveVolume(levels.music,true),0);assert.equal(effectiveVolume(levels.vocals,false),28);assert.equal(effectiveVolume(levels.music,false),73);assert.equal(effectiveVolume(levels.vocals,true),0);assert.equal(effectiveVolume(0,false),0);});

import {moveItem} from '../src/order.mjs';import {movePlaylistTrack} from '../src/playlists.mjs';
test('reordering moves items without mutation, duplication or unknown IDs',()=>{const ids=['123','fly','more'];assert.deepEqual(moveItem(ids,'123','more'),['fly','more','123']);assert.deepEqual(moveItem(ids,'more','123'),['more','123','fly']);assert.deepEqual(ids,['123','fly','more']);assert.equal(moveItem(ids,'unknown','123'),ids);assert.equal(moveItem(ids,'123','123'),ids);const list=[{id:'p',name:'P',trackIds:ids},{id:'q',name:'Q',trackIds:['123']}];const next=movePlaylistTrack(list,'p','123','more');assert.deepEqual(next[0].trackIds,['fly','more','123']);assert.equal(next[1],list[1]);});

import {apiOrigin,createDemoApi,createControlApi,normalizeTracks,normalizeJob,mediaUrl} from '../src/api.mjs';
test('API routes and origin separation',async()=>{const calls=[];const fake=async(url,init)=>{calls.push({url,init});return new Response(JSON.stringify({items:[],nextCursor:null}),{status:200})};const origin='https://api.example.test';const api=createDemoApi(origin,fake);await api.catalog('100',undefined,undefined);await api.search(' тест ',undefined,undefined);await api.enqueue({providerTrackId:'123',title:'Demo',artist:'Demo',durationMs:96000},'synthetic-token');await api.status('123','synthetic-token');assert.equal(new URL(calls[0].url).pathname,'/demo/catalog');assert.equal(new URL(calls[0].url).searchParams.get('limit'),'100');assert.equal(new URL(calls[1].url).searchParams.get('q'),'тест');assert.equal(calls[1].init.headers.Authorization,undefined);assert.equal(calls[2].init.method,'POST');assert.equal(JSON.parse(calls[2].init.body).providerTrackId,'123');assert.equal(calls[3].init.headers.Authorization,'Bearer synthetic-token');const control=createControlApi(origin,fake);await control.remove('synthetic-id','synthetic-token');assert.equal(calls[4].init.method,'DELETE');assert.throws(()=>apiOrigin(origin+'/app/'));assert.throws(()=>apiOrigin('http://api.example.test'));assert.equal(normalizeTracks({items:[{providerTrackId:'123',title:'Demo',artist:'Demo',durationMs:96000}]})[0].durationMs,96000);assert.throws(()=>normalizeJob({state:'invented'}));assert.throws(()=>mediaUrl(origin,'00000000-0000-4000-8000-000000000000','vocals','https://other.example.test/demo/catalog/media/00000000-0000-4000-8000-000000000000/vocals'));});

import {toggleFavoritePlaylist,pruneFavoritePlaylists} from '../src/playlists.mjs';
test('playlist favorites are independent, unique and pruned after deletion',()=>{const a=toggleFavoritePlaylist([],'top');assert.deepEqual(a,['top']);const b=toggleFavoritePlaylist(a,'Рок');assert.deepEqual(b,['Рок','top']);assert.deepEqual(toggleFavoritePlaylist(b,'top'),['Рок']);assert.deepEqual(pruneFavoritePlaylists(b,[{id:'top'}]),['top']);assert.equal(pruneFavoritePlaylists(a,[{id:'top'}]),a);});

import {normalizeStoredLyrics,retryLyricsStatus} from '../src/lyrics.mjs';
test('stored lyrics distinguish timed, pending alignment, absent and transient states',()=>{const line={text:'test line',startMs:100,endMs:null,startOrigin:'source'};assert.deepEqual(normalizeStoredLyrics({state:'available',format:'LRC',timing:'line',lines:[{...line,startMs:200},line,{...line,startMs:300,startOrigin:'inferred'}]},1000).lines.map(l=>l.startMs),[100,200]);assert.deepEqual(normalizeStoredLyrics({state:'available',format:'TEXT',timing:'none',text:'one\ntwo',lines:[]},1000),{state:'pending_alignment',lines:[],text:''});assert.equal(normalizeStoredLyrics({state:'absent',format:'LRC',lines:[]},1000).state,'absent');assert.equal(retryLyricsStatus(503),true);assert.equal(retryLyricsStatus(401),false);assert.throws(()=>normalizeStoredLyrics({},1000));});

import {trackArtworkUrl} from '../src/artwork.mjs';
test('artwork URLs use stable approved API paths only',()=>{assert.equal(trackArtworkUrl('https://api.example.test','123'),'https://api.example.test/demo/artwork/123');assert.equal(trackArtworkUrl('https://api.example.test','../private'),null);assert.equal(trackArtworkUrl('https://api.example.test/path','123'),null);assert.equal(trackArtworkUrl('http://api.example.test','123'),null)});

test('anonymous session is reused and concurrent auth calls are deduplicated',async()=>{let calls=0;const api=createDemoApi('https://api.example.test',async()=>{calls++;return new Response(JSON.stringify({accessToken:'test',expiresIn:300}),{status:200})});const [a,b]=await Promise.all([api.auth(),api.auth()]);assert.equal(a.accessToken,b.accessToken);await api.auth();assert.equal(calls,1);api.invalidateAuth();await api.auth();assert.equal(calls,2)});
test('429 honors retry-after and prevents repeat network traffic',async()=>{let calls=0;const api=createDemoApi('https://api.example.test',async()=>{calls++;return new Response('{}',{status:429,headers:{'Retry-After':'30'}})});await assert.rejects(api.auth(),e=>e.status===429&&e.retryAfter===30000);await assert.rejects(api.auth(),e=>e.status===429&&e.retryAfter>0);assert.equal(calls,1)});

test('provider supplied artwork cannot select another origin or track',()=>{const origin='https://api.example.test';assert.equal(trackArtworkUrl(origin,'123','/demo/artwork/123'),origin+'/demo/artwork/123');assert.equal(trackArtworkUrl(origin,'123','https://other.example.test/cover'),null);assert.equal(trackArtworkUrl(origin,'123','/demo/artwork/456'),null);assert.equal(trackArtworkUrl(origin,'123',null),origin+'/demo/artwork/123');assert.equal(trackArtworkUrl(origin,'123','/demo/artwork/123?v=2'),origin+'/demo/artwork/123?v=2');assert.equal(trackArtworkUrl(origin,'123','https://avatars.yandex.net/get-music-content/123/200x200'),'https://avatars.yandex.net/get-music-content/123/200x200');assert.equal(normalizeTracks({items:[{providerTrackId:'123',title:'Title',artist:'Artist',durationMs:2000,coverUrl:origin+'/demo/artwork/123'}]})[0].coverUrl,origin+'/demo/artwork/123')});

test('search readiness is accepted only for explicit ready with a valid pair UUID',()=>{
 const id='00000000-0000-4000-8000-000000000001',track={providerTrackId:'123',title:'Track',artist:'Artist',durationMs:2000};
 for(const karaokeStatus of [undefined,null,{state:'unknown',pairOperationId:id},{state:'none',pairOperationId:id},{state:'running',pairOperationId:id},{state:'invalid',pairOperationId:id},{state:'ready'},{state:'ready',pairOperationId:'bad'}]){
  assert.equal(normalizeTracks({items:[{...track,pairOperationId:id,karaokeStatus}]})[0].pairOperationId,null);
 }
 assert.equal(normalizeTracks({items:[{...track,karaokeStatus:{state:'ready',pairOperationId:id}}]})[0].pairOperationId,id);
 assert.equal(normalizeTracks({items:[{...track,durationSeconds:2,pairOperationId:id}]},true)[0].pairOperationId,id);
 assert.equal(normalizeTracks({items:[{...track,coverUrl:null}]})[0].coverUrl,null);
 assert.equal(normalizeTracks({items:[track]})[0].coverUrl,undefined);
});

import {matchesArtist} from '../src/model.mjs';
test('artist credit matching is exact, case and whitespace normalized, and includes collaborations',()=>{assert.equal(matchesArtist(' ДЕЛЬФИН ','Дельфин'),true);assert.equal(matchesArtist('Другой, Дельфин','Дельфин'),true);assert.equal(matchesArtist('Дельфинчик','Дельфин'),false);assert.equal(matchesArtist('Артист Ё','артист е'),true);assert.equal(matchesArtist('Дельфин',''),false)});

import {artistPath} from '../src/model.mjs';
test('artist links keep unique provider IDs and old links remain readable',()=>{assert.equal(artistPath('Дельфин','42'),'/artist/'+encodeURIComponent('Дельфин')+'?author_id=42');assert.deepEqual(parseRoute('#'+artistPath('Дельфин','42')),{page:'artist',id:'Дельфин',author_id:'42'});assert.deepEqual(parseRoute('#/artist/Dolphin?author_id=bad'),{page:'artist',id:'Dolphin'});assert.notEqual(artistPath('Дельфин','42'),artistPath('Дельфин','43'));});

import {lyricScrollEase} from '../src/lyrics.mjs';
test('lyric spring scroll easing is bounded, monotone and exact at endpoints',()=>{assert.equal(lyricScrollEase(-1),0);assert.equal(lyricScrollEase(0),0);assert.equal(lyricScrollEase(1),1);assert.equal(lyricScrollEase(2),1);let prev=0;for(let i=1;i<=100;i++){const v=lyricScrollEase(i/100);assert.ok(v>=prev&&v<=1);prev=v}assert.ok(lyricScrollEase(.5)>.5)});

test('catalog lyrics format accepts only explicit TEXT, LRC, NONE or authoritative null',()=>{const sample={providerTrackId:'123',title:'Demo',artist:'Artist',durationMs:2000};for(const [value,expected] of [['TEXT','TEXT'],['LRC','LRC'],['NONE','NONE'],['absent',undefined],['plain',undefined],[null,null]])assert.equal(normalizeTracks({items:[{...sample,lyricsFormat:value}]})[0].lyricsFormat,expected)});

import {providerLyricsHint} from '../src/api.mjs';
test('provider lyric capability is separate and unknown is not absent',()=>{assert.equal(providerLyricsHint({lyricsSyncAvailable:false,lyricsTextAvailable:true}),'TEXT');assert.equal(providerLyricsHint({lyricsSyncAvailable:false,lyricsTextAvailable:false}),'NONE');assert.equal(providerLyricsHint({lyricsSyncAvailable:false,lyricsTextAvailable:false,lyricsAvailable:true}),'NONE');assert.equal(providerLyricsHint({providerLyricsFormat:'LRC',lyrics_available:true,lyrics_info:{has_available_sync_lyrics:false,has_available_text_lyrics:false}}),'NONE');assert.equal(providerLyricsHint({lyrics_info:{has_available_sync_lyrics:false,has_available_text_lyrics:true}}),'TEXT');assert.equal(providerLyricsHint({lyrics_info:{has_available_sync_lyrics:true,has_available_text_lyrics:false}}),'LRC');assert.equal(providerLyricsHint({lyricsTextAvailable:false}),undefined);assert.equal(providerLyricsHint({lyricsSyncAvailable:true}),'LRC')});

import {introCountdown} from '../src/lyrics.mjs';
test('intro countdown starts five seconds before first lyric, never for shorter intros',()=>{assert.equal(introCountdown(undefined,0),null);assert.equal(introCountdown(4999,0),null);assert.equal(introCountdown(4999,4),null);assert.equal(introCountdown(5000,0),5);assert.equal(introCountdown(30000,0),null);assert.equal(introCountdown(30000,24.999),null);assert.equal(introCountdown(30000,25),5);assert.equal(introCountdown(30000,26),4);assert.equal(introCountdown(30000,27),3);assert.equal(introCountdown(30000,28),2);assert.equal(introCountdown(30000,29.99),1);assert.equal(introCountdown(30000,30),null);assert.equal(introCountdown(30000,31),null);assert.equal(introCountdown(30000,NaN),null)});

import {publishedUpgrade} from '../src/release-version.mjs';
test('published release comparator rejects malformed, same and stale versions',()=>{const m=version=>({schemaVersion:1,version});assert.equal(publishedUpgrade('0.5.2',m('0.5.2')),null);assert.equal(publishedUpgrade('0.5.2',m('0.5.1')),null);assert.equal(publishedUpgrade('0.5.9',m('0.5.10')),'0.5.10');assert.equal(publishedUpgrade('0.5.9',m('0.6.0')),'0.6.0');assert.equal(publishedUpgrade('0.5.2',m('garbage')),null);assert.equal(publishedUpgrade('0.5.2',{version:'1.0.0'}),null);assert.equal(publishedUpgrade('0.5.2',null),null)});

test('intro countdown reports real seconds at changed tempo',()=>{assert.equal(introCountdown(30000,27.49,.5),null);assert.equal(introCountdown(30000,27.5,.5),5);assert.equal(introCountdown(30000,22.5,1.5),5);assert.equal(introCountdown(30000,24,1.2),5);assert.equal(introCountdown(9000,0,2),null);assert.equal(introCountdown(10000,0,2),5);assert.equal(introCountdown(30000,30,1.5),null)});

import {sharedTrackPath,readSharedPlayback,validateSharedPlayback} from '../src/sharedPlayback.mjs';
test('optional share presets round-trip and reject invalid or duplicate parameters',()=>{const settings={music:85,vocals:23,musicMuted:false,vocalsMuted:true,pitch:-4,speed:1.2};const path=sharedTrackPath('25218412',settings);assert.deepEqual(parseRoute('#'+path),{page:'track',id:'25218412',settings});assert.equal(sharedTrackPath('25218412'),'/track/25218412');assert.deepEqual(parseRoute('#/track/25218412?music=85'),{page:'track',id:'25218412'});assert.equal(readSharedPlayback(new URLSearchParams(path.split('?')[1]+'&speed=1.3')),null);assert.equal(validateSharedPlayback({...settings,pitch:7}),null);assert.equal(validateSharedPlayback({...settings,speed:1.25}),null);assert.equal(validateSharedPlayback({...settings,music:101}),null);assert.equal(validateSharedPlayback({...settings,vocals:NaN}),null);assert.equal(parseRoute('#/artist/Test?'+path.split('?')[1]).settings,undefined);});

test('shared playback accepts 2x and rejects above limit',()=>{const preset={music:100,vocals:15,musicMuted:false,vocalsMuted:false,pitch:0,speed:2};assert.deepEqual(parseRoute('#'+sharedTrackPath('123',preset)).settings,preset);assert.equal(validateSharedPlayback({...preset,speed:2.1}),null);assert.equal(introCountdown(30000,20,2),5)});

import {releaseHighlights} from '../src/release-version.mjs';
test('release highlights are optional, bounded plain text',()=>{assert.deepEqual(releaseHighlights({highlights:['  New   speed ',null,'Artist link','third']}),['New speed','Artist link']);assert.deepEqual(releaseHighlights({}),[]);assert.equal(releaseHighlights({highlights:['a'.repeat(200)]})[0].length,100)});

import {readSharedTime,validateSharedTime} from '../src/sharedPlayback.mjs';
test('optional song time is independent from playback settings and safely parsed',()=>{const settings={music:85,vocals:23,musicMuted:false,vocalsMuted:false,pitch:-2,speed:2};assert.equal(sharedTrackPath('123',null,83),'/track/123?t=83');assert.deepEqual(parseRoute('#'+sharedTrackPath('123',settings,83)),{page:'track',id:'123',settings,time:83});assert.deepEqual(parseRoute('#/track/123?t=0'),{page:'track',id:'123',time:0});assert.deepEqual(parseRoute('#/track/123?t=83&music=20'),{page:'track',id:'123',time:83});for(const query of ['t=-1','t=901','t=1.5','t=','t=1&t=2','t=NaN','t=1e2'])assert.equal(readSharedTime(new URLSearchParams(query)),null);assert.equal(validateSharedTime(Infinity),null);assert.equal(parseRoute('#/artist/Test?t=83').time,undefined);assert.deepEqual(parseRoute('#'+sharedTrackPath('123',settings)+'&t=bad'),{page:'track',id:'123',settings});});

import {interludeCountdown} from '../src/lyrics.mjs';
test('interlude countdown requires a verified gap strictly longer than ten seconds',()=>{
 const lines=[{startMs:0,endMs:3000},{startMs:15000,endMs:17000},{startMs:27000,endMs:30000},{startMs:45000,endMs:null},{startMs:60000,endMs:62000}];
 assert.equal(interludeCountdown(lines,0,2.99),null);assert.equal(interludeCountdown(lines,0,3),12);assert.equal(interludeCountdown(lines,0,7.2),8);assert.equal(interludeCountdown(lines,0,14.99),1);assert.equal(interludeCountdown(lines,0,15),null);assert.equal(interludeCountdown(lines,0,3,2),6);
 assert.equal(interludeCountdown(lines,1,17),null);assert.equal(interludeCountdown(lines,2,30),15);assert.equal(interludeCountdown(lines,3,50),null);assert.equal(interludeCountdown(lines,4,63),null);assert.equal(interludeCountdown(lines,-1,0),null);assert.equal(interludeCountdown([{startMs:0,endMs:0},{startMs:20000,endMs:21000}],0,5),null);
});

import {exactSearchArtists} from '../src/model.mjs';
test('exact search artist suggestion prefers verified individual credits and deduplicates IDs',()=>{
 const tracks=[{artist:'Soldatov',title:'Other'},{artist:'Soldatov, Guest',artistCredits:[{name:'Soldatov',author_id:'42'},{name:'Guest',author_id:'43'}]},{artist:'Soldatov',artistCredits:[{name:'Soldatov',author_id:'42'}]},{artist:'Other',title:'Soldatov'}];
 assert.deepEqual(exactSearchArtists('  SOLDATOV ',tracks),[{name:'Soldatov',author_id:'42'}]);assert.deepEqual(exactSearchArtists('Sold',tracks),[{name:'Soldatov',author_id:'42'}]);assert.deepEqual(exactSearchArtists('Guest',tracks),[{name:'Guest',author_id:'43'}]);assert.deepEqual(exactSearchArtists('Other title',[{artist:'Other',title:'Other title'}]),[]);assert.deepEqual(exactSearchArtists('soldatov',[{artist:'Soldatov'}]),[{name:'Soldatov'}]);assert.deepEqual(exactSearchArtists('Guest',[{artist:'Soldatov, Guest'}]),[]);
});

import {detectLanguage,effectiveLanguage,t} from '../src/i18n.mjs';
test('locale detection and manual preference',()=>{assert.equal(detectLanguage(['de-AT','ru-RU']),'de');assert.equal(detectLanguage(['cs-CZ','es-MX']),'es');assert.equal(detectLanguage(['ja-JP']),'en');assert.equal(effectiveLanguage('ru',['de-DE']),'ru');assert.equal(effectiveLanguage('auto',['en-GB']),'en');assert.equal(t('Профиль','es'),'Perfil');assert.equal(t(' Профиль ','de'),' Profil ');assert.equal(t('untranslated song title','es'),'untranslated song title');});

test('fast Yandex artwork CDN is accepted by exact hostname only',()=>{const origin='https://api.example.test',url='https://avatars-fast.yandex.net/get-music-content/123/example/200x200';assert.equal(trackArtworkUrl(origin,'123',url),url);assert.equal(trackArtworkUrl(origin,'123',url.replace('yandex.net','yandex.net.evil.example')),null);});

import {videoIntroCountdown,videoIntroLyricsVisible} from '../src/lyrics.mjs';
test('camera reveals first lyric with five-second countdown or immediately without one',()=>{
 for(const [start,position,rate,count,visible] of [[6000,0,1,null,false],[6000,.999,1,null,false],[6000,1,1,5,true],[6000,2,1,4,true],[6000,5.999,1,1,true],[6000,6,1,null,true],[6000,7,1,null,true],[4999,0,1,null,true],[5000,0,1,5,true],[0,0,1,null,true],[10000,0,2,5,true],[9000,0,2,null,true],[10000,7.49,.5,null,false],[10000,7.5,.5,5,true],[undefined,0,1,null,true]]){
  assert.equal(videoIntroCountdown(start,position,rate),count);assert.equal(videoIntroLyricsVisible(start,position,rate),visible);
 }
 assert.equal(videoIntroCountdown(6000,NaN),null);
});

test('fresh list readiness observation differs from metadata-only lookup',()=>{const sample={providerTrackId:'123',title:'Demo',artist:'Artist',durationMs:8000,karaokeStatus:{state:'unknown'}};assert.equal(normalizeTracks({items:[sample]},false,true)[0].readyObserved,true);assert.equal(normalizeTracks({items:[sample]},false,true)[0].pairOperationId,null);assert.equal(normalizeTracks({items:[sample]})[0].readyObserved,undefined);});

test('artist suggestions accept surname, reordered words, modest spelling variation and independent SDK results',()=>{const artists=[{name:'Юлия Коган',author_id:'42'},{name:'Коган',author_id:'43'},{name:'Другой артист',author_id:'44'}];assert.deepEqual(exactSearchArtists('Коган Юля',[],artists),[{name:'Юлия Коган',author_id:'42'}]);assert.deepEqual(exactSearchArtists('Коган',[],artists).map(a=>a.author_id),['43','42']);assert.deepEqual(exactSearchArtists('Юлия Коган',[],artists).map(a=>a.author_id),['42']);assert.deepEqual(exactSearchArtists('Ко',[],artists),[]);assert.deepEqual(exactSearchArtists('случайная песня',[],artists),[]);});

test('Greek locale detection, manual selection and translations',()=>{assert.equal(detectLanguage(['el-GR']),'el');assert.equal(detectLanguage(['el-CY']),'el');assert.equal(effectiveLanguage('el',['ru-RU']),'el');assert.equal(t('Профиль','el'),'Προφίλ');assert.equal(t(' Фон из обложки ','el'),' Φόντο από το εξώφυλλο ');assert.equal(t('Эхо','el'),'Ηχώ');assert.equal(t('Добавлено в очередь','el'),'Προστέθηκε στην ουρά');assert.equal(t('Hotel California','el'),'Hotel California');});

import {normalizeSearchHistory,rememberSearch} from '../src/searchHistory.mjs';
test('search history trims, deduplicates case-insensitively, validates and caps at twenty',()=>{assert.deepEqual(normalizeSearchHistory(null),[]);assert.deepEqual(normalizeSearchHistory(['  Ленинград  ','ленинград','a',null,'Test','x'.repeat(201)]),['Ленинград','Test']);assert.deepEqual(rememberSearch(['Alpha','Beta'],' beta '),['beta','Alpha']);assert.equal(normalizeSearchHistory(Array.from({length:30},(_,i)=>'query '+i)).length,20);});

import {defaultSongPlayback,readSongPlayback,saveSongPlayback,songPlaybackKey} from '../src/songPlayback.mjs';
test('song playback settings are isolated, optional and validated; explicit links take precedence',()=>{
 const data=new Map(),storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
 const defaults=defaultSongPlayback(),custom={music:82,vocals:37,musicMuted:false,vocalsMuted:true,pitch:-2,speed:1.2};
 assert.deepEqual(readSongPlayback('101',true,null,storage),defaults);assert.equal(saveSongPlayback('101',true,custom,storage),true);
 assert.deepEqual(readSongPlayback('101',true,null,storage),custom);assert.deepEqual(readSongPlayback('102',true,null,storage),defaults);
 assert.deepEqual(readSongPlayback('101',false,null,storage),defaults);assert.equal(saveSongPlayback('101',false,defaults,storage),false);
 assert.deepEqual(readSongPlayback('101',true,defaults,storage),defaults);assert.deepEqual(readSongPlayback('101',true,null,storage),custom);
 assert.equal(saveSongPlayback('101',true,{...custom,speed:99},storage),false);data.set(songPlaybackKey('102'),'not-json');assert.deepEqual(readSongPlayback('102',true,null,storage),defaults);
 const blocked={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};assert.deepEqual(readSongPlayback('101',true,null,blocked),defaults);assert.equal(saveSongPlayback('101',true,custom,blocked),false);
});

import {createPlaybackOccurrence} from '../src/playbackAnalytics.mjs';
test('analytics counts unique played coverage, not seeks or repeated pauses',()=>{const events=[];let id=0;const p=createPlaybackOccurrence('karaoke','123',e=>events.push(e),()=>String(++id));p.resume(0,0);for(let i=1;i<=4;i++)p.sample(i,10,1,i*1000);p.discontinuity();p.resume(0,5000);for(let i=1;i<=4;i++)p.sample(i,10,1,(5+i)*1000);assert.deepEqual(events.map(e=>e.kind),['start']);p.discontinuity();p.resume(7,10000);p.sample(8,10,1,11000);p.sample(9,10,1,12000);p.sample(10,10,1,13000);assert.deepEqual(events.map(e=>e.kind),['start','complete']);assert.equal(p.hasCompleted(),true);p.resume(10,14000);assert.equal(events.length,2);p.reset();assert.equal(p.hasCompleted(),false);p.resume(0,15000);assert.equal(events[2].playbackId,'2')});
test('analytics skips jumps and long scheduling gaps',()=>{const events=[];const p=createPlaybackOccurrence('original','123',e=>events.push(e),()=> 'id');p.resume(0,0);p.sample(80,100,1,1000);p.sample(99,100,1,20000);assert.deepEqual(events.map(e=>e.kind),['start'])});

import {nextAudioProfile,createOutputWatchdog} from '../src/adaptiveAudio.mjs';
test('adaptive audio selects native directly on confirmed stalls, never manual modes',()=>{assert.equal(nextAudioProfile('auto','normal',true),'native');assert.equal(nextAudioProfile('auto','native',true),'native');assert.equal(nextAudioProfile('auto','normal',false),'normal');assert.equal(nextAudioProfile('standard','normal',true),'normal');assert.equal(nextAudioProfile('carplay-native-close','normal',true),'normal')});
test('audio watchdog ignores normal clock, hidden tabs and scheduling gaps',()=>{const w=createOutputWatchdog();for(let n=0;n<3000;n+=80)assert.equal(w.sample(n/1000,n),false);assert.equal(w.sample(3,8000),false);for(let n=8080;n<12000;n+=80)assert.equal(w.sample(3,n,false),false)});
test('audio watchdog detects repeated short stalls or a long stall',()=>{const w=createOutputWatchdog();for(let n=0;n<=1600;n+=80)assert.equal(w.sample(n/1000,n),false);for(let n=1680;n<=1920;n+=80)assert.equal(w.sample(1.6,n),false);assert.equal(w.sample(1.68,2000),false);for(let n=2080;n<=2320;n+=80)assert.equal(w.sample(1.68,n),false);assert.equal(w.sample(1.76,2400),true);const x=createOutputWatchdog();let fault=false;for(let n=0;n<4000;n+=80)fault=x.sample(Math.min(n/1000,1.6),n)||fault;assert.equal(fault,true)});

import {createVocalRider,measureSignal,combineStereo} from '../src/vocalRider.mjs';
function riderFrame(rider,input={}){
 const voiceDb=input.voiceDb??-42;
 const dryVoiceDb=voiceDb>-20?-20+(voiceDb+20)/2.5:voiceDb;
 return rider.step({voiceDb,peakDb:voiceDb+10,musicDb:-24,dryVoiceDb,outputVoiceDb:-20,outputPeakDb:-10,voiceTrim:1,...input},50);
}
function riderSimulation(rider,input={},frames=120){let result;for(let i=0;i<frames;i++)result=riderFrame(rider,input);return result;}
test('quiet microphone is audible with Smart Vocal Mix on or off',()=>{
 for(const enabled of [true,false]){
  const r=riderSimulation(createVocalRider(),{voiceDb:-43,enabled});
  assert(r.active);assert(r.gainDb>=16&&r.gainDb<=24);assert(Math.abs(-43+r.gainDb-r.targetDb)<4);
 }
});
test('rider holds gain across phrases and only slowly follows backing',()=>{
 const rider=createVocalRider(),r=riderSimulation(rider,{voiceDb:-43});
 for(let i=0;i<30;i++)assert(Math.abs(riderFrame(rider,{voiceDb:-70}).gainDb-r.gainDb)<.01);
 let last=r.gainDb;
 for(let i=0;i<20;i++){const next=riderFrame(rider,{voiceDb:-43,musicDb:i%2?-10:-38}).gainDb;assert(Math.abs(next-last)<=.51);last=next;}
});
test('rider ignores wet output, preserves manual fader and allows disabling balance without losing calibration',()=>{
 const a=createVocalRider(),b=createVocalRider();
 for(let i=0;i<120;i++){const x=riderFrame(a,{voiceDb:-42,outputVoiceDb:-10,voiceTrim:1}),y=riderFrame(b,{voiceDb:-42,outputVoiceDb:-45,voiceTrim:.5});assert.equal(x.gainDb,y.gainDb);assert(Math.abs(x.targetDb-y.targetDb-6.0206)<.01);}
 const prior=riderFrame(a).gainDb;const off=riderFrame(a,{enabled:false});assert(off.gainDb>12&&Math.abs(off.gainDb-prior)<1);
 assert.equal(riderFrame(a,{voiceTrim:0}).gainDb,0);
});
test('silence and brief noise do not trigger microphone boost; long silence releases positive gain',()=>{
 const rider=createVocalRider();for(let i=0;i<100;i++){const r=riderFrame(rider,{voiceDb:-70});assert.equal(r.gainDb,0);assert(!r.active);}
 assert.equal(riderFrame(rider,{voiceDb:-12}).gainDb,0);
 const limited=riderSimulation(rider,{voiceDb:-52},180);assert(limited.limited);assert(limited.gainDb<=30);
 for(let i=0;i<80;i++){const r=riderFrame(rider,{voiceDb:-70});if(i===79)assert.equal(r.gainDb,0);}
 const a=measureSignal(new Float32Array([.5,-.5,.5,-.5])),b=measureSignal(new Float32Array([-.5,.5,-.5,.5]));assert(Math.abs(combineStereo(a,b).rmsDb+6.0206)<.001);
});

import {probePlan,estimateLatency,analyzeLatency} from '../src/latencyProbe.mjs';
test('historical lab triple uses three compact distinguishable probes and rejects missing or inconsistent returns',()=>{
 for(const rate of [4000,4410,4800]){
  const {references,offsets,count,maxLag}=probePlan(rate);
  assert.equal(references.length,3);assert.equal(offsets.length,3);
  assert.equal(maxLag,rate*2);assert(count/rate<2.6);
  for(let i=1;i<3;i++)assert.equal(offsets[i]-offsets[i-1]-references[i-1].length,Math.round(rate*.02));
  const capture=(delays,missing=-1,echo=0,noise=0)=>{
   const buf=new Float32Array(count);let seed=17;
   for(let j=0;j<count;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;buf[j]=noise*(seed/4294967296*2-1)}
   for(let i=0;i<3;i++)if(i!==missing)for(let j=0;j<references[i].length;j++){
    const k=offsets[i]+Math.round(rate*delays[i]/1000)+j;buf[k]+=.3*references[i][j];
    const e=k+Math.round(rate*.075);if(e<count)buf[e]+=echo*.3*references[i][j];
   }
   return buf;
  };
  for(const lag of [20,420,1800,2000])assert.equal(estimateLatency(capture([lag,lag,lag]),references,offsets,rate)?.ms,lag);
  assert.equal(estimateLatency(capture([420,420,420],-1,.3,.002),references,offsets,rate)?.ms,420);
  assert.equal(estimateLatency(capture([410,420,430]),references,offsets,rate)?.ms,420);
  assert.equal(estimateLatency(capture([400,600,400]),references,offsets,rate),null);
  for(let missing=0;missing<3;missing++)assert.equal(estimateLatency(capture([420,420,420],missing),references,offsets,rate),null);
  assert.equal(estimateLatency(new Float32Array(count),references,offsets,rate),null);
  const measured=analyzeLatency(capture([410,420,430]),references,offsets,rate);assert.equal(measured.reading?.ms,420);assert.equal(measured.details.status,'measured');assert.equal(measured.details.hits.length,3);assert(measured.details.spreadMs>=19&&measured.details.spreadMs<=21);
  const missing=analyzeLatency(capture([420,420,420],1),references,offsets,rate);assert.equal(missing.reading,null);assert.equal(missing.details.reason,'missing-or-ambiguous-signal');assert.equal(missing.details.hits[1],null);
  const inconsistent=analyzeLatency(capture([400,600,400]),references,offsets,rate);assert.equal(inconsistent.reading,null);assert.equal(inconsistent.details.reason,'inconsistent-signal-delays');
 }
});

import {createMasterMeter} from '../src/masteringModel.mjs';
test('mastering meter measures stereo tone, applies fixed gain, respects headroom and silence',()=>{
 const rate=48000,frames=rate*2,plane=new Float32Array(frames);for(let j=0;j<frames;j++)plane[j]=.05*Math.sin(2*Math.PI*1000*j/rate);
 const meter=createMasterMeter(rate,2);meter.push([plane,plane]);const quiet=meter.finish();assert(quiet.lufs<-24&&quiet.lufs>-28);assert(quiet.gainDb>10&&quiet.gainDb<=12);assert(Math.abs(quiet.estimatedLufs-(quiet.lufs+quiet.gainDb))<.001);
 const loud=createMasterMeter(rate,2);plane[0]=1;loud.push([plane,plane]);const guarded=loud.finish();assert(guarded.gainDb<=-2);assert(guarded.limited);
 const silent=createMasterMeter(rate,2);silent.push([new Float32Array(rate),new Float32Array(rate)]);assert.equal(silent.finish().gainDb,0);assert.equal(silent.finish().lufs,null);
});
test('mastering loudness is independent of PCM chunk boundaries and stereo polarity',()=>{
 const rate=44100,data=new Float32Array(rate*2);for(let j=0;j<data.length;j++)data[j]=.1*Math.sin(2*Math.PI*1000*j/rate);
 const inverse=data.map(x=>-x),whole=createMasterMeter(rate,2),split=createMasterMeter(rate,2);whole.push([data,inverse]);for(let j=0;j<data.length;j+=1024)split.push([data.subarray(j,j+1024),inverse.subarray(j,j+1024)]);assert.deepEqual(whole.finish(),split.finish());
});

import {buildVersion} from '../src/build-version.mjs';
test('build version increments across runs and attempts, rejects malformed metadata',()=>{assert.equal(buildVersion('0.6.3','125','1'),'0.6.3+125.1');assert.equal(buildVersion('0.6.3','125','2'),'0.6.3+125.2');assert.equal(buildVersion('0.6.3',undefined,undefined),'0.6.3');assert.equal(buildVersion('0.6.3','bad','1'),'0.6.3');const m=version=>({schemaVersion:1,version});assert.equal(publishedUpgrade('0.6.3+125.1',m('0.6.3+126.1')),'0.6.3+126.1');assert.equal(publishedUpgrade('0.6.3+125.1',m('0.6.3+125.2')),'0.6.3+125.2');assert.equal(publishedUpgrade('0.6.3+126.1',m('0.6.3+125.2')),null);assert.equal(publishedUpgrade('0.6.3+126.1',m('0.6.3')),null);assert.equal(publishedUpgrade('0.6.3+126.1',m('0.6.4')),'0.6.4')});

import {appShareUrl,appShareTarget,miniAppShareUrl,miniAppStartPath,tryOpenExternalInMiniApp,tryOpenSupportChat,supportChatUrl} from '../src/miniAppLinks.mjs';
test('Telegram Mini App share links keep public routes and optional playback settings',()=>{
 const preset={music:80,vocals:25,musicMuted:false,vocalsMuted:true,pitch:-2,speed:1.2};
 for(const path of [sharedTrackPath('123'),sharedTrackPath('123',preset),sharedTrackPath('123',null,39),sharedTrackPath('123',preset,0),artistPath('Дельфин','42'),artistPath('Океан Ельзи')]){
  const url=new URL(miniAppShareUrl(path));assert.equal(url.origin,'https://t.me');assert.equal(url.pathname,'/anyminusbot');assert.equal(url.searchParams.has('mode'),false);const start=url.searchParams.get('startapp');assert.match(start,/^[A-Za-z0-9_-]{1,512}$/);assert.equal(miniAppStartPath(start),path);
 }
 assert.equal(miniAppStartPath('profile'),'/profile');assert.equal(miniAppStartPath('track_123'),'/track/123');
 for(const start of ['https://evil.test','track_123x','am1_bad','x'.repeat(513),'am1_'+btoa(JSON.stringify(['t','123',null,901])).replace(/=+$/,''),'am1_'+btoa(JSON.stringify(['a','name','bad'])).replace(/=+$/,'')])assert.equal(miniAppStartPath(start),null);
 assert.equal(miniAppShareUrl('/profile'),null);assert.equal(miniAppShareUrl(artistPath('я'.repeat(500))),null);
});

test('Telegram transport renews an expired access token and rejects a previous account alias',async()=>{const sent=[];const api=createDemoApi('https://api.example.test',async(url,init)=>{sent.push(init.headers.Authorization);return new Response(JSON.stringify({items:[]}),{status:200})});let renewals=0;const renew=async()=>{renewals++;api.setTelegramTransport('account-a','a-new',Date.now()+60000,renew);return 'a-new'};api.setTelegramTransport('account-a','a-old',Date.now()-1,renew);await api.search('test',undefined,'account-a');assert.equal(renewals,1);assert.deepEqual(sent,['Bearer a-new']);api.clearTelegramTransport();api.setTelegramTransport('account-b','b-access',Date.now()+60000,async()=>null);await assert.rejects(api.search('test',undefined,'account-a'),e=>e.status===401);await api.search('test',undefined,'account-b');assert.deepEqual(sent,['Bearer a-new','Bearer b-access'])});

import {canRetryKaraoke,submitKaraoke} from '../src/api.mjs';
test('terminal karaoke retry uses authenticated operation requeue, not new admission',async()=>{const calls=[];const id='00000000-0000-4000-8000-000000000001';const api=createDemoApi('https://api.example.test',async(url,init)=>{calls.push({url,init});return Response.json({state:'queued',operationId:id},{status:202})});const job=normalizeJob({state:'failed',retryable:false,jobId:id});assert.equal(canRetryKaraoke(job),true);assert.equal(canRetryKaraoke(normalizeJob({state:'failed',retryable:false})),false);assert.equal((await submitKaraoke(api,job,{},'token')).state,'queued');assert.equal(new URL(calls[0].url).pathname,'/demo/queue/requeue');assert.deepEqual(JSON.parse(calls[0].init.body),{pairOperationId:id});assert.equal(calls[0].init.headers.Authorization,'Bearer token');await submitKaraoke(api,{state:'running'}, {},'token');assert.equal(calls.length,1);});
test('karaoke failures retain safe API error code',async()=>{const api=createDemoApi('https://api.example.test',async()=>Response.json({error:{code:'pair_not_requeueable'}},{status:409}));await assert.rejects(api.requeue('00000000-0000-4000-8000-000000000001','token'),e=>e.status===409&&e.apiCode==='pair_not_requeueable');});

import {createTabHistory} from '../src/tabHistory.mjs';
test('independent tab stacks restore non-player routes and reset on reselection',()=>{
 const nav=createTabHistory('#/search');nav.push('#/artist/Artist?author_id=42');nav.push('#/track/101');
 assert.equal(nav.select('profile'),'#/profile');nav.push('#/settings');
 assert.equal(nav.select('search'),'#/artist/Artist?author_id=42');assert.equal(nav.back(),'#/search');
 assert.equal(nav.select('profile'),'#/settings');assert.equal(nav.select('profile'),'#/profile');
});
test('deep links and external hash changes remain valid',()=>{
 const nav=createTabHistory('#/track/101');assert.equal(nav.back(),'#/home');
 nav.sync('#/profile');nav.push('#/history');nav.sync('#/profile');assert.equal(nav.active,'profile');assert.equal(nav.current,'#/profile');
});

test('tab history always returns a valid previous route including root and deep links',()=>{
 const nav=createTabHistory('#/search');assert.equal(nav.peek(),'#/home');nav.push('#/artist/Test?author_id=42');assert.equal(nav.peek(),'#/search');nav.back();assert.equal(nav.peek(),'#/home');nav.select('profile');assert.equal(nav.peek(),'#/home');nav.push('#/settings');assert.equal(nav.peek(),'#/profile');assert.equal(nav.back(),'#/profile');assert.equal(nav.peek(),'#/home');
});

test('playlist editor tab retains its route independently of the public collection',()=>{
 const nav=createTabHistory('#/playlists');nav.push('#/playlist/example');assert.equal(nav.select('home'),'#/home');nav.push('#/collection/example');assert.equal(nav.select('playlists'),'#/playlist/example');assert.equal(nav.active,'playlists');assert.equal(nav.select('playlists'),'#/playlists');assert.equal(nav.select('home'),'#/collection/example');
});

test('notification subroutes belong to profile and return to its root',()=>{for(const page of ['karaoke-notifications','lyrics-notifications']){const hash='#/'+page;const nav=createTabHistory(hash);assert.equal(nav.active,'profile');assert.equal(nav.back(),'#/profile');nav.push(hash);assert.equal(nav.select('home'),'#/home');assert.equal(nav.select('profile'),hash);assert.equal(nav.back(),'#/profile')}});

import {nativeMixTiming,nativePlaybackRate,wavHeader,mixPCM} from '../src/nativeMixModel.mjs';
test('native mix keeps stereo, independent levels and bounded PCM peaks',()=>{
 const l=new Float32Array([1,0,-1]),r=new Float32Array([0,1,-1]),zero=new Float32Array(3);
 const music=new DataView(mixPCM(l,r,zero,zero,100,0));
 assert.deepEqual(Array.from({length:6},(_,i)=>music.getInt16(i*2,true)),[32767,0,0,32767,-32768,-32768]);
 const vocal=new DataView(mixPCM(zero,zero,r,l,0,50));assert.equal(vocal.getInt16(2,true),16384);assert.equal(vocal.getInt16(4,true),16384);
 const both=new DataView(mixPCM(l,r,l,r,100,100));assert.equal(both.getInt16(0,true),32767);
 const h=new DataView(wavHeader(3,48000));assert.equal(h.getUint16(22,true),2);assert.equal(h.getUint32(24,true),48000);assert.equal(h.getUint32(40,true),12);
 for(const rate of [44100,48000])for(let pitch=-6;pitch<=6;pitch++)for(let i=5;i<=20;i++){const speed=i/10,t=nativeMixTiming(rate,pitch,speed);assert.ok(Math.abs(t.factor-2**(pitch/12))<.00002);assert.ok(Math.abs(t.playbackRate*t.factor-speed)<1e-9);assert.equal(t.playbackRate,nativePlaybackRate(speed,t.factor));const duration=120/t.factor;assert.ok(Math.abs(duration/t.playbackRate-120/speed)<1e-9)}
});

import {routeEvidence} from '../src/routeEvidence.mjs';
test('CarPlay evidence requires a route clue, not merely ordinary latency or mode changes',()=>{
 const a={mode:'auto',profile:'normal',session:'playback',outputMs:20,baseMs:10,sampleRate:48000,carPlayLabel:false};
 assert.equal(routeEvidence(null,a),null);assert.equal(routeEvidence(a,{...a,outputMs:200}),null);
 assert.equal(routeEvidence(a,{...a,outputMs:70},true),'devicechange-and-audio');
 assert.equal(routeEvidence(a,{...a,sampleRate:44100,outputMs:70}),'rate-and-latency');
 assert.equal(routeEvidence(a,{...a,mode:'carplay',outputMs:70},true),null);
 assert.equal(routeEvidence(a,{...a,carPlayLabel:true}),'carplay-output-name');
});

import {createLatencyRouteDetector} from '../src/routeEvidence.mjs';
test('CarPlay latency classifier needs three valid samples and confirmation, resets at low latency',()=>{
 const d=createLatencyRouteDetector(),s={mode:'auto',native:false,contextState:'running',playing:true,outputMs:1614};
 assert.equal(d.sample(s,0),null);assert.equal(d.sample(s,2000),null);assert.equal(d.sample(s,4000),'ask');
 assert.equal(d.sample(s,6000),null);assert.equal(d.answer(true,s),true);assert.equal(d.sample(s,8000),'confirmed');
 assert.equal(d.sample({...s,outputMs:0},10000),null);assert.equal(d.sample({...s,contextState:'suspended'},12000),null);
 const low={...s,outputMs:15};assert.equal(d.sample(low,14000),null);assert.equal(d.sample(low,16000),null);assert.equal(d.sample(low,18000),'low');
 assert.equal(d.sample(s,20000),null);assert.equal(d.sample(s,22000),null);assert.equal(d.sample(s,24000),'ask');
 assert.equal(d.answer(false,s),true);assert.equal(d.sample(s,26000),null);
 assert.equal(d.sample({...s,mode:'standard'},28000),null);
});

import {createAutoRouteDetector} from '../src/routeEvidence.mjs';
test('silent CarPlay routing requires sustained evidence and never treats hidden labels as disconnection',()=>{
 const s={mode:'auto',native:false,contextState:'running',playing:true,outputMs:15,carPlayLabel:false,outputLabelsVisible:false};
 const d=createAutoRouteDetector();
 assert.equal(d.sample(s,0),null);
 assert.equal(d.sample({...s,carPlayLabel:true,outputLabelsVisible:true},2000),null);
 assert.equal(d.sample({...s,carPlayLabel:true,outputLabelsVisible:true},2250),'carplay-output-name');
 const native={...s,native:true,contextState:'closed',outputMs:null};
 for(let t=6000;t<=12000;t+=2000)assert.equal(d.sample(native,t),null);
 const absent={...native,outputLabelsVisible:true};
 assert.equal(d.sample(absent,14000),null);assert.equal(d.sample(absent,16000),null);
 assert.equal(d.sample(absent,18000),'carplay-output-name-lost');
 const high={...s,outputMs:1614};d.reset();
 assert.equal(d.sample(high,20000),null);assert.equal(d.sample(high,20100),null);
 assert.equal(d.sample(high,20250),'high-output-latency');
 for(let t=26000;t<=32000;t+=2000)assert.equal(d.sample(native,t),null);
 assert.equal(d.sample({...high,mode:'standard'},34000),null);
});

test('auto uses native for sustained voice-rate playback or slow clock even without device labels',()=>{
 const d=createAutoRouteDetector(),s={mode:'auto',native:false,contextState:'running',playing:true,session:'playback',sampleRate:24000,outputMs:152,carPlayLabel:false,outputLabelsVisible:false,clockRatio:1};
 assert.equal(d.sample(s,0),null);assert.equal(d.sample(s,250),null);assert.equal(d.sample(s,500),'degraded-playback-rate');
 d.reset();const slow={...s,sampleRate:48000,outputMs:15,clockRatio:.5};
 assert.equal(d.sample(slow,0),null);assert.equal(d.sample(slow,250),null);assert.equal(d.sample(slow,500),'slow-playback-clock');
 d.reset();const normal={...slow,clockRatio:1};for(let i=0;i<8;i++)assert.equal(d.sample(normal,i*2000),null);
});

import {Canceller} from '../public/music-bleed-worklet.js';
function measure(){const rate=48000,N=rate*6,delay=9600,x=new Float32Array(N),v=new Float32Array(N),m=new Float32Array(N),o=new Float32Array(N);let seed=12345,sm=0;for(let i=0;i<N;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;sm=.96*sm+.04*(seed/4294967296*2-1);x[i]=sm*.8;v[i]=i>rate*3?.055*Math.sin(i*2*Math.PI*237/rate):0;m[i]=v[i]+(i>=delay?.65*x[i-delay]:0)}const c=new Canceller(rate);for(let i=0;i<N;i+=128)c.process(m.subarray(i,i+128),x.subarray(i,i+128),o.subarray(i,i+128));let b=0,a=0,vg=0,vp=0;for(let i=rate*4;i<N;i++){b+=(m[i]-v[i])**2;a+=(o[i]-v[i])**2;vg+=o[i]*v[i];vp+=v[i]**2}return {db:10*Math.log10(b/a),gain:vg/vp,delay:c.delay,learned:c.learned,ratio:a/b}}
test('reference cancellation preserves quiet independent vocals in synthetic delayed mix',()=>{const result=measure();assert.ok(result.ratio<.6);assert.ok(Math.abs(result.gain-1)<.15);const x=Float32Array.from({length:128},(_,i)=>.1*Math.sin(i*.2)),out=new Float32Array(128);new Canceller(48000).process(x,new Float32Array(128),out);assert.deepEqual(out,x)});

test('mastering target changes fixed gain, preserves peak safety and clamps invalid settings',()=>{
 const rate=48000,plane=Float32Array.from({length:rate*2},(_,i)=>.12*Math.sin(2*Math.PI*1000*i/rate));
 const analyze=target=>{const m=createMasterMeter(rate,2,target);m.push([plane,plane]);return m.finish()};
 const quiet=analyze(-18),normal=analyze(-14),loud=analyze(-10);
 assert.ok(Math.abs(quiet.estimatedLufs+18)<.01);assert.ok(Math.abs(normal.estimatedLufs+14)<.01);assert.ok(Math.abs(loud.estimatedLufs+10)<.01);
 assert.deepEqual(analyze(NaN),normal);assert.deepEqual(analyze(0),analyze(-8));assert.deepEqual(analyze(-100),analyze(-24));
 const peak=new Float32Array(plane);peak[0]=1;const m=createMasterMeter(rate,2,-8);m.push([peak,peak]);assert.ok(m.finish().gainDb<=-2);
});

import {encodeRecordingPreset,decodeRecordingPreset,compatibleRecordingPreset,readRecordingPresetHash,recordingPresetPath} from '../src/recordingPresetModel.mjs';
test('recording presets validate exact versions and channels, round trip and Telegram links',()=>{
 const p={version:'0.7.54+350.1',channel:'production',levels:{music:70,voice:100},effects:{boostDb:3,echo:18,reverb:40},sync:{mode:'auto',manualMs:150},carplaySync:{mode:'manual',manualMs:300},monitorBoost:false,smart:{enabled:true,offsetDb:2},smartLatency:false,hifi:'standard',mastering:true,masterTarget:-14,bleed:'system',vocalMonitorVolume:25,vocalMonitorPreferred:false};
 const encoded=encodeRecordingPreset({...p,token:'never-share'});assert.ok(encoded.length<=512);assert.deepEqual(decodeRecordingPreset(encoded),p);assert.deepEqual(readRecordingPresetHash('#'+recordingPresetPath(encoded)),p);
 assert.equal(miniAppStartPath(encoded),recordingPresetPath(encoded));assert.equal(compatibleRecordingPreset(p,p.version,p.channel),true);assert.equal(compatibleRecordingPreset(p,'0.7.54+350.2',p.channel),false);assert.equal(compatibleRecordingPreset(p,p.version,'experimental'),false);assert.equal(compatibleRecordingPreset(p,'0.7.54',p.channel),false);
 assert.throws(()=>encodeRecordingPreset({...p,effects:{...p.effects,echo:101}}));assert.throws(()=>encodeRecordingPreset({...p,bleed:'both'}));assert.equal(decodeRecordingPreset('rp1_bad'),null);assert.equal(decodeRecordingPreset('rp1_'+'x'.repeat(513)),null);
});

test('artist suggestions keep relevance order and allow up to ten unique matches',()=>{const artists=Array.from({length:15},(_,i)=>({name:'Artist '+i,author_id:String(i+100)}));artists.push({name:'Artist',author_id:'999'});const matches=exactSearchArtists('Artist',[],artists);assert.equal(matches.length,10);assert.equal(matches[0].author_id,'999');assert.equal(new Set(matches.map(x=>x.author_id)).size,10);});




test('native Telegram navigation separates external sites from bot chat and browser fallbacks',()=>{
 const calls=[];const sdk={openLink:url=>calls.push(['web',url]),openTelegramLink:url=>calls.push(['telegram',url]),close:()=>calls.push(['close']),isVersionAtLeast:()=>true};
 for(const url of ['https://anyminus.github.io/app/architecture/','https://www.instagram.com/','https://www.tiktok.com/upload'])assert.equal(tryOpenExternalInMiniApp(url,'mini',sdk),true);
 assert.deepEqual(calls,[['web','https://anyminus.github.io/app/architecture/'],['web','https://www.instagram.com/'],['web','https://www.tiktok.com/upload']]);
 for(const url of ['javascript:alert(1)','blob:https://example.com/abc','http://example.com/','https://user@example.com/','https://t.me/anyminusbot','https://telegram.me/anyminusbot'])assert.equal(tryOpenExternalInMiniApp(url,'mini',sdk),false);
 assert.equal(tryOpenExternalInMiniApp('https://example.com/','browser',sdk),false);assert.equal(tryOpenExternalInMiniApp('https://example.com/','mini',{}),false);assert.equal(tryOpenExternalInMiniApp('https://example.com/','mini',{openLink(){throw Error('unsupported')}}),false);
 assert.equal(calls.length,3);calls.length=0;
 assert.equal(tryOpenSupportChat('mini',sdk),true);assert.deepEqual(calls,[['telegram',supportChatUrl],['close']]);calls.length=0;
 assert.equal(tryOpenSupportChat('mini',{...sdk,isVersionAtLeast:()=>false}),true);assert.deepEqual(calls,[['telegram',supportChatUrl]]);calls.length=0;
 assert.equal(tryOpenSupportChat('browser',sdk),false);assert.equal(tryOpenSupportChat('mini',{...sdk,openTelegramLink(){throw Error('unsupported')}}),false);assert.equal(tryOpenSupportChat('mini',{}),false);assert.deepEqual(calls,[]);
});


test('all public share URLs are context-bound and never fall back to web in Mini App',()=>{
 const href='https://anyminus.github.io/app/?private=discard#/home';
 const settings={music:85,vocals:20,musicMuted:false,vocalsMuted:false,pitch:-2,speed:1.2};
 for(const path of [sharedTrackPath('345680'),sharedTrackPath('345680',settings,21),artistPath('Михаил Круг','42')]){
  const browser=appShareUrl(path,'browser',href,{});assert.equal(browser,'https://anyminus.github.io/app/#'+path);
  for(const [mode,sdk] of [['mini',{}],['checking',{platform:'ios'}],['browser',{initData:'presentation-only'}],['browser',{isFullscreen:true}]]){
   const url=new URL(appShareUrl(path,mode,href,sdk));assert.equal(url.origin,'https://t.me');assert.equal(miniAppStartPath(url.searchParams.get('startapp')),path);
  }
  assert.equal(appShareUrl(path,'checking',href,{}),null);
  assert.equal(appShareTarget('browser',href,{platform:'unknown',initData:''}),'browser');
  assert.match(appShareUrl(path,'browser',href.replace('?private=discard','?tgWebAppStartParam=track_345680'),{}),/^https:\/\/t\.me\//);
 }
 assert.equal(appShareUrl(artistPath('я'.repeat(500)),'mini',href,{}),null);
 assert.equal(appShareUrl('/profile','mini',href,{}),null);
 assert.equal(appShareUrl('/track/invalid','mini',href,{}),null);
 assert.equal(appShareUrl('/recording-preset?data=invalid','mini',href,{}),null);
});

test('continuous eligible playback clock stall is detected within 720 ms after warmup',()=>{const w=createOutputWatchdog();for(let n=0;n<=1600;n+=80)assert.equal(w.sample(n/1000,n),false);let detected=0;for(let n=1680;n<=2320;n+=80)if(w.sample(1.6,n)){detected=n;break}assert.equal(detected,2320)});

import {normalizeUsername,parseProfileIdentity,avatarCrop} from '../src/profileIdentity.mjs';
import {createDemoApi as identityDemoApi} from '../src/api.mjs';
test('identity usernames preserve case and reject invalid input',()=>{assert.equal(normalizeUsername(' @Singer_42 '),'Singer_42');for(const v of ['four','@bad-name','тестовый','a'.repeat(33),null])assert.equal(normalizeUsername(v),null);});
test('identity response allows explicit removal and rejects external avatar',()=>{assert.deepEqual(parseProfileIdentity({username:null,avatar:null}),{username:null,avatar:null});assert.throws(()=>parseProfileIdentity({username:'Singer',avatar:'https://example.test/a.jpg'}));assert.throws(()=>parseProfileIdentity({username:'Singer'}));});
test('square avatar crop stays inside source image',()=>{assert.deepEqual(avatarCrop(800,400),{sx:200,sy:0,side:400});assert.deepEqual(avatarCrop(800,400,2,1,1),{sx:600,sy:200,side:200});assert.throws(()=>avatarCrop(0,400));});
test('identity API uses authenticated partial patches and does not send guest requests',async()=>{const calls=[];const a=identityDemoApi('https://example.test',async(url,options)=>{calls.push({url,options});return new Response(JSON.stringify({username:'Singer',avatar:null}),{status:200,headers:{'Content-Type':'application/json'}})});await a.profileIdentity('verified',null);await a.profileIdentity('verified',{avatar:null});assert.equal(calls[0].url,'https://example.test/v1/profile/identity');assert.equal(calls[0].options.method,'GET');assert.equal(calls[0].options.headers.Authorization,'Bearer verified');assert.equal(calls[1].options.method,'POST');assert.deepEqual(JSON.parse(calls[1].options.body),{avatar:null});assert.throws(()=>a.profileIdentity('',null));assert.equal(calls.length,2);});

import {contrastRatio,coverScrim} from '../src/coverContrast.mjs';
test('artwork scrim adapts to light/dark artwork and protects the text palette on fallback',()=>{
 const pixels=v=>Uint8ClampedArray.from([v,v,v,255,v,v,v,255]);
 for(const light of [false,true]){
  const base=light?[248,247,252]:[16,16,25],fg=light?[[27,23,39],[98,65,200],[101,97,118]]:[[247,246,252],[197,180,255],[168,166,188]];
  const fallback=coverScrim(light),worst=light?0:255;
  const bg=base.map(v=>v+(worst-v)*.9*(1-fallback));
  for(const color of fg)assert.ok(contrastRatio(color,bg)>=4.5);
  assert.ok(coverScrim(light,pixels(light?255:0))<fallback);
  assert.equal(coverScrim(light,pixels(worst)),fallback);
 }
});

test('generated alignment validates complete source order and falls back without invented timestamps',()=>{
 const p={state:'available',format:'LRC',source:'yandex',timing:'line',timingOrigin:'aligned',reviewRequired:true,modelRevision:'a'.repeat(40),sourceBaseHash:'b'.repeat(64),text:'Первый\n\nПрипев\nПрипев',lines:[{text:'Первый',startMs:100,endMs:null,startOrigin:'aligned'},{text:'Припев',startMs:200,endMs:null,startOrigin:'aligned'},{text:'Припев',startMs:300,endMs:null,startOrigin:'aligned'}]};
 assert.equal(normalizeStoredLyrics(p,1000).lines.length,3);
 for(const bad of [{...p,reviewRequired:false},{...p,modelRevision:'unknown'},{...p,lines:p.lines.slice(0,2)},{...p,lines:[...p.lines].reverse()},{...p,lines:[{...p.lines[0],text:'wrong'},...p.lines.slice(1)]}]){
  const r=normalizeStoredLyrics(bad,1000);assert.equal(r.lines.length,0);assert.equal(r.text,'');assert.equal(r.state,'transient_error');
 }
 assert.equal(normalizeStoredLyrics({...p,timingOrigin:undefined},1000).lines.length,0);
});

import {transformAvatarCrop} from '../src/profileIdentity.mjs';
test('avatar crop gestures clamp source boundaries and preserve pinch anchor',()=>{
 const initial={zoom:1,x:.5,y:.5};
 const moved=transformAvatarCrop(800,400,initial,{x:0,y:0},{x:1,y:1});assert.equal(moved.x,.25);assert.equal(moved.y,.5);
 const next=transformAvatarCrop(800,400,initial,{x:.1,y:0},{x:.1,y:0},2);assert.equal(next.zoom,2);assert.ok(Math.abs(next.x-.525)<1e-10);
 const max=transformAvatarCrop(800,400,initial,{x:0,y:0},{x:0,y:0},99);assert.equal(max.zoom,5);
 const min=transformAvatarCrop(800,400,max,{x:0,y:0},{x:0,y:0},.001);assert.equal(min.zoom,1);
});

import {keepTitleWords,keepUiWords} from '../src/titleTypography.mjs';
test('title typography joins short words without changing visible spelling or punctuation',()=>{
 assert.equal(keepTitleWords('Король и Шут'),'Король и\u00a0Шут');
 assert.equal(keepTitleWords('Песня о любви'),'Песня о\u00a0любви');
 assert.equal(keepTitleWords('И в лесу'),'И\u00a0в\u00a0лесу');
 assert.equal(keepTitleWords('Rock and Roll'),'Rock and\u00a0Roll');
 assert.equal(keepTitleWords('Иван да Марья'),'Иван да\u00a0Марья');
 assert.equal(keepTitleWords('Песня (И снова ночь)'),'Песня (И\u00a0снова ночь)');
 assert.equal(keepTitleWords('Лесник'),'Лесник');
 assert.equal(keepTitleWords('Король и'),'Король и');
 assert.equal(keepTitleWords('Поездка домой'),'Поездка домой');
 assert.equal(keepTitleWords('Король и\u00a0Шут'),'Король и\u00a0Шут');
});

import {cleanAvatarJpeg} from '../src/profileIdentity.mjs';
test('avatar encoding strips Safari EXIF, Photoshop and comment markers before upload',()=>{
 const prefix='data:image/jpeg;base64,';
 const bytes=[255,216,255,192,0,17,8,0,32,0,32,3,1,17,0,2,17,0,3,17,0,255,218,0,12,3,1,0,2,0,3,0,0,63,0,255,217];
 const original=prefix+btoa(String.fromCharCode(...bytes));
 const metadata=[255,225,0,8,69,120,105,102,0,0,255,237,0,5,1,2,3,255,254,0,5,4,5,6];
 const withExif=prefix+btoa(String.fromCharCode(...bytes.slice(0,2),...metadata,...bytes.slice(2)));
 assert.equal(cleanAvatarJpeg(withExif),original);
 assert.equal(cleanAvatarJpeg(original),original);
 assert.throws(()=>cleanAvatarJpeg(prefix+btoa('not an image')));
 const tooBig=[...bytes];tooBig[9]=3;assert.throws(()=>cleanAvatarJpeg(prefix+btoa(String.fromCharCode(...tooBig))));
});

test('explicit admin access uses existing profile without changing ordinary deep links',()=>{assert.deepEqual(parseRoute('#/admin-access'),{page:'profile',id:''});assert.deepEqual(parseRoute('#/profile'),{page:'profile',id:''});assert.equal(parseRoute('#/admin-access/other').page,'home')});

import {isTrackedShareLaunch,parseTrackedShareStart,trackedShareUrl,normalizePreparedShare,plainShareUrl} from '../src/shareReferral.mjs';
test('tracked sharing preserves public navigation and rejects noncanonical server links',()=>{
 const code='0123456789abcdef0123456789abcdef';
 const url=trackedShareUrl(code,'520');
 assert.equal(url,'https://t.me/anyminusbot?startapp=sh1_'+code+'_t_520');
 assert.equal(plainShareUrl(),'https://t.me/anyminusbot?startapp');
 assert.deepEqual(normalizePreparedShare({code,url:url+'&mode=fullscreen',messageId:'old',expiresAt:100},'520',1000),{code,url,messageId:null,expiresAt:null});
 assert.equal(normalizePreparedShare({code,url:url+'&mode=fullscreen&x=1'},'520'),null);
 assert.deepEqual(parseTrackedShareStart('sh1_'+code+'_t_520'),{code,trackId:'520'});
 assert.equal(parseTrackedShareStart('sh1_'+code+'_t_520?user=1'),null);
 assert.equal(normalizePreparedShare({code,url:'https://example.com',messageId:null},'520'),null);
 assert.deepEqual(normalizePreparedShare({code,url,messageId:'x',expiresAt:1},'520',2000),{code,url,messageId:null,expiresAt:null});
 assert.equal(plainShareUrl('520'),'https://t.me/anyminusbot?startapp=track_520');
});

test('extended Telegram invitations preserve public artist and playback targets and exact fallback',()=>{
 const code='0123456789abcdef0123456789abcdef';
 const preset={music:85,vocals:15,musicMuted:false,vocalsMuted:false,pitch:2,speed:1.2};
 for(const [path,id] of [[artistPath('Дельфин','42'),null],[sharedTrackPath('520',preset,39),'520']]){
  const ordinary=miniAppShareUrl(path),navigation=new URL(ordinary).searchParams.get('startapp');
  const url=trackedShareUrl(code,id,navigation);
  assert.equal(miniAppStartPath(new URL(url).searchParams.get('startapp')),path);
  assert.equal(plainShareUrl(id,navigation),ordinary);
  assert.equal(normalizePreparedShare({code,url},id,1000,navigation).url,url);
  assert.equal(normalizePreparedShare({code,url:trackedShareUrl(code,id)},id,1000,navigation),null);
 }
 const privatePath='am1_'+Buffer.from(JSON.stringify(['p','private-id'])).toString('base64url');
 assert.equal(trackedShareUrl(code,null,privatePath),null);
 assert.equal(miniAppStartPath('sh2_'+code+'_'+privatePath),null);
});

import {validStoryMediaUrl,supportsStoryShare,requestStoryEditor,canShareVideoLink} from '../src/shareReferral.mjs';
test('story editor is limited to approved public asset and canonical invitation; no posting confirmation',()=>{
 const code='0123456789abcdef0123456789abcdef',url=trackedShareUrl(code),media='https://anyminus.github.io/app/brand/story-v1.jpg';
 const calls=[],native={isVersionAtLeast:v=>v==='7.8',shareToStory:(...args)=>calls.push(args)};
 assert.equal(validStoryMediaUrl(media),media);
 for(const x of ['http://anyminus.github.io/app/a.jpg','https://other.invalid/app/a.mp4','https://anyminus.github.io/app/a.jpg?key=private','blob:video'])assert.equal(validStoryMediaUrl(x),null);
 assert.equal(supportsStoryShare(native,media),true);
 assert.equal(requestStoryEditor(native,media,url),true);assert.equal(calls.length,1);assert.equal(calls[0][1].widget_link.url,url);
 assert.equal(requestStoryEditor(native,media,'https://evil.invalid'),false);
 assert.equal(requestStoryEditor({...native,isVersionAtLeast:()=>false},media,url),false);
 assert.equal(calls.length,1);
});
test('combined file and link capability is feature-detected and rejects unavailable native share',()=>{
 const file=new File(['fixture'],'a.mp4',{type:'video/mp4'}),url=trackedShareUrl('0123456789abcdef0123456789abcdef');
 const nav={share:async()=>{},canShare:x=>x.files[0]===file&&x.url===url};
 assert.equal(canShareVideoLink(nav,file,url),true);assert.equal(canShareVideoLink({},file,url),false);assert.equal(canShareVideoLink({...nav,canShare:()=>false},file,url),false);
});

import {encodeSharePlaylist,encodeCollectionShare} from '../src/share-navigation.mjs';
test('public playlist snapshots contain only bounded public track ids and open a read-only route',()=>{
 const ids=['520','42'],payload=encodeSharePlaylist(ids),code='0123456789abcdef0123456789abcdef';
 assert.ok(payload);assert.equal(miniAppStartPath(payload),'/shared-playlist/'+payload);
 assert.equal(miniAppStartPath(new URL(trackedShareUrl(code,null,payload)).searchParams.get('startapp')),'/shared-playlist/'+payload);
 assert.equal(parseRoute('#/shared-playlist/'+payload).page,'shared-playlist');
 assert.equal(encodeSharePlaylist(['520','520']),null);
 assert.equal(encodeSharePlaylist(['private-id']),null);
 assert.equal(encodeSharePlaylist(Array.from({length:31},(_,i)=>String(i+1))),null);
});

 test('server-approved NONE-derived result preserves strict identity and timing checks',()=>{
 const p={state:'available',format:'LRC',source:'asr',timing:'line',timingOrigin:'aligned',reviewRequired:true,modelRevision:'a'.repeat(40),asrRevision:'c'.repeat(40),sourceBaseHash:'b'.repeat(64),generatedResultId:'00000000-0000-4000-8000-000000000001',sdkLyricsFormatAtGeneration:'NONE',generatedWithoutSdkText:true,reviewState:'works',feedbackRequired:false,text:'Synthetic line',lines:[{text:'Synthetic line',startMs:100,endMs:null,startOrigin:'aligned'}]};
 assert.equal(normalizeStoredLyrics(p,1000).lines.length,1);
 assert.equal(normalizeStoredLyrics({...p,source:'external'},1000).lines.length,1);
 for(const bad of [{...p,generatedWithoutSdkText:false},{...p,generatedResultId:'bad'},{...p,asrRevision:'bad'},{...p,reviewState:'needs_rework'},{...p,feedbackRequired:undefined},{...p,lines:[{...p.lines[0],startMs:1000}]}])assert.equal(normalizeStoredLyrics(bad,1000).lines.length,0);
 });

test('quality metadata is preserved only for verified aligned revisions and feedback uses authenticated exact body',async()=>{
 const id='00000000-0000-4000-8000-000000000001';const p={state:'available',format:'LRC',source:'external',timing:'line',timingOrigin:'aligned',reviewRequired:true,modelRevision:'a'.repeat(40),sourceBaseHash:'b'.repeat(64),generatedResultId:id,sdkLyricsFormatAtGeneration:'NONE',generatedWithoutSdkText:true,reviewState:'unreviewed',feedbackRequired:true,text:'Synthetic',lines:[{text:'Synthetic',startMs:100,endMs:null,startOrigin:'aligned'}]};
 assert.deepEqual(normalizeStoredLyrics(p,1000).quality,{generatedResultId:id,feedbackRequired:true});
 assert.equal(normalizeStoredLyrics({...p,generatedResultId:'invalid'},1000).quality,undefined);
 assert.deepEqual(normalizeStoredLyrics({...p,source:'yandex',sdkLyricsFormatAtGeneration:'TEXT',generatedWithoutSdkText:false,feedbackRequired:false},1000).quality,{generatedResultId:id,feedbackRequired:false});
 assert.equal(normalizeStoredLyrics({...p,source:'yandex',sdkLyricsFormatAtGeneration:'TEXT',generatedWithoutSdkText:false},1000).quality,undefined);
 const body={generatedResultId:id,pairOperationId:id,idempotencyKey:id,rating:3,reasons:['text_ahead'],comment:'',positionMs:200};
 const api=createDemoApi('https://api.example.test',async(url,init)=>{assert.equal(new URL(url).pathname,'/demo/lyrics-quality/feedback');assert.equal(init.method,'POST');assert.equal(init.headers.Authorization,'Bearer test-token');assert.deepEqual(JSON.parse(init.body),body);return Response.json({accepted:true})});
 assert.equal((await api.lyricsQualityFeedback(body,'test-token')).accepted,true);
});

test('NONE creation capability and preparation reason survive catalog and status normalization',()=>{
 const t={providerTrackId:'123',title:'Synthetic',artist:'Demo',durationMs:2000,providerLyricsFormat:'NONE',externalLyricsEligible:true};
 assert.equal(normalizeTracks({items:[t]})[0].externalLyricsEligible,true);
 assert.equal(normalizeTracks({items:[{...t,karaokeStatus:{state:'ready',pairOperationId:'00000000-0000-4000-8000-000000000001',karaokeAvailable:false,karaokeUnavailableReason:'lyrics_generation_pending'}}]})[0].karaokeUnavailableReason,'lyrics_generation_pending');
 assert.equal(normalizeJob({state:'none',externalLyricsEligible:false}).externalLyricsEligible,false);
 assert.equal(normalizeJob({state:'none',externalLyricsEligible:'true'}).externalLyricsEligible,undefined);
 assert.equal(normalizeJob({state:'ready',karaokeUnavailableReason:'lyrics_quality_blocked'}).karaokeUnavailableReason,'lyrics_quality_blocked');
});

import {decodeStudio,validStudioLines,studioProposal,offsetStudio,insertStudioLine,validStudioPosition,splitStudioLine,mergeStudioLines,studioLoop} from '../src/lyrics-studio.mjs';
test('approved community revision is playable but private or malformed correction fails closed',()=>{
 const id='00000000-0000-4000-8000-000000000001';const p={state:'available',format:'LRC',source:'external',timing:'line',timingOrigin:'community',reviewRequired:true,modelRevision:'a'.repeat(40),sourceBaseHash:'b'.repeat(64),generatedResultId:id,sdkLyricsFormatAtGeneration:'NONE',generatedWithoutSdkText:true,reviewState:'works',feedbackRequired:false,text:'Synthetic',lines:[{text:'Synthetic',startMs:100,endMs:null,startOrigin:'community'}]};
 assert.equal(normalizeStoredLyrics(p,1000).lines.length,1);assert.equal(normalizeStoredLyrics({...p,reviewState:'unreviewed'},1000).lines.length,0);assert.equal(normalizeStoredLyrics({...p,generatedResultId:undefined},1000).lines.length,0);assert.equal(normalizeStoredLyrics({...p,lines:[{...p.lines[0],startOrigin:'aligned'}]},1000).lines.length,0);
 const envelope={revision:{id,pairId:id,trackId:'123',active:true,publishedBefore:true,sdkFormat:'NONE',durationMs:1000},lyrics:p};
 const base=decodeStudio(envelope,id,id,'123').lines;assert.throws(()=>decodeStudio({...envelope,revision:{...envelope.revision,publishedBefore:false}},id,id,'123'));assert.throws(()=>decodeStudio(envelope,id,id,'456'));assert.equal(studioProposal(base,base,1000),null);assert.equal(studioProposal(offsetStudio(base,-200),base,1000),null);assert.deepEqual(studioProposal(offsetStudio(base,50),base,1000).lines,[{text:'Synthetic',startMs:150}]);assert.equal(validStudioLines(insertStudioLine(base,0,1000),1000),false);
});
test('protected editor audio uses authenticated bounded binary transport',async()=>{const id='00000000-0000-4000-8000-000000000001';const api=createDemoApi('https://api.example.test',async(url,init)=>{assert.equal(new URL(url).pathname,'/demo/lyrics-quality/editor-media');assert.equal(new URL(url).searchParams.get('revision'),id);assert.equal(init.headers.Authorization,'Bearer test-token');return new Response(new Uint8Array([1,2,3]),{headers:{'content-type':'audio/mpeg','content-length':'3'}})});const b=await api.lyricsQualityEditorAudio(id,'vocals','test-token');assert.equal(b.size,3);const bad=createDemoApi('https://api.example.test',async()=>new Response('{}',{headers:{'content-type':'application/json'}}));await assert.rejects(bad.lyricsQualityEditorAudio(id,'vocals','test-token'));});

test('unified editor preserves immutable base, repetition and timing bounds',()=>{
 const base=[{text:'one two three',startMs:1000},{text:'repeat',startMs:3000},{text:'repeat',startMs:5000}];
 assert.equal(validStudioPosition(base,1,1000,7000),false);
 assert.equal(validStudioPosition(base,1,2500,7000),true);
 assert.equal(validStudioPosition(base,2,7000,7000),false);
 const split=splitStudioLine(base,0,7000);
 assert.deepEqual(split.map(l=>[l.text,l.startMs]),[['one two',1000],['three',2000],['repeat',3000],['repeat',5000]]);
 assert.deepEqual(mergeStudioLines(split,0),base);
 assert.equal(splitStudioLine(base,1,7000),base);
 assert.equal(mergeStudioLines(base,2),base);
 assert.deepEqual(studioLoop(base,0,7000),{from:0,to:3000});
 assert.deepEqual(studioLoop(base,2,7000),{from:4000,to:7000});
 assert.equal(studioLoop(base,3,7000),null);
 assert.deepEqual(base.map(l=>l.startMs),[1000,3000,5000]);
});

import {normalizeProposalHistory} from '../src/lyrics-proposal-history.mjs';
test('proposal history accepts only bounded authenticated response shape and opaque cursor',async()=>{const id='00000000-0000-4000-8000-000000000001',parentRevision='00000000-0000-4000-8000-000000000002',v={id,parentRevision,trackId:'123',proposalState:'pending',active:false,createdAt:'2026-01-01T10:00:00Z'};assert.deepEqual(normalizeProposalHistory({items:[{...v,unexpected:'private'}]}),[v]);assert.throws(()=>normalizeProposalHistory({items:[v,v]}));assert.throws(()=>normalizeProposalHistory({items:[{...v,active:true}]}));const api=createDemoApi('https://api.example.test',async(url,init)=>{const u=new URL(url);assert.equal(u.pathname,'/demo/lyrics-quality/my-proposals');assert.equal(u.searchParams.get('beforeId'),id);assert.equal(u.searchParams.get('actor'),null);assert.equal(init.headers.Authorization,'Bearer test-token');return Response.json({items:[v]})});assert.deepEqual(normalizeProposalHistory(await api.lyricsQualityMyProposals(v.createdAt,id,'test-token')),[v]);});


test('public landing marker opens home and does not become an invitation identity',()=>{
 assert.equal(miniAppStartPath('promo_v1'),'/home');
 assert.equal(parseTrackedShareStart('promo_v1'),null);
 for(const invalid of ['promo_v2','promo_v1_123','promo_v1?x=1'])assert.equal(miniAppStartPath(invalid),null);
});


test('native story accepts only the versioned public root story asset',()=>{
 const media='https://anyminus.github.io/story-v1.jpg';assert.equal(validStoryMediaUrl(media),media);
 for(const x of ['https://anyminus.github.io/banner-v1.jpg','https://anyminus.github.io/private.jpg','https://anyminus.github.io/story-v1.jpg?token=abc','https://anyminus.github.io/story-v1.jpg#fragment'])assert.equal(validStoryMediaUrl(x),null);
});

test('home catalog page size is explicit without shrinking unseeded scans',async()=>{
 const urls=[];const api=createDemoApi('https://api.example.test',async url=>{urls.push(new URL(url));return Response.json({items:[],nextCursor:null})});
 await api.catalog(null,undefined,'seed-1',20);
 await api.catalog('20',undefined,'seed-1',20);
 await api.catalog('100',undefined);
 assert.deepEqual(urls.map(u=>[u.searchParams.get('limit'),u.searchParams.get('seed'),u.searchParams.get('cursor')]),[['20','seed-1',null],['20','seed-1','20'],['100',null,'100']]);
});


import {runInNewContext} from 'node:vm';
import {homeStartupScript,homeStartupSeed,takeHomeStartupResponse} from '../src/homeStartup.mjs';
test('early home request starts once and hands the original response to the API client',async()=>{
 const origin='https://api.example.test',seed='seed-startup',calls=[],events=new Map(),timers=new Map();
 let aborted=false,timerId=0;
 const response=new Response(JSON.stringify({items:[],nextCursor:null}));
 const win={location:{hash:'#/home',search:''},crypto:{randomUUID:()=>seed},fetch:(url,init)=>{calls.push({url,init});init.signal.addEventListener('abort',()=>{aborted=true});return Promise.resolve(response)},addEventListener:(type,fn)=>events.set(type,fn),removeEventListener:(type,fn)=>{if(events.get(type)===fn)events.delete(type)},setTimeout:fn=>{timers.set(++timerId,fn);return timerId},clearTimeout:id=>timers.delete(id)};
 const run=()=>runInNewContext(homeStartupScript(origin),{window:win,URL,URLSearchParams,AbortController});
 run();run();
 assert.equal(calls.length,1);assert.equal(homeStartupSeed(origin,win),seed);
 const {url,init}=calls[0];assert.equal(url,origin+'/demo/catalog?limit=20&seed='+seed);assert.equal(init.credentials,'omit');
 assert.equal(takeHomeStartupResponse(url,{...init,credentials:'include'},win),null);
 assert.equal(takeHomeStartupResponse(url+'&cursor=2',init,win),null);
 const parent=new AbortController();
 assert.equal(await takeHomeStartupResponse(url,{...init,signal:parent.signal},win),response);
 assert.equal(homeStartupSeed(origin,win),undefined);assert.equal(takeHomeStartupResponse(url,init,win),null);assert.equal(timers.size,0);
 parent.abort();assert.equal(aborted,true);
 // Deep links never issue an unsolicited home request; route exit clears a pending warm-up.
 win.location.hash='#/track/1';run();assert.equal(calls.length,1);
 win.location.hash='#/home';win.location.search='?code=test';run();assert.equal(calls.length,1);
 win.location.search='';run();assert.equal(calls.length,2);
 win.location.hash='#/profile';events.get('hashchange')();assert.equal(homeStartupSeed(origin,win),undefined);assert.equal(calls[1].init.signal.aborted,true);
 win.location.hash='#/home';run();const timer=[...timers.values()][0];timer();assert.equal(homeStartupSeed(origin,win),undefined);assert.equal(calls[2].init.signal.aborted,true);
 assert.throws(()=>homeStartupScript('https://api.example.test/path'));
});

test('native reload restores the exact active tab route chain, not a home fallback',()=>{
 const nav=createTabHistory('#/search');nav.push('#/artist/Test?author_id=42');nav.push('#/track/101');
 const snapshot=JSON.parse(JSON.stringify(nav.snapshot()));
 const restored=createTabHistory('#/track/101',snapshot);
 assert.equal(restored.active,'search');assert.equal(restored.back(),'#/artist/Test?author_id=42');assert.equal(restored.back(),'#/search');
 assert.equal(createTabHistory('#/track/102',snapshot).back(),'#/home');
 assert.equal(createTabHistory('#/track/101',{...snapshot,stack:['#/profile','#/track/101']}).back(),'#/home');
 assert.equal(createTabHistory('#/track/101',{...snapshot,stack:['#/search','#/settings','#/track/101']}).back(),'#/home');
 assert.equal(nav.current,'#/track/101');
});

import {orderReadinessPhase,orderProcessingPhase} from '../src/karaokeOrderState.mjs';
test('order readiness distinguishes stored audio, explicit lyric errors and current published lyrics',()=>{
 const track={providerLyricsFormat:'TEXT'};
 assert.equal(orderReadinessPhase({state:'running'},track),null);
 assert.equal(orderReadinessPhase({state:'ready',lyricsFormat:null},track),'lyrics_unknown');
 assert.equal(orderReadinessPhase({state:'ready',lyricsFormat:'NONE'},{ }), 'lyrics_unknown');
 assert.equal(orderReadinessPhase({state:'ready',lyricsFormat:'TEXT',lyricsPreparationState:'pending'},track),'lyrics_pending');
 assert.equal(orderReadinessPhase({state:'ready',lyricsFormat:null,lyricsPreparationState:'failed'},track),'lyrics_failed');
 assert.equal(orderReadinessPhase({state:'ready',lyricsFormat:'LRC',karaokeAvailable:false,karaokeUnavailableReason:'lyrics_quality_review'},track),'lyrics_review');
 assert.equal(orderReadinessPhase({state:'ready',lyricsFormat:'LRC'},track),'ready');
 assert.equal(normalizeJob({state:'ready',lyricsFormat:null,lyricsPreparationState:'failed'}).lyricsPreparationState,'failed');
 assert.equal(normalizeJob({state:'ready',lyricsPreparationState:'arbitrary'}).lyricsPreparationState,undefined);
});

import {mergeKaraokeOrders} from '../src/mergeKaraokeOrders.mjs';
test('server order readiness merges independent edits and does not resurrect dismissed notices',()=>{
 const e=(id,state,requestedAt=1)=>({track:{providerTrackId:id},state,requestedAt});
 const raw=x=>JSON.stringify(x),before=raw({'1':e('1','waiting'),'2':e('2','waiting')});
 const remote=raw({'1':e('1','ready'),'2':e('2','waiting')});
 assert.deepEqual(JSON.parse(mergeKaraokeOrders(before,raw({'1':e('1','failed'),'2':e('2','waiting'),'3':e('3','waiting')}),remote)),{'1':e('1','ready'),'2':e('2','waiting'),'3':e('3','waiting')});
 assert.deepEqual(JSON.parse(mergeKaraokeOrders(before,raw({'2':e('2','waiting')}),remote)),{'2':e('2','waiting')});
 assert.deepEqual(JSON.parse(mergeKaraokeOrders(before,raw({'1':e('1','waiting',2),'2':e('2','waiting')}),remote)),{'1':e('1','waiting',2),'2':e('2','waiting')});
 assert.equal(mergeKaraokeOrders(before,raw({'1':e('1','failed'),'2':e('2','waiting')}),remote),remote);
});

import {foregroundOrderReceipt} from '../src/foregroundOrderReceipt.mjs';
test('only visible verified ready card permits fallback acknowledgement',()=>{
 const pair='00000000-0000-4000-8000-000000000001',n={state:'ready',requestedAt:123,track:{providerTrackId:'101',pairOperationId:pair,lyricsFormat:'LRC',karaokeAvailable:true}};
 assert.deepEqual(foregroundOrderReceipt(n,true,true),{trackId:'101',requestedAt:123,pairOperationId:pair});
 assert.equal(foregroundOrderReceipt(n,false,true),null);
 assert.equal(foregroundOrderReceipt(n,true,false),null);
 assert.equal(foregroundOrderReceipt({...n,state:'waiting'},true,true),null);
 assert.equal(foregroundOrderReceipt({...n,track:{...n.track,lyricsFormat:'TEXT'}},true,true),null);
 assert.equal(foregroundOrderReceipt({...n,track:{...n.track,karaokeAvailable:false}},true,true),null);
});

import {markReadyNoticesRead} from '../src/karaokeNoticeRead.mjs';
test('opening ready list marks selected notices read without losing songs or pending orders',()=>{
 const entry=(id,state,requestedAt)=>({track:{providerTrackId:id},state,requestedAt});
 const a=entry('101','ready',1),b=entry('102','ready',2),c=entry('103','waiting',3),d=entry('104','ready',4);
 const original={'101':a,'102':b,'103':c,'104':d};
 const read=markReadyNoticesRead(original,[a,b,c,{...d,requestedAt:3}]);
 assert.equal(read['101'].seen,true);assert.equal(read['102'].seen,true);assert.equal(read['103'],c);assert.equal(read['104'],d);assert.equal(original['101'].seen,undefined);assert.equal(markReadyNoticesRead(read,[a,b]),read);
 assert.equal(parseRoute('#/karaoke-ready').page,'karaoke-ready');
 const server={'101':{...a,track:{...a.track,title:'Canonical'}},'102':b,'103':c,'104':d};
 const merged=JSON.parse(mergeKaraokeOrders(JSON.stringify(original),JSON.stringify(read),JSON.stringify(server)));
 assert.equal(merged['101'].seen,true);assert.equal(merged['101'].track.title,'Canonical');assert.equal(merged['102'].seen,true);
});

import {readyAtIso,sortReadyInbox} from '../src/readyInbox.mjs';
test('ready inbox sorts by completion, never labels request time as ready time',()=>{
 const old={track:{providerTrackId:'101'},state:'ready',requestedAt:1},a={track:{providerTrackId:'102'},state:'ready',requestedAt:100,readyAt:300},b={track:{providerTrackId:'103'},state:'ready',requestedAt:200,readyAt:250};
 assert.deepEqual(sortReadyInbox([old,b,a,{state:'waiting',requestedAt:400}]),[a,b,old]);assert.equal(readyAtIso(old.readyAt),null);assert.equal(readyAtIso(-1),null);assert.equal(readyAtIso('300'),null);assert.equal(readyAtIso(300),new Date(300).toISOString());
 const base={'102':{...a,state:'waiting',readyAt:undefined}},local={'102':a},remote={'102':{...a,readyAt:undefined,seen:true}};
 const merged=JSON.parse(mergeKaraokeOrders(JSON.stringify(base),JSON.stringify(local),JSON.stringify(remote)));assert.equal(merged['102'].readyAt,300);assert.equal(merged['102'].seen,true);
 const newer={'102':{...a,requestedAt:500,readyAt:undefined}};
 assert.equal(JSON.parse(mergeKaraokeOrders(JSON.stringify(local),JSON.stringify(local),JSON.stringify(newer)))['102'].readyAt,undefined);
});

import {generationFailureDelay,generationCooldownRemaining} from '../src/generation-availability.mjs';
test('generation circuit blocks only mutation outages and respects retry-after',()=>{
 const path='/demo/karaoke';
 for(const status of [0,429,500,502,503,504])assert.equal(generationFailureDelay({path,status}),120000);
 assert.equal(generationFailureDelay({path:'/demo/queue/requeue',status:503,retryAfter:240000}),240000);
 for(const status of [400,401,403,404,409,422])assert.equal(generationFailureDelay({path,status}),0);
 assert.equal(generationFailureDelay({path,status:503,apiCode:'lyrics_preflight_unavailable'}),0);
 assert.equal(generationFailureDelay({path:'/demo/karaoke/status',status:502}),0);
 assert.equal(generationFailureDelay({path:'/demo/catalog/playback',status:503}),0);
 assert.equal(generationFailureDelay({path,status:409,apiCode:'karaoke_generation_paused'}),0);
 assert.equal(generationFailureDelay({path,status:503,apiCode:'queue_quota_exhausted'},Date.parse('2026-12-05T23:00:00Z')),3600000);
 assert.equal(generationCooldownRemaining(120000,100000),20000);
 assert.equal(generationCooldownRemaining(100000,100000),0);
 assert.equal(generationCooldownRemaining(Infinity,100000),0);
});
test('legacy HTTP 502 generation response is classified without technical text in UI',async()=>{
 const api=createDemoApi('https://api.example.test',async()=>Response.json({error:{code:'karaoke_enqueue_failed'}},{status:502}));
 await assert.rejects(api.enqueue({providerTrackId:'123',title:'Demo',artist:'Demo',durationMs:96000},'token'),e=>generationFailureDelay(e)===120000);
});

test('accepted, legacy reserved and confirmed executing karaoke have distinct UI phases',()=>{
 for(const raw of [{state:'queued'},{state:'running'},{state:'running',stage:'separating',processingStarted:false},{state:'running',processingStarted:'true'}])assert.equal(orderProcessingPhase(normalizeJob(raw)),'queued');
 assert.equal(orderProcessingPhase(normalizeJob({state:'running',processingStarted:true})),'processing');
 assert.equal(orderProcessingPhase(normalizeJob({state:'running',stage:'publishing'})),'publishing');
 assert.equal(orderProcessingPhase(normalizeJob({state:'ready',processingStarted:true})),null);
});

test('song share links stay direct Telegram Mini App links with or without attribution and options',()=>{
 const code='0123456789abcdef0123456789abcdef';
 const preset={music:85,vocals:23,musicMuted:false,vocalsMuted:true,pitch:-2,speed:1.2};
 for(const path of [sharedTrackPath('101'),sharedTrackPath('101',null,157),sharedTrackPath('101',preset,157)]){
  const direct=miniAppShareUrl(path),start=new URL(direct).searchParams.get('startapp');
  const navigation=start.startsWith('am1_')?start:null;
  const issued=trackedShareUrl(code,'101',navigation);
  for(const url of [direct,plainShareUrl('101',navigation),normalizePreparedShare({code,url:issued},'101',1000,navigation).url]){
   const link=new URL(url);
   assert.equal(link.origin,'https://t.me');assert.equal(link.pathname,'/anyminusbot');assert.equal(link.searchParams.size,1);
   assert.equal(miniAppStartPath(link.searchParams.get('startapp')),path);
  }
 }
});
test('release socket snapshots validate version and ignore unrelated frames',async()=>{
 const {releaseSocketManifest}=await import('../src/release-version.mjs');
 assert.equal(releaseSocketManifest({v:2,type:'app.updated',version:'0.8.8+15.2'}),null);
 assert.equal(releaseSocketManifest({v:1,type:'karaoke.ready',version:'0.8.8+15.2'}),null);
 assert.equal(releaseSocketManifest({v:1,type:'app.updated',version:'0.8.8-experimental'}),null);
 assert.deepEqual(releaseSocketManifest({v:1,type:'app.updated',version:'0.8.8+15.2',highlights:[' one ','two','ignored']}),{schemaVersion:1,version:'0.8.8+15.2',highlights:['one','two']});
});
test('Pages publisher posts only one verified version to a fixed endpoint and verifies its receipt',async()=>{
 const {announcePublishedBuild}=await import('../scripts/pages-smoke.mjs');
 const token='x'.repeat(32),version='0.8.8+15.2';let called=0;
 await announcePublishedBuild(version,token,async(url,init)=>{
  called++;
  assert.equal(url,'https://anyminus-demo-search-dev.demo-search.workers.dev/demo/notifications/app-update');
  assert.equal(init.method,'POST');assert.equal(init.redirect,'error');
  assert.equal(init.headers.authorization,'Bearer '+token);assert.deepEqual(JSON.parse(init.body),{version});
  return Response.json({published:true,version});
 });
 assert.equal(called,1);
 await assert.rejects(announcePublishedBuild(version,'',()=>{throw Error('must not fetch')}),/credential missing/);
 await assert.rejects(announcePublishedBuild(version,token,()=>Promise.resolve(Response.json({published:true,version:'0.8.8+15.1'}))),/did not acknowledge/);
});

import {normalizeRecordingStory,recordingStoryPremium,recordingStoryAllowed,recordingStoryCaption,requestRecordingStory} from '../src/recordingStory.mjs';
test('personal story media is bounded to the API origin, expires, and uses a tracked widget without reporting publication',()=>{const now=1796490000000,origin='https://example.test',expiresAt=now+900000,media={url:origin+'/v1/recording-story/media/'+expiresAt+'-0123456789abcdef0123456789abcdef.mp4',expiresAt},link=trackedShareUrl('0123456789abcdef0123456789abcdef','101');assert.equal(normalizeRecordingStory(media,origin,now),media.url);assert.equal(normalizeRecordingStory({...media,url:media.url.replace(origin,'https://evil.test')},origin,now),null);assert.equal(normalizeRecordingStory(media,origin,expiresAt),null);assert.equal(normalizeRecordingStory({...media,url:media.url+'?x=1'},origin,now),null);const calls=[];const native={initDataUnsafe:{user:{is_premium:true}},isVersionAtLeast:()=>true,shareToStory:(...args)=>calls.push(args)};assert.equal(requestRecordingStory({...native,initDataUnsafe:{user:{}}},media,origin,link,now),false);assert.equal(calls.length,0);assert.equal(requestRecordingStory(native,media,origin,link,now),true);assert.deepEqual(calls,[[media.url,{text:"🎤 Твой голос. Твоя сцена!\n\nЛюбимые песни в караоке прямо в Telegram. Меняй тональность и темп, пой под синхронный текст, записывай видео и делись выступлениями.\n\nПопробуй и спой по-своему! 🎶",widget_link:{url:link,name:'Спеть караоке'}}]]);assert.equal(requestRecordingStory(native,media,origin,'https://t.me/anyminusbot?startapp=track_101',now),false);assert.equal(calls.length,1);});

import {storyVideoPlan} from '../src/recordingStory.mjs';
test('story compression respects duration-based budget and never upscales',()=>{const short=storyVideoPlan(60,1080),long=storyVideoPlan(240,1080);assert.equal(short.width,720);assert.ok(long.width<short.width);assert.equal(long.audioBitrate,256000);assert.ok((long.videoBitrate+long.audioBitrate)*240/8<28_000_000);assert.equal(storyVideoPlan(60,320).width,320);assert.throws(()=>storyVideoPlan(601,720));assert.throws(()=>storyVideoPlan(0,720));});

test('recording Stories requires explicit Telegram Premium and fails closed on absent or malformed launch data',()=>{for(const native of [undefined,{}, {initDataUnsafe:{user:{}}},{initDataUnsafe:{user:{is_premium:false}}},{initDataUnsafe:{user:{is_premium:'true'}}},{initData:'user=invalid'}])assert.equal(recordingStoryPremium(native),false);assert.equal(recordingStoryPremium({initDataUnsafe:{user:{is_premium:true}}}),true);assert.equal(recordingStoryPremium({initData:new URLSearchParams({user:JSON.stringify({is_premium:true})}).toString()}),true);assert.equal(recordingStoryPremium({initDataUnsafe:{user:{}},initData:new URLSearchParams({user:JSON.stringify({is_premium:true})}).toString()}),false)});

import {storyWaitingMessage} from '../src/recordingStory.mjs';
test('friendly Stories waiting copy changes every four seconds and does not promise native publication',()=>{assert.equal(storyWaitingMessage('prepare',0),"Готовим твоё выступление…");assert.notEqual(storyWaitingMessage('compress',0),storyWaitingMessage('compress',4000));assert.equal(storyWaitingMessage('upload',0),"Отправляем видео в Telegram…");assert.equal(storyWaitingMessage('almost',0),"Ещё немного, видео уже почти отправлено!");assert.equal(storyWaitingMessage('editor',0),"Видео готово! Ждём Telegram.");assert.notEqual(storyWaitingMessage('editor',0),storyWaitingMessage('editor',4000));assert.equal(storyWaitingMessage('editor',24000),"Telegram пока не открыл Stories? Попробуй ещё раз или сохрани видео.");assert.equal(storyWaitingMessage('editor',60000),"Telegram пока не открыл Stories? Попробуй ещё раз или сохрани видео.");assert.equal(storyWaitingMessage('unknown',NaN),"Готовим твоё выступление…")});


test('UI typography joins conjunctions and prepositions in five locales and preserves explicit line breaks',()=>{
 for(const [raw,expected] of [['Функция доступна только с подпиской Telegram Premium.','Функция доступна только с\u00a0подпиской Telegram Premium.'],['И в лесу','И\u00a0в\u00a0лесу'],['Listen with headphones','Listen with\u00a0headphones'],['Musik für dich','Musik für\u00a0dich'],['Canta con amigos','Canta con\u00a0amigos'],['Μουσική για όλους','Μουσική για\u00a0όλους'],['Песня в\nлесу','Песня в\nлесу']]){assert.equal(keepUiWords(raw),expected);assert.equal(keepUiWords(expected),expected)}
});
test('only verified admin bypasses the Premium gate and uses native Story without a premium widget',()=>{const now=1796490000000,origin='https://example.test',expiresAt=now+900000,media={url:origin+'/v1/recording-story/media/'+expiresAt+'-0123456789abcdef0123456789abcdef.mp4',expiresAt},link=trackedShareUrl('0123456789abcdef0123456789abcdef','101');const calls=[],native={initDataUnsafe:{user:{is_premium:false}},isVersionAtLeast:()=>true,shareToStory:(...args)=>calls.push(args)};assert.equal(recordingStoryAllowed(native,false),false);assert.equal(recordingStoryAllowed(native,'true'),false);assert.equal(recordingStoryAllowed(native,true),true);assert.equal(requestRecordingStory(native,media,origin,link,now),false);assert.equal(requestRecordingStory(native,media,origin,link,now,true),true);assert.deepEqual(calls,[[media.url,{text:"🎤 Твой голос. Твоя сцена!\n\nЛюбимые песни в караоке прямо в Telegram. Меняй тональность и темп, пой под синхронный текст, записывай видео и делись выступлениями.\n\nПопробуй и спой по-своему! 🎶"}]]);assert.equal(requestRecordingStory({...native,isVersionAtLeast:()=>false},media,origin,link,now,true),false)});


test('personal recording Story uses approved localized promotional copy without a URL and fits the native caption limit',()=>{const expected={"ru":"🎤 Твой голос. Твоя сцена!\n\nЛюбимые песни в караоке прямо в Telegram. Меняй тональность и темп, пой под синхронный текст, записывай видео и делись выступлениями.\n\nПопробуй и спой по-своему! 🎶","en":"🎤 Your voice. Your stage!\n\nSing your favorite songs right in Telegram. Adjust pitch and tempo, sing along with synced lyrics, record videos and share your performances.\n\nSing your way! 🎶","de":"🎤 Deine Stimme. Deine Bühne!\n\nSing deine Lieblingssongs in Telegram. Ändere Tonart und Tempo, sing mit synchronen Texten, nimm Videos auf und teile deine Auftritte.\n\nSing auf deine Art! 🎶","es":"🎤 Tu voz. ¡Tu escenario!\n\nCanta tus canciones favoritas en Telegram. Cambia el tono y el tempo, sigue la letra sincronizada, graba vídeos y comparte tus actuaciones.\n\n¡Canta a tu manera! 🎶","el":"🎤 Η φωνή σου. Η σκηνή σου!\n\nΤραγούδα τα αγαπημένα σου τραγούδια στο Telegram. Άλλαξε τόνο και ρυθμό, τραγούδα με συγχρονισμένους στίχους, γράψε βίντεο και μοιράσου τα.\n\nΤραγούδα όπως θες! 🎶"};for(const [language,caption] of Object.entries(expected)){assert.equal(recordingStoryCaption(language),caption);assert.ok(caption.length<=200);assert.doesNotMatch(caption,/https?:\/\/|t\.me\//i)}});

test('player exit returns to the last non-player page and clears the whole player chain',()=>{
 for(const origin of ['#/home','#/live','#/search','#/favorites','#/history','#/settings','#/artist/Test?author_id=42','#/collection/example','#/shared-playlist/example','#/karaoke-ready','#/karaoke-notifications','#/lyrics-notifications','#/playlists','#/playlist/example']){
  const nav=createTabHistory(origin),active=nav.active;
  for(const path of ['#/track/101','#/player/102','#/prepare/103','#/track/104'])nav.push(path);
  assert.equal(nav.backFromPlayer(),origin);assert.equal(nav.active,active);
  assert.equal(nav.snapshot().stack.at(-1),origin);assert.ok(nav.snapshot().stack.every(h=>!['track','player','prepare'].includes(parseRoute(h).page)));
  if(active!=='home'){nav.select('home');assert.equal(nav.select(active),origin)}
 }
 for(const path of ['#/track/101','#/player/101','#/prepare/101'])assert.equal(createTabHistory(path).backFromPlayer(),'#/home');
});
test('player chain retains origin across bounded history, hash navigation, and restored snapshots',()=>{
 const origin='#/artist/Test?author_id=42',nav=createTabHistory('#/search');
 nav.push(origin);for(let i=101;i<181;i++)nav.sync('#/track/'+i);
 assert.equal(nav.snapshot().stack.length,24);
 const restored=createTabHistory('#/track/180',nav.snapshot());
 assert.equal(restored.backFromPlayer(),origin);assert.equal(restored.back(),'#/search');
 nav.sync('#/track/179');assert.equal(nav.backFromPlayer(),origin);
 nav.push('#/track/201');nav.push('#/artist/Other?author_id=43');nav.push('#/track/202');nav.push('#/track/203');
 assert.equal(nav.backFromPlayer(),'#/artist/Other?author_id=43');
});
test('ordinary song details remain independent pages and survive a restored player chain',()=>{
 const origin='#/track/101',nav=createTabHistory('#/favorites');
 nav.push(origin);nav.markCurrentDetail(true);
 nav.push('#/track/102');nav.push('#/track/103');
 const restored=createTabHistory('#/track/103',nav.snapshot());
 assert.equal(restored.backFromPlayer(),origin);assert.equal(restored.back(),'#/favorites');
 assert.equal(nav.back(),'#/track/102'); // ordinary Back remains single-step
 nav.back();nav.markCurrentDetail(false);nav.push('#/track/104');
 assert.equal(nav.backFromPlayer(),'#/favorites');
});


import {installAbortSignalCompat} from '../src/abortSignalCompat.mjs';
test('legacy AbortSignal timeout aborts with TimeoutError',async()=>{const legacy={};installAbortSignalCompat(legacy);const signal=legacy.timeout(5);assert.equal(signal.aborted,false);await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}));assert.equal(signal.aborted,true);assert.equal(signal.reason.name,'TimeoutError')});
test('legacy AbortSignal any preserves first abort and handles already aborted signals',()=>{const legacy={};installAbortSignalCompat(legacy);const a=new AbortController(),b=new AbortController();const combined=legacy.any([a.signal,b.signal,a.signal]);assert.equal(combined.aborted,false);b.abort(new DOMException('cancelled','AbortError'));assert.equal(combined.reason,b.signal.reason);a.abort();assert.equal(combined.reason,b.signal.reason);assert.equal(legacy.any([b.signal,a.signal]).reason,b.signal.reason);assert.equal(legacy.any([]).aborted,false)});
test('native AbortSignal methods are kept unchanged and installation is idempotent',()=>{const timeout=()=>{},any=()=>{};const modern={timeout,any};installAbortSignalCompat(modern);assert.equal(modern.timeout,timeout);assert.equal(modern.any,any);const legacy={};installAbortSignalCompat(legacy);const first=legacy.timeout;installAbortSignalCompat(legacy);assert.equal(legacy.timeout,first)});
test('legacy combined signal retains timeout and user cancellation',async()=>{const legacy={};installAbortSignalCompat(legacy);const controller=new AbortController();const signal=legacy.any([controller.signal,legacy.timeout(5)]);await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}));assert.equal(signal.reason.name,'TimeoutError');const cancel=new AbortController();const other=legacy.any([cancel.signal,legacy.timeout(5)]);cancel.abort();assert.equal(other.reason.name,'AbortError')});

test('live route changes recover quickly without treating generic interruption or cached labels as new evidence',()=>{
 const d=createAutoRouteDetector(),normal={mode:'auto',native:false,contextState:'running',playing:true,outputMs:15,carPlayLabel:false,outputLabelsVisible:false,clockRatio:1};
 for(let t=0;t<2000;t+=250)assert.equal(d.sample(normal,t),null);
 const high={...normal,outputMs:1614};
 assert.equal(d.sample(high,2000),null);assert.equal(d.sample(normal,2250),null);
 assert.equal(d.sample(high,2500),null);assert.equal(d.sample(high,2750),'high-output-latency');
 d.reset();const interrupted={...high,interrupted:true,contextState:'interrupted'};
 for(let t=0;t<=1000;t+=250)assert.equal(d.sample(interrupted,t),null);
 assert.equal(d.sample({...interrupted,recentDeviceChange:true},1250),null);
 assert.equal(d.sample({...interrupted,recentDeviceChange:true},1500),'high-output-latency');
 d.reset();const named={...normal,carPlayLabel:true,outputLabelsVisible:true,deviceRevision:1};
 assert.equal(d.sample(named,0),null);assert.equal(d.sample(named,250),'carplay-output-name');
 const absent={...normal,native:true,contextState:'closed',outputLabelsVisible:true,deviceRevision:2};
 for(let t=500;t<=2000;t+=250)assert.equal(d.sample(absent,t),null);
 assert.equal(d.sample({...absent,deviceRevision:3},2250),null);assert.equal(d.sample({...absent,deviceRevision:4},2500),'carplay-output-name-lost');
 d.reset();assert.equal(d.sample(high,0),null);d.suspend();assert.equal(d.sample(high,250),null);
 assert.equal(d.sample({...high,mode:'standard'},500),null);
});
test('automatic Web Audio watchdog detects a sustained stall in 480 ms without changing native tolerance',()=>{
 const w=createOutputWatchdog();for(let n=0;n<=1600;n+=80)assert.equal(w.sample(n/1000,n,true,400),false);
 for(let n=1680;n<2080;n+=80)assert.equal(w.sample(1.6,n,true,400),false);
 assert.equal(w.sample(1.6,2080,true,400),true);
});

import {countdownPopContinuous,countdownPopDigits,countdownPopFrame,COUNTDOWN_POP_DURATION,COUNTDOWN_POP_EXIT} from '../src/countdownPop.mjs';
test('countdown pop-in preserves unchanged digits and settles within one second',()=>{
 assert.equal(countdownPopContinuous(12,11),true);assert.equal(countdownPopContinuous(12,9),false);assert.equal(countdownPopContinuous(3,4),false);assert.equal(countdownPopContinuous(null,5),false);assert.equal(countdownPopContinuous(1,null),false);
 assert.deepEqual(countdownPopDigits(11,12).map(d=>[d.digit,d.old,d.changed]),[['1',null,false],['1','2',true]]);assert.deepEqual(countdownPopDigits(9,10).map(d=>[d.digit,d.old]),[['9','0']]);assert.equal(countdownPopDigits(5,null)[0].changed,false);
 assert.deepEqual(countdownPopFrame(0),{offset:.52,scale:.7,alpha:0,blur:1});assert.deepEqual(countdownPopFrame(COUNTDOWN_POP_DURATION),{offset:0,scale:1,alpha:1,blur:0});assert.equal(countdownPopFrame(240).scale>1,true);assert.equal(countdownPopFrame(0,true).alpha,1);assert.equal(countdownPopFrame(COUNTDOWN_POP_EXIT,true).alpha,0);
 for(let t=0;t<=COUNTDOWN_POP_DURATION;t+=7){const f=countdownPopFrame(t);assert.ok(f.alpha>=0&&f.alpha<=1&&Number.isFinite(f.scale));}
});


test('the single owner alias is accepted only for launch reporting',()=>{
 assert.equal(isTrackedShareLaunch('1'),true);
 for(const value of ['0','2','01','1_t_520','promo_v1',null])assert.equal(isTrackedShareLaunch(value),false);
 assert.equal(parseTrackedShareStart('1'),null);
 assert.equal(trackedShareUrl('1'),null);
 assert.equal(isTrackedShareLaunch('sh1_0123456789abcdef0123456789abcdef'),true);
});

test('Cloudflare ignores canonical GitHub release replay and clears its notice after loading the new revision',async()=>{
 const {cloudflareRelease,releaseSocketManifest}=await import('../src/release-version.mjs');
 const old='a'.repeat(40),next='b'.repeat(40);
 const sameVersion={schemaVersion:1,channel:'production',version:'0.8.8',originBuild:next,highlights:['new']};
 const replay=releaseSocketManifest({v:1,type:'app.updated',version:'0.8.8+711.1'});
 assert.equal(cloudflareRelease(old,replay),undefined);
 assert.equal(cloudflareRelease(old,{...sameVersion,originBuild:old}),null);
 assert.deepEqual(cloudflareRelease(old,sameVersion),{key:next,version:'0.8.8',highlights:['new']});
 assert.equal(cloudflareRelease(next,sameVersion),null);
 assert.equal(cloudflareRelease(old,{...sameVersion,channel:'experimental'}),undefined);
 assert.equal(cloudflareRelease(null,sameVersion),undefined);
});

// Independent experimental laboratory tests; production probe remains unchanged.
import './latency-lab.test.mjs';

import './latency-lab-stage2.test.mjs';


import {verifiedPairPlan,analyzeVerifiedPair,verifiedWarmupMs,verifiedPairToleranceMs,speakerProbeRangeMs,extendedProbeRangeMs} from '../src/latencyProbe.mjs';
test('production verified pair isolates repeated chirps at ordinary and extended route ranges',()=>{
 assert.equal(verifiedWarmupMs,2000);assert.equal(verifiedPairToleranceMs,10);
 for(const rate of [4000,44100/11,4410,4800])for(const range of [speakerProbeRangeMs,extendedProbeRangeMs]){
  const p=verifiedPairPlan(rate,range);assert.equal(p.references.length,2);assert.equal(p.references[0],p.references[1]);assert.equal(p.maxLag,Math.floor(rate*range/1000));
  assert(p.offsets[1]>p.offsets[0]+p.maxLag+p.references[0].length);assert(p.spacingMs>=899.5);if(range===2000)assert(p.spacingMs>=2249.5);
  const capture=(a,b)=>{const s=new Float32Array(p.count);for(const [i,l] of [a,b].entries())if(l!==null)s.set(p.references[i],p.offsets[i]+Math.round(l*rate/1000));return s};
  for(const lag of [0,70,125,range]){const r=analyzeVerifiedPair(capture(lag,lag),p,rate);assert.equal(r.reading?.ms,lag);assert.equal(r.details.hits.length,2);assert.equal(r.details.spreadMs,0);}
  const agree=analyzeVerifiedPair(capture(100,109),p,rate);assert(agree.reading);assert(agree.details.spreadMs<=10);
  const disagree=analyzeVerifiedPair(capture(100,111),p,rate);assert.equal(disagree.reading,null);assert.equal(disagree.details.reason,'inconsistent-signal-delays');
  for(const missing of [capture(100,null),capture(null,100),capture(null,null)]){const r=analyzeVerifiedPair(missing,p,rate);assert.equal(r.reading,null);assert.equal(r.details.reason,'missing-or-ambiguous-signal');}
 }
 assert.throws(()=>verifiedPairPlan(4000,650));assert.throws(()=>verifiedPairPlan(0,600));
});

import {desktopRecordingClient,nativeRecordingDownloadSupported,normalizeRecordingDownload} from '../src/recordingStory.mjs';
test('desktop recording is selected by Telegram platform, not mobile user agent',()=>{
 assert.equal(desktopRecordingClient({platform:'tdesktop'},'Win32'),true);
 assert.equal(desktopRecordingClient({platform:'macos'}),true);
 assert.equal(desktopRecordingClient({},'Win32'),true);
 assert.equal(desktopRecordingClient({platform:'android'},'Win32'),false);
 assert.equal(desktopRecordingClient({platform:'ios'},'MacIntel'),false);
 assert.equal(nativeRecordingDownloadSupported({downloadFile(){},isVersionAtLeast:()=>true}),true);
 assert.equal(nativeRecordingDownloadSupported({downloadFile(){},isVersionAtLeast:()=>false}),false);
 assert.equal(nativeRecordingDownloadSupported({}),false);
});
test('native recording download capabilities are origin, lifetime and original-format bound and cannot be used as Stories',()=>{
 const now=1796490000000,expiresAt=now+900000,origin='https://example.test';
 for(const ext of ['webm','mp4']){
  const value={expiresAt,url:origin+'/v1/recording-story/media/'+expiresAt+'-0123456789abcdef0123456789abcdef-download.'+ext};
  assert.equal(normalizeRecordingDownload(value,origin,ext,now),value.url);
  assert.equal(normalizeRecordingDownload(value,origin,ext,expiresAt),null);
  assert.equal(normalizeRecordingDownload(value,'https://evil.test',ext,now),null);
  assert.equal(normalizeRecordingDownload(value,origin,ext==='mp4'?'webm':'mp4',now),null);
  assert.equal(normalizeRecordingDownload({...value,url:value.url+'?x=1'},origin,ext,now),null);
  assert.equal(normalizeRecordingStory(value,origin,now),null);
 }
});

import {createConnectivityProbe,diagnoseNetworkFailure} from '../src/api.mjs';
test('network diagnosis probes a real static resource even when navigator reports online and shares concurrent checks',async()=>{
 const calls=[];let fail=true;
 const probe=createConnectivityProbe(async(url,init)=>{calls.push({url,init});if(fail)throw new TypeError('network');return new Response(null,{status:503})},()=> 'https://app.example.test/app/manifest.webmanifest',()=>true,30);
 const [first,second]=await Promise.all([diagnoseNetworkFailure('/demo/catalog',undefined,probe),diagnoseNetworkFailure('/demo/search',undefined,probe)]);
 assert.equal(first.status,0);assert.equal(first.networkState,'offline');assert.equal(second.networkState,'offline');assert.match(first.message,/интернету/);assert.equal(calls.length,1);
 assert.equal(calls[0].init.method,'HEAD');assert.equal(calls[0].init.cache,'no-store');assert.equal(calls[0].init.credentials,'omit');assert.equal(calls[0].init.mode,'same-origin');assert.equal(calls[0].init.referrerPolicy,'no-referrer');
 fail=false;const recovered=await diagnoseNetworkFailure('/demo/catalog',undefined,probe);assert.equal(recovered.networkState,'server');assert.match(recovered.message,/сервером/);assert.equal(calls.length,2);
});
test('network diagnosis has a deadline, preserves cancellation and does not infer a cause without a probe',async()=>{
 const stalled=createConnectivityProbe(()=>new Promise(()=>{}),()=> 'https://app.example.test/manifest.webmanifest',()=>true,10);
 assert.equal(await stalled(),'offline');
 const c=new AbortController();const reason=new DOMException('navigation','AbortError');c.abort(reason);
 let called=false;await assert.rejects(diagnoseNetworkFailure('/demo/catalog',c.signal,()=>{called=true;return Promise.resolve('offline')}),e=>e===reason);assert.equal(called,false);
 const missing=createConnectivityProbe(()=>{throw Error('must not fetch')},()=>null,()=>true);assert.equal(await missing(),'unknown');
 const hinted=createConnectivityProbe(()=>{throw Error('must not fetch')},()=>null,()=>false);assert.equal(await hinted(),'offline');
 const staleHint=createConnectivityProbe(async()=>new Response(null,{status:200}),()=> 'https://app.example.test/manifest.webmanifest',()=>false);assert.equal(await staleHint(),'server');
});
test('API transport failure preserves status, route and single mutation attempt',async()=>{
 let calls=0;const api=createDemoApi('https://api.example.test',async()=>{calls++;throw new TypeError('network')});
 await assert.rejects(api.enqueue({providerTrackId:'123',title:'Test',artist:'Artist',durationMs:8000},'synthetic-token'),e=>e.status===0&&e.path==='/demo/karaoke');assert.equal(calls,1);
});

import {externalLyricsBetaState} from '../src/lyrics.mjs';
test('external lyric discovery is independent from karaoke admission',()=>{
 for(const [meta,state] of [
 [
  null,
  "unavailable"
 ],
 [
  {},
  "unavailable"
 ],
 [
  {
   "externalLyricsPreflight": "found"
  },
  "unavailable"
 ],
 [
  {
   "externalLyricsPreflight": "found",
   "externalLyricsEligible": false
  },
  "unavailable"
 ],
 [
  {
   "externalLyricsPreflight": "found",
   "externalLyricsEligible": true
  },
  "found"
 ],
 [
  {
   "externalLyricsPreflight": "found",
   "externalLyricsDiscovery": "found",
   "externalLyricsEligible": true
  },
  "found"
 ],
 [
  {
   "externalLyricsPreflight": "found",
   "externalLyricsDiscovery": "stored",
   "externalLyricsEligible": true
  },
  "unavailable"
 ],
 [
  {
   "externalLyricsPreflight": "disabled",
   "externalLyricsDiscovery": "found",
   "externalLyricsEligible": false
  },
  "found_blocked"
 ],
 [
  {
   "externalLyricsPreflight": "disabled",
   "externalLyricsDiscovery": "stored",
   "externalLyricsEligible": false
  },
  "stored"
 ],
 [
  {
   "externalLyricsPreflight": "disabled",
   "externalLyricsDiscovery": "found",
   "externalLyricsEligible": true
  },
  "unavailable"
 ],
 [
  {
   "externalLyricsPreflight": "disabled",
   "externalLyricsDiscovery": "unavailable",
   "externalLyricsEligible": false
  },
  "unavailable"
 ],
 [
  {
   "externalLyricsPreflight": "disabled"
  },
  "disabled"
 ],
 [
  {
   "externalLyricsPreflight": "not_found",
   "externalLyricsDiscovery": "not_found",
   "externalLyricsEligible": false
  },
  "not_found"
 ],
 [
  {
   "externalLyricsPreflight": "not_found",
   "externalLyricsDiscovery": "found",
   "externalLyricsEligible": false
  },
  "unavailable"
 ],
 [
  {
   "externalLyricsPreflight": "unavailable",
   "externalLyricsDiscovery": "found",
   "externalLyricsEligible": false
  },
  "unavailable"
 ]
])assert.equal(externalLyricsBetaState(meta),state,JSON.stringify(meta));
});

test('short campaign aliases are eligible only for signed launch reporting, not ordinary share parsing',()=>{
 for(const value of ['github','youtube','my-site','abc123']){assert.equal(isTrackedShareLaunch(value),true);assert.equal(parseTrackedShareStart(value),null);}
 for(const value of ['a','GitHub','track_123','artist_123','promo_v1','start','sh1','github_repo','abcdefghijklm','1abc',null])assert.equal(isTrackedShareLaunch(value),false);
});

import {findProfilePlaylists,readPublicPlaylists} from '../src/playlistSearch.mjs';
test('match profile playlists across letter variants and word order',()=>{
 const rows=[{id:'one',name:'Новогодняя Ёлка',trackIds:['1']},{id:'two',name:'Summer',trackIds:['2']}];
 assert.deepEqual(findProfilePlaylists(rows,'ёлка новогодняя'),[rows[0]]);
 assert.deepEqual(findProfilePlaylists(rows,'Е'),[]);
});
test('public playlist discovery only trusts bounded IDs, ordered tracks and plain titles',()=>{
 const valid={id:'ym-77-4',title:'Holiday',trackIds:['3','2','3']};
 assert.deepEqual(readPublicPlaylists({playlists:[valid,valid,{id:'https://example.test',title:'bad',trackIds:['3']},{...valid,id:'ym-77-5',trackIds:['evil']},{...valid,id:'ym-77-6',title:'Bad\nname'}]}),[{id:'public-ym-77-4',name:'Holiday',trackIds:['3','2']}]);
 assert.deepEqual(readPublicPlaylists({playlists:Array(21).fill(valid)}),[]);
});

test('editor accepts blank stanza separators without accepting changed source words',()=>{
 const id='00000000-0000-4000-8000-000000000001';
 const lines=[{text:'First line',startMs:100,endMs:null,startOrigin:'aligned'},{text:'Second line',startMs:300,endMs:null,startOrigin:'aligned'}];
 const revision={id,pairId:id,trackId:'123',active:true,publishedBefore:true,sdkFormat:'TEXT',durationMs:1000};
 const lyrics={state:'available',format:'LRC',timing:'line',timingOrigin:'aligned',text:'\r\nFirst line\r\n \r\nSecond line\r\n',lines};
 assert.equal(decodeStudio({revision,lyrics},id,id,'123').lines.length,2);
 assert.throws(()=>decodeStudio({revision,lyrics:{...lyrics,text:'First line\nChanged line'}},id,id,'123'));
 assert.throws(()=>decodeStudio({revision,lyrics:{...lyrics,lines:[lines[1],lines[0]]}},id,id,'123'));
});

test('public collection links route directly in Telegram with or without a referral',()=>{
 const code='0123456789abcdef0123456789abcdef',id='08261bb8-a98a-421f-9801-4ba7bba00d9b';
 for(const [kind,target,path] of [['public',id,'/public-playlist/'+id],['external','ym-7-8','/collection/external-ym-7-8']]){
  const navigation=encodeCollectionShare(kind,target);
  assert.ok(navigation);
  assert.equal(miniAppStartPath(navigation),path);
  const url=trackedShareUrl(code,null,navigation);
  const start=new URL(url).searchParams.get('startapp');
  assert.equal(miniAppStartPath(start),path);
  assert.deepEqual(parseTrackedShareStart(start),{code,trackId:null,navigation});
  assert.equal(isTrackedShareLaunch(start),true);
 }
 assert.equal(encodeCollectionShare('public','../profile'),null);
 assert.equal(encodeCollectionShare('external','ym-0-8'),null);
 assert.equal(encodeCollectionShare('private',id),null);
});

import {invitationShareUrl,browserReferralToken} from '../src/miniAppLinks.mjs';
test('invite destination follows current browser URL and strips unrelated credentials',()=>{
 const code='0123456789abcdef0123456789abcdef',navigation=encodeCollectionShare('public','08261bb8-a98a-421f-9801-4ba7bba00d9b');
 const link=trackedShareUrl(code,null,navigation);
 for(const base of ['https://anyminus.github.io/app/','https://anyminus.pages.dev/']){
  const href=base+'?private=discard#/profile',web=invitationShareUrl(link,'browser',href,{});
  assert.equal(new URL(web).origin,new URL(base).origin);
  assert.equal(new URL(web).pathname,new URL(base).pathname);
  assert.equal(new URL(web).searchParams.has('private'),false);
  assert.equal(browserReferralToken(web),new URL(link).searchParams.get('startapp'));
  assert.equal(new URL(web).hash,'#/public-playlist/08261bb8-a98a-421f-9801-4ba7bba00d9b');
  assert.equal(invitationShareUrl(link,'mini',href,{}),link);
  assert.equal(invitationShareUrl(plainShareUrl(),'browser',href,{}),base+'#/home');
  assert.equal(browserReferralToken(web.replace('#/public-playlist/','#/collection/')),null);
 }
 assert.equal(invitationShareUrl('https://evil.example/?startapp=track_1','browser','https://anyminus.pages.dev/',{}),null);
});
