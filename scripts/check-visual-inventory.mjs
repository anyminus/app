import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const [reference='',requested='']=process.argv.slice(2);
const env=process.env;
const version=JSON.parse(readFileSync('package.json','utf8')).version;
const sources=['stories/DesignSystem.stories.tsx','stories/TelegramSharing.stories.tsx'];
const names=sources.flatMap(file=>[...readFileSync(file,'utf8').matchAll(/^export const (\w+)\s*:/gm)].map(m=>m[1]));
if(new Set(names).size!==names.length)throw Error('Duplicate visual story export');
const slug=name=>name.replace(/([a-z0-9])([A-Z])/g,'$1-$2').toLowerCase();
const allowed=new Set();
const explicit=env.VISUAL_APPROVED==='true'||(!reference&&env.VISUAL_BOOTSTRAP==='true');
if(!reference&&!explicit)throw Error('No trusted visual reference');
if(requested&&env.GITHUB_EVENT_NAME==='push'&&env.GITHUB_REF==='refs/heads/main'&&/^0\.\d+\.\d+([+-][0-9A-Za-z.+-]+)?$/.test(version)){
 for(const name of requested.trim().split(/\s+/)){
  if(name==='RecordingHeadphoneSurveyOpen'){if(env.VISUAL_SCOPE==='profile')throw Error('Interaction update requires full verification');allowed.add('headphone-survey-open.png');continue}
  if(!/^[A-Z][A-Za-z0-9]*$/.test(name)||!names.includes(name))throw Error('Unknown Visual-Update story: '+name);allowed.add(slug(name)+'.png');
 }
}
const spec=readFileSync('tests/visual/storybook.spec.ts','utf8');
const extra=[...spec.matchAll(/\.toHaveScreenshot\(['"]([^'"]+\.png)['"]/g)].map(m=>m[1]);
const missing=[...names.map(n=>slug(n)+'.png'),...extra].filter(n=>!existsSync(join('visual-baselines','storybook.spec.ts',n))&&!allowed.has(n));
if(missing.length&&!explicit)throw Error('Missing visual references without an authorized capture route: '+missing.join(', '));
console.log('Visual reference inventory: '+names.length+' stories; '+extra.length+' interaction snapshots; '+allowed.size+' explicitly named updates');
