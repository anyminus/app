import {useRef,useState} from 'react';
import type {Meta,StoryObj} from '@storybook/react';
import {PlainLyrics,usePlainLyricScroll} from '../src/PlainLyrics';
import {Slider,Switch} from '../src/design-system';
const meta={title:'Player/Untimed lyrics',component:PlainLyrics,decorators:[Story=><div className="app dark" style={{width:320,minHeight:0,padding:12}}><Story/></div>]} satisfies Meta<typeof PlainLyrics>;
export default meta;
const text=Array.from({length:30},(_,i)=>i%5===4?'A longer sample lyric that wraps on a small screen':'Sample lyric line '+(i+1)).join('\n');
function Example(){const viewport=useRef<HTMLDivElement>(null),[position,setPosition]=useState(0),[enabled,setEnabled]=useState(true);usePlainLyricScroll({viewport,text,enabled:true,autoScroll:enabled,duration:120,position,playing:false,seekRevision:position});return <><label>Approximate auto-scroll <Switch checked={enabled} onChange={e=>setEnabled(e.target.checked)}/></label><div className="karaoke-lyrics plain" ref={viewport} style={{height:360}} tabIndex={0} aria-label="Lyrics"><p className="metadata">Unsynced lyrics</p><PlainLyrics text={text}/></div><Slider aria-label="Song position" min="0" max="120" step="1" value={position} onChange={e=>setPosition(+e.target.value)}/></>}
export const Interactive:StoryObj<typeof meta>={args:{text},render:()=> <Example/>};
export const InteractiveLight:StoryObj<typeof meta>={...Interactive,decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};
