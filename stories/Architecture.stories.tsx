import type {Meta,StoryObj} from '@storybook/react';
const meta:Meta={title:'Documentation/Architecture',parameters:{layout:'fullscreen'}};
export default meta;
export const PublicArchitecture:StoryObj={render:()=> <iframe title="AnyMinus architecture documentation" src="./architecture/index.html#stack" style={{width:'100%',height:'100dvh',border:0,display:'block'}}/>};
