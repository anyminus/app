import type {Meta,StoryObj} from '@storybook/react';
import {KaraokeReadyStatus,ProviderLyricsStatus} from '../src/components';
import {LyricsProposalHistory} from '../src/LyricsProposalHistory';
import {LyricsStudio} from '../src/LyricsStudio';
import {LyricsQualityFeedback} from '../src/LyricsQualityFeedback';
import {ExternalLyricsBetaNotice,LyricsPreparationStatus,type ExternalLyricsBetaState} from '../src/LyricsPreparationStatus';
const meta={title:'Player/Lyrics preparation',component:KaraokeReadyStatus,decorators:[Story=><div className="app dark" style={{width:320,minHeight:0,padding:12}}><Story/></div>]} satisfies Meta<typeof KaraokeReadyStatus>;
export default meta;
export const States:StoryObj<typeof meta>={args:{format:'TEXT'},render:()=> <div style={{display:'grid',gap:12}}><KaraokeReadyStatus format="TEXT" announce/><KaraokeReadyStatus format="LRC"/><KaraokeReadyStatus format="NONE"/><div><ProviderLyricsStatus format="TEXT" createLabel/><ProviderLyricsStatus format="LRC" createLabel/></div></div>};
export const StatesLight:StoryObj<typeof meta>={...States,decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};

export const BoundedChecks:StoryObj<typeof meta>={args:{format:'TEXT'},render:()=> <div style={{display:'grid',gap:12}}><LyricsPreparationStatus phase="checking" onCheck={()=>{}}/><LyricsPreparationStatus phase="paused" onCheck={()=>{}}/><LyricsPreparationStatus phase="failed" onCheck={()=>{}}/><LyricsPreparationStatus phase="review" onCheck={()=>{}}/></div>};
export const BoundedChecksLight:StoryObj<typeof meta>={...BoundedChecks,decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};

export const QualityFeedback:StoryObj<typeof meta>={args:{format:'LRC'},render:()=> <LyricsQualityFeedback quality={{generatedResultId:'00000000-0000-4000-8000-000000000001',feedbackRequired:true}} pairId="00000000-0000-4000-8000-000000000002" title="AnyMinus" artist="Demo" getPosition={()=>12300} getToken={()=>'storybook'} onLogin={()=>{}} send={async()=>({accepted:true})}/>};
export const QualityFeedbackLight:StoryObj<typeof meta>={...QualityFeedback,decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};

export const Studio:StoryObj<typeof meta>={args:{format:'LRC'},render:()=> <LyricsStudio revisionId="00000000-0000-4000-8000-000000000001" pairId="00000000-0000-4000-8000-000000000002" trackId="123" accountId="storybook" title="AnyMinus" artist="Demo" getToken={()=>'storybook'} onClose={()=>{}} load={async()=>({revision:{id:'00000000-0000-4000-8000-000000000001',pairId:'00000000-0000-4000-8000-000000000002',trackId:'123',active:true,publishedBefore:true,sdkFormat:'NONE',durationMs:10000},lyrics:{state:'available',format:'LRC',timing:'line',timingOrigin:'aligned',text:'Synthetic line one\nSynthetic line two',lines:[{text:'Synthetic line one',startMs:500,startOrigin:'aligned',endMs:null},{text:'Synthetic line two',startMs:3000,startOrigin:'aligned',endMs:null}]}})} loadMedia={async()=>{throw Error('fixture')}} send={async()=>({accepted:true,proposalId:'storybook'})}/>};
export const StudioLight:StoryObj<typeof meta>={...Studio,decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};

export const ProposalHistory:StoryObj<typeof meta>={args:{format:'LRC'},render:()=> <LyricsProposalHistory getToken={()=>'storybook'} load={async()=>({items:[{id:'00000000-0000-4000-8000-000000000001',parentRevision:'00000000-0000-4000-8000-000000000002',trackId:'123',proposalState:'accepted',active:true,createdAt:'2026-01-01T10:00:00Z'},{id:'00000000-0000-4000-8000-000000000003',parentRevision:'00000000-0000-4000-8000-000000000002',trackId:'124',proposalState:'pending',active:false,createdAt:'2026-01-02T10:00:00Z'}]})} onClose={()=>{}} onTrack={()=>{}} trackTitle={id=>'Demo '+id}/>};
export const ProposalHistoryLight:StoryObj<typeof meta>={...ProposalHistory,decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};

export const ExternalTextBeta:StoryObj<typeof meta>={args:{format:'TEXT'},render:()=> <div style={{display:'grid',gap:12}}>{(['checking','found','not_found','unavailable','disabled'] as ExternalLyricsBetaState[]).map(state=><section key={state} data-beta-state={state}><ExternalLyricsBetaNotice state={state} onRetry={()=>{}}/></section>)}</div>};
export const ExternalTextBetaLight:StoryObj<typeof meta>={...ExternalTextBeta,decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};
