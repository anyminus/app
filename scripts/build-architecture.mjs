import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { localizeArchitecture } from '../public/architecture/locales/build-locales.mjs';
const require = createRequire(import.meta.url);
const target = resolve('public/architecture');
const pin = '3dccf81688933b5a019b2487c806ccf2c54e840b';
const temp = mkdtempSync(join(tmpdir(), 'anyminus-archify-'));
const run = (cmd, args, cwd = temp) => execFileSync(cmd, args, {cwd, stdio: 'inherit', timeout: 180000});
try {
  run('git', ['init','--quiet']);
  run('git', ['remote','add','origin','https://github.com/tt-a1i/archify.git']);
  run('git', ['config','remote.origin.promisor','true']);
  run('git', ['config','remote.origin.partialclonefilter','blob:none']);
  run('git', ['sparse-checkout','init','--no-cone']);
  run('git', ['sparse-checkout','set','--no-cone','/archify/','/LICENSE','/NOTICE','/LICENSE-MIT','/THIRD_PARTY_NOTICES.md']);
  run('git', ['fetch','--quiet','--depth=1','--filter=blob:none','origin',pin]);
  run('git', ['checkout','--quiet','--detach','FETCH_HEAD']);
  const actual = execFileSync('git',['rev-parse','HEAD'],{cwd:temp,encoding:'utf8'}).trim();
  if(actual!==pin) throw Error('Unexpected Archify revision');
  for(const {lang,output,candidate} of localizeArchitecture(target,temp)){
    const input='candidate-'+lang+'.json';
    writeFileSync(join(temp,input),JSON.stringify(candidate,null,2));
    run(process.execPath,[join(temp,'archify/bin/archify.mjs'),'deliver','architecture',input,output,'--quality','standard','--no-update-notice','--json']);
    copyFileSync(join(temp,output),join(target,output));
  }
  copyFileSync(join(temp,'LICENSE'),join(target,'archify-license.txt'));
  writeFileSync(join(target,'archify-notice.txt'),['NOTICE','LICENSE-MIT','THIRD_PARTY_NOTICES.md'].map(name=>readFileSync(join(temp,name),'utf8')).join('\n\n'));
  const vendor=join(target,'vendor');
  mkdirSync(vendor,{recursive:true});
  const threeRoot=resolve(require.resolve('three'),'../..');
  for(const name of ['three.module.js','three.core.js'])copyFileSync(join(threeRoot,'build',name),join(vendor,name));
  copyFileSync(join(threeRoot,'LICENSE'),join(vendor,'THREE-LICENSE.txt'));
} finally {
  rmSync(temp,{recursive:true,force:true});
}
