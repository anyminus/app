import type {Meta,StoryObj} from '@storybook/react';
import {KaraokeReadyStatus,ProviderLyricsStatus} from '../src/components';
import {LyricsQualityFeedback} from '../src/LyricsQualityFeedback';
import {LyricsPreparationStatus} from '../src/LyricsPreparationStatus';
const meta={title:'Player/Lyrics preparation',component:KaraokeReadyStatus,decorators:[Story=><div className="app dark" style={{width:320,minHeight:0,padding:12}}><Story/></div>]} satisfies Meta<typeof KaraokeReadyStatus>;
export default meta;
export const States:StoryObj<typeof meta>={args:{format:'TEXT'},render:()=> <div style={{display:'grid',gap:12}}><KaraokeReadyStatus format="TEXT" announce/><KaraokeReadyStatus format="LRC"/><KaraokeReadyStatus format="NONE"/><div><ProviderLyricsStatus format="TEXT" createLabel/><ProviderLyricsStatus format="LRC" createLabel/></div></div>};
export const StatesLight:StoryObj<typeof meta>={...States,decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};

export const BoundedChecks:StoryObj<typeof meta>={args:{format:'TEXT'},render:()=> <div style={{display:'grid',gap:12}}><LyricsPreparationStatus phase="checking" onCheck={()=>{}}/><LyricsPreparationStatus phase="paused" onCheck={()=>{}}/><LyricsPreparationStatus phase="failed" onCheck={()=>{}}/><LyricsPreparationStatus phase="review" onCheck={()=>{}}/></div>};
export const BoundedChecksLight:StoryObj<typeof meta>={...BoundedChecks,decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};

export const QualityFeedback:StoryObj<typeof meta>={args:{format:'LRC'},render:()=> <LyricsQualityFeedback quality={{generatedResultId:'00000000-0000-4000-8000-000000000001',feedbackRequired:true}} pairId="00000000-0000-4000-8000-000000000002" title="AnyMinus" artist="Demo" getPosition={()=>12300} getToken={()=>'storybook'} onLogin={()=>{}} send={async()=>({accepted:true})}/>};
export const QualityFeedbackLight:StoryObj<typeof meta>={...QualityFeedback,decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};
