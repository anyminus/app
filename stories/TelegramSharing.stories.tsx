import {useState} from 'react';
import type {Meta,StoryObj} from '@storybook/react';
import {AppShareSheet} from '../src/AppShareSheet';
import {AppBrandIcon,IconButton,SettingsLink} from '../src/design-system';
import {Share2,UserRound} from 'lucide-react';
const meta={title:'Design System/Telegram sharing',component:AppShareSheet,decorators:[Story=><div className="app dark" style={{width:360,minHeight:520,padding:16}}><Story/></div>]} satisfies Meta<typeof AppShareSheet>;
export default meta;
const code='0123456789abcdef0123456789abcdef';
const prepare=async()=>({code,url:'https://t.me/anyminusbot?startapp=sh1_'+code+'&mode=fullscreen',messageId:null,expiresAt:null});
const report=async()=>({accepted:true});
export const ShareInviteTracked:StoryObj<typeof meta>={args:{placement:'home',locale:'ru',token:'storybook-only',mode:'mini',onClose:()=>{},notify:()=>{},prepare,report}};
export const ShareInviteGuest:StoryObj<typeof meta>={args:{...ShareInviteTracked.args,token:null}};
export const ShareInviteUnavailable:StoryObj<typeof meta>={args:{...ShareInviteTracked.args,prepare:async()=>{throw Error('fixture unavailable')}}};
export const ShareInviteLight:StoryObj<typeof meta>={...ShareInviteTracked,decorators:[Story=><div className="app light" style={{width:320,minHeight:520,padding:12}}><Story/></div>]};
function HomeExample(){const [open,setOpen]=useState(false);return <><header className="brand-header"><div className="logo"><AppBrandIcon size={28}/> ANYMINUS<span>.</span><small className="app-version">v0.8.8</small></div><div className="ds-profile-actions"><IconButton label="Поделиться приложением" onClick={()=>setOpen(true)}><Share2/></IconButton><IconButton label="Профиль"><UserRound/></IconButton></div></header><SettingsLink icon={<Share2/>} label="Поделиться приложением" onClick={()=>setOpen(true)}/>{open&&<AppShareSheet placement="home" locale="ru" token="storybook-only" mode="mini" onClose={()=>setOpen(false)} notify={()=>{}} prepare={prepare} report={report}/>}</>}
export const ShareInviteHomeEntry:StoryObj<typeof meta>={...ShareInviteTracked,render:()=><HomeExample/>};
