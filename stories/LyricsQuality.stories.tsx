import type {Meta,StoryObj} from '@storybook/react';
import {LyricsQualityAction} from '../src/LyricsQualityAction';
const meta={title:'Player/Lyrics quality feedback',component:LyricsQualityAction,decorators:[Story=><div className="app dark" style={{width:320,minHeight:0,padding:12}}><Story/></div>],args:{identity:{generatedResultId:'11111111-1111-4111-8111-111111111111',feedbackRequired:true},authorized:true,onLogin:()=>{},getPosition:()=>12345,onSubmit:async()=>({accepted:true})}} satisfies Meta<typeof LyricsQualityAction>;
export default meta;
export const Required:StoryObj<typeof meta>={};
export const Approved:StoryObj<typeof meta>={args:{identity:{generatedResultId:'11111111-1111-4111-8111-111111111111',feedbackRequired:false}}};
export const Guest:StoryObj<typeof meta>={args:{authorized:false}};
export const Error:StoryObj<typeof meta>={args:{onSubmit:async()=>{throw new globalThis.Error('fixture')}}};
export const Light:StoryObj<typeof meta>={decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};
