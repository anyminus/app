import type {Meta,StoryObj} from '@storybook/react';
import {KaraokeReadyStatus,ProviderLyricsStatus} from '../src/components';
const meta={title:'Player/Lyrics preparation',component:KaraokeReadyStatus,decorators:[Story=><div className="app dark" style={{width:320,minHeight:0,padding:12}}><Story/></div>]} satisfies Meta<typeof KaraokeReadyStatus>;
export default meta;
export const States:StoryObj<typeof meta>={args:{format:'TEXT'},render:()=> <div style={{display:'grid',gap:12}}><KaraokeReadyStatus format="TEXT" announce/><KaraokeReadyStatus format="LRC"/><KaraokeReadyStatus format="NONE"/><div><ProviderLyricsStatus format="TEXT" createLabel/><ProviderLyricsStatus format="LRC" createLabel/></div></div>};
export const StatesLight:StoryObj<typeof meta>={...States,decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};
