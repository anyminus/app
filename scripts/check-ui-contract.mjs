import './check-interface-contract.mjs';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const source=read('src/interface-templates/default/components/design-system.tsx'),stories=read('stories/DesignSystem.stories.tsx'),{components}=JSON.parse(read('tests/visual/component-coverage.json'));
const exported=[...source.matchAll(/^export\s+(?:async\s+)?(?:function|const|class)\s+([A-Z]\w*)/gm)].map(m=>m[1]);
const storyNames=new Set([...stories.matchAll(/^export const (\w+)\s*:/gm)].map(m=>m[1]));
const errors=[];
for(const name of exported){const story=components[name];if(!story||!storyNames.has(story))errors.push(name+': missing registered Storybook/visual coverage');if(!new RegExp('<'+name+'(?:\\s|/|>)').test(stories))errors.push(name+': no rendered example in Storybook');}
for(const name of Object.keys(components))if(!exported.includes(name))errors.push(name+': obsolete component registration');
if(errors.length){console.error(errors.join('\n'));process.exitCode=1}else console.log('UI contract: '+exported.length+' shared components, '+storyNames.size+' stories; every exported component registered for visual tests.');
