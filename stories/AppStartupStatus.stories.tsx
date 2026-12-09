import React from 'react';
import {startupStatusCopy,startupStatusMarkup} from '../src/appStartup.mjs';
export default {title:'Startup/Connection status',parameters:{layout:'fullscreen'}};
export const SlowConnection={render:()=> <div dangerouslySetInnerHTML={{__html:startupStatusMarkup(startupStatusCopy()[0])}}/>};
export const Reconnecting={render:()=> <div dangerouslySetInnerHTML={{__html:startupStatusMarkup(startupStatusCopy()[1])}}/>};
export const ReopenRequired={render:()=> <div dangerouslySetInnerHTML={{__html:startupStatusMarkup(startupStatusCopy()[2])}}/>};
