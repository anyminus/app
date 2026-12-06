import type {Meta,StoryObj} from '@storybook/react';
import {PracticeCard} from '../src/PracticeDashboard';
const empty={enabled:false,goal:4,activeDays:0,songs:0,earned:[]};
const meta={title:'Profile/Local practice',component:PracticeCard,args:{view:empty,onEnable:()=>{},onReset:()=>{},onGoal:()=>{}}} satisfies Meta<typeof PracticeCard>;
export default meta;
type Story=StoryObj<typeof meta>;
export const OptIn:Story={};
export const WeeklyProgress:Story={args:{view:{enabled:true,goal:4,activeDays:3,songs:10,earned:['first-song','ten-songs']}}};
export const StorageUnavailable:Story={args:{blocked:true}};
