import {useState} from 'react';
import type {Meta,StoryObj} from '@storybook/react';
import {LyricsComparison,type Comparison,type ComparisonMode} from '../src/LyricsComparison';
const fixture:Comparison={aligned:[{text:'Sample A',startMs:1000,endMs:null}],audioOnly:[{text:'Sample B',startMs:1100,endMs:null},{text:'Sample C',startMs:2200,endMs:null}]};
function Example({loaded=true}:{loaded?:boolean}){const [comparison,setComparison]=useState<Comparison|null>(loaded?fixture:null),[mode,setMode]=useState<ComparisonMode>('aligned');return <LyricsComparison trackId="62663933" durationMs={334000} comparison={comparison} mode={mode} onLoad={setComparison} onMode={setMode}/>}
const meta={title:'Player/LRC comparison',component:Example,decorators:[Story=><div className="app dark" style={{width:320,minHeight:0,padding:12}}><Story/></div>]} satisfies Meta<typeof Example>;
export default meta;
export const Loaded:StoryObj<typeof meta>={args:{loaded:true}};
export const Empty:StoryObj<typeof meta>={args:{loaded:false}};
export const Light:StoryObj<typeof meta>={...Loaded,decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};
