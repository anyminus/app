import type {Meta,StoryObj} from '@storybook/react';
import {ContinuousKaraokeActions} from '../src/interface-templates/default/components/ContinuousKaraokeActions';

const meta={title:'Player/Continuous Karaoke',component:ContinuousKaraokeActions,args:{enabled:false,state:{phase:'idle'},onChange:()=>{},onNext:()=>{},onCancel:()=>{}}} satisfies Meta<typeof ContinuousKaraokeActions>;
export default meta;
type Story=StoryObj<typeof meta>;
export const Manual:Story={};
export const Queued:Story={args:{enabled:true,state:{phase:'next',track:{title:'Тестовая песня'}}}};
export const Loading:Story={args:{enabled:true,state:{phase:'loading'},message:'Ищем следующее караоке…'}};
export const Empty:Story={args:{state:{phase:'empty'},message:'Больше готовых рекомендаций нет'}};
export const Offline:Story={args:{enabled:true,state:{phase:'offline'},message:'Нет соединения. Нажмите «Далее», когда сеть вернётся.'}};
