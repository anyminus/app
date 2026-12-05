import {useState} from 'react';
import type {Meta,StoryObj} from '@storybook/react';
import {AppShareSheet,VideoResultInvite,type SharePlacement} from '../src/AppShareSheet';
import {trackedShareUrl} from '../src/shareReferral.mjs';
import {AppBrandIcon,IconButton,SettingsLink} from '../src/design-system';
import {Share2,UserRound} from 'lucide-react';
const meta={title:'Design System/Telegram sharing',component:AppShareSheet,argTypes:{trackId:{control:'text',type:{name:'string'}},navigation:{control:'text',description:'Public am1 artist, playlist or track-settings payload; use controls to exercise extended navigation without changing the existing default visual baseline.'}},decorators:[Story=><div className="app dark" style={{width:360,minHeight:520,padding:16}}><Story/></div>]} satisfies Meta<typeof AppShareSheet>;
export default meta;
const code='0123456789abcdef0123456789abcdef';
const prepare=async(input:{placement:SharePlacement;trackId:string|null;navigation?:string})=>({code,url:trackedShareUrl(code,input.trackId,input.navigation??null),messageId:null,expiresAt:null});
const report=async()=>({accepted:true});
export const ShareInviteTracked:StoryObj<typeof meta>={args:{placement:'home',locale:'ru',token:'storybook-only',mode:'mini',onClose:()=>{},notify:()=>{},prepare,report}};
export const ShareInviteGuest:StoryObj<typeof meta>={args:{...ShareInviteTracked.args,token:null}};
export const ShareInviteUnavailable:StoryObj<typeof meta>={args:{...ShareInviteTracked.args,prepare:async()=>{throw Error('fixture unavailable')}}};
export const ShareInviteLight:StoryObj<typeof meta>={...ShareInviteTracked,decorators:[Story=><div className="app light" style={{width:320,minHeight:520,padding:12}}><Story/></div>]};
function HomeExample(){const [open,setOpen]=useState(false);return <><header className="brand-header"><div className="logo"><AppBrandIcon size={28}/> ANYMINUS<span>.</span><small className="app-version">v0.8.8</small></div><div className="ds-profile-actions"><IconButton label="Поделиться приложением" onClick={()=>setOpen(true)}><Share2/></IconButton><IconButton label="Профиль"><UserRound/></IconButton></div></header><SettingsLink icon={<Share2/>} label="Поделиться приложением" onClick={()=>setOpen(true)}/>{open&&<AppShareSheet placement="home" locale="ru" token="storybook-only" mode="mini" onClose={()=>setOpen(false)} notify={()=>{}} prepare={prepare} report={report}/>}</>}
export const ShareInviteHomeEntry:StoryObj<typeof meta>={...ShareInviteTracked,render:()=><HomeExample/>};

function VideoResultInviteExample(){
 const [open,setOpen]=useState(false);
 const [file]=useState(()=>new File(['fixture-video'],'fixture.mp4',{type:'video/mp4'}));
 const prepareVideo=async()=>({code,url:'https://t.me/anyminusbot?startapp=sh1_'+code+'_t_520',messageId:null,expiresAt:null});
 return <><div className="video-karaoke-panel video-result-panel"><div className="video-karaoke-actions video-result-actions"><button type="button">Просмотреть</button><button type="button">Сохранить видео</button><button type="button">Поделиться</button><VideoResultInvite onShare={()=>setOpen(true)}/><button type="button">Закрыть</button><span>Видео и аудиодорожки не отправляются на сервер</span></div></div>{open&&<AppShareSheet placement="video_result" trackId="520" file={file} locale="ru" token="storybook-only" mode="mini" onClose={()=>setOpen(false)} notify={()=>{}} prepare={prepareVideo} report={report}/>}</>;
}
export const ShareInviteVideoEntry:StoryObj<typeof meta>={...ShareInviteTracked,render:()=><VideoResultInviteExample/>};
export const ShareInviteVideoEntryLight:StoryObj<typeof meta>={...ShareInviteVideoEntry,decorators:[Story=><div className="app light" style={{width:320,minHeight:520,padding:12}}><Story/></div>]};

import {RecordingResultScreen} from '../src/RecordingResultScreen';
function ResultScreenExample({admin=false}:{admin?:boolean}){return <div style={{position:'relative',height:760,width:'100%'}}><RecordingResultScreen url="" filename="fixture.mp4" mini admin={admin} busy={false} storyBusy={false} hint="" onClose={()=>{}} onAdmin={()=>{}} onSave={()=>{}} onShare={()=>{}} onStory={()=>{}}/></div>}
export const PersonalRecordingResult:StoryObj<typeof meta>={...ShareInviteTracked,render:()=><ResultScreenExample/>};
export const PersonalRecordingResultAdmin:StoryObj<typeof meta>={...ShareInviteTracked,render:()=><ResultScreenExample admin/>};

export const PersonalRecordingTransfer:StoryObj<typeof meta>={...ShareInviteTracked,render:()=><div style={{position:'relative',height:760}}><RecordingResultScreen url="" filename="fixture.mp4" mini admin={false} busy={false} storyBusy storyProgress={68} storyStage="Загружаем видео…" hint="" onClose={()=>{}} onAdmin={()=>{}} onSave={()=>{}} onShare={()=>{}} onStory={()=>{}} onCancelStory={()=>{}}/></div>};

export const PersonalRecordingWithoutPremium:StoryObj<typeof meta>={...ShareInviteTracked,render:()=><div style={{position:'relative',height:760}}><RecordingResultScreen url="" filename="fixture.mp4" mini admin={false} busy={false} storyBusy={false} storyPremiumBlocked storyHint="Функция доступна только с подпиской Telegram Premium." hint="" onClose={()=>{}} onAdmin={()=>{}} onSave={()=>{}} onShare={()=>{}} onStory={()=>{}} onDismissStoryHint={()=>{}}/></div>};

export const PersonalRecordingWaitingForTelegram:StoryObj<typeof meta>={...ShareInviteTracked,render:()=><div style={{position:'relative',height:760}}><RecordingResultScreen url="" filename="fixture.mp4" mini admin={false} busy={false} storyBusy={false} storyHint="Запрошено открытие редактора истории. Публикация не подтверждена." hint="" onClose={()=>{}} onAdmin={()=>{}} onSave={()=>{}} onShare={()=>{}} onStory={()=>{}}/></div>};
