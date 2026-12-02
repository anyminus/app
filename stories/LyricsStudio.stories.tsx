import {useState,useRef,useEffect} from 'react';
import type {Meta,StoryObj} from '@storybook/react';
import {LyricsStudio} from '../src/LyricsStudio';
const lines=[{id:'a',text:'Первая строка',startMs:1500},{id:'b',text:'Повтор припева',startMs:5000},{id:'c',text:'Повтор припева',startMs:8500},{id:'d',text:'Последняя строка',startMs:12000}];
function Example({failure=false}:{failure?:boolean}){const [position,setPosition]=useState(0),[playing,setPlaying]=useState(false);const current=useRef(0);useEffect(()=>{if(!playing)return;const timer=window.setInterval(()=>{current.current=Math.min(19990,current.current+50);setPosition(current.current);if(current.current>=19990)setPlaying(false)},50);return()=>clearInterval(timer)},[playing]);return <LyricsStudio title="Демонстрационный трек (без аудио)" durationMs={20000} source={lines} audioReady positionMs={position} playing={playing} readPositionMs={()=>current.current} onSeek={ms=>{current.current=ms;setPosition(ms)}} onToggle={()=>setPlaying(v=>!v)} onPause={()=>setPlaying(false)} onPropose={async()=>{if(failure)throw new globalThis.Error('fixture')}} onClose={()=>{}}/>}
const meta={title:'Player/Lyrics Studio',component:Example,decorators:[Story=><div className="app dark" style={{width:340,minHeight:0}}><Story/></div>]} satisfies Meta<typeof Example>;
export default meta;
export const Timed:StoryObj<typeof meta>={};
export const SubmissionError:StoryObj<typeof meta>={args:{failure:true}};
export const Light:StoryObj<typeof meta>={decorators:[Story=><div className="app light" style={{width:340,minHeight:0}}><Story/></div>]};
