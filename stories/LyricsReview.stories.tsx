import {useState} from 'react';
import type {Meta,StoryObj} from '@storybook/react';
import {LyricsReviewView} from '../src/interface-templates/default/LyricsReviewView';

function Example({status='ready',empty=false}:{status?:'loading'|'ready'|'error'|'slow'|'offline'|'unreachable'|'denied'|'session';empty?:boolean}){
 const [filter,setFilter]=useState<'all'|'favorites'>('all');
 const [selected,select]=useState<string|null>(null);
 const items=[
  {id:'pilot-149116008',trackId:'149116008',title:'Трамвай',artist:'',phase:'pilot' as const,favorite:true},
  {id:'pilot-154905023',trackId:'154905023',title:'Фрагмент с длинным названием',artist:'Исполнитель',phase:'pilot' as const,favorite:false},
 ];
 return <LyricsReviewView list={{items:empty?[]:filter==='favorites'?items.filter(x=>x.favorite):items,next:null}} selected={selected} select={select} detail={null} audio="" status={status} error={false} busy={false} filter={filter} setFilter={setFilter} reload={()=>{}} next={()=>{}} decide={()=>{}} notice={null}/>;
}
const meta={title:'Profile/Closed karaoke review',component:Example,decorators:[Story=><div className="app dark" style={{width:320,minHeight:0,padding:12}}><Story/></div>]} satisfies Meta<typeof Example>;
export default meta;
export const Compact:StoryObj<typeof meta>={};
export const Light:StoryObj<typeof meta>={decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};
export const Empty:StoryObj<typeof meta>={args:{empty:true}};
export const Error:StoryObj<typeof meta>={args:{status:'error'}};
export const Loading:StoryObj<typeof meta>={args:{status:'loading'}};

export const Slow:StoryObj<typeof meta>={args:{status:'slow'}};
export const Reconnecting:StoryObj<typeof meta>={args:{status:'offline'}};
export const SessionExpired:StoryObj<typeof meta>={args:{status:'session'}};
