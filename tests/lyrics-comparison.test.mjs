import {test} from 'node:test';
import assert from 'node:assert/strict';
import {comparisonEnabled,parseComparisonPackage,parseComparisonLrc} from '../src/lyrics-comparison.mjs';
import {miniAppStartPath} from '../src/miniAppLinks.mjs';
const pack={schemaVersion:1,trackId:'62663933',durationMs:333871,aligned:'[00:02.30]Sample A\n[00:05.001]Sample B\n',audioOnly:'[00:03.40]Sample C\n'};
test('explicit track-only preview and mini app route',()=>{assert.equal(miniAppStartPath('lyrics_ab_62663933'),'/track/62663933?lyrics_ab=1');assert.equal(comparisonEnabled('#/track/62663933?lyrics_ab=1','62663933'),true);assert.equal(comparisonEnabled('#/track/62663933','62663933'),false);assert.equal(comparisonEnabled('#/track/62663933?lyrics_ab=1','2'),false)});
test('two independent versions with bounded timing',()=>{const p=parseComparisonPackage(JSON.stringify(pack),'62663933',334000);assert.equal(p.aligned[1].startMs,5001);assert.equal(p.audioOnly[0].startMs,3400);assert.equal(p.aligned[0].endMs,null);assert.throws(()=>parseComparisonPackage(JSON.stringify(pack),'1',334000));assert.throws(()=>parseComparisonPackage(JSON.stringify(pack),'62663933',10000));assert.throws(()=>parseComparisonLrc('[00:05.00]A\n[00:02.00]B',334000));assert.throws(()=>parseComparisonLrc('[99:05.00]A',334000))});
