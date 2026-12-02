import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeStoredLyrics,normalizeLyricsQuality} from '../src/lyrics.mjs';
const revision={state:'available',format:'LRC',source:'external',timing:'line',timingOrigin:'aligned',text:'Example',reviewRequired:true,modelRevision:'a'.repeat(40),sourceBaseHash:'b'.repeat(64),generatedResultId:'11111111-1111-4111-8111-111111111111',sdkLyricsFormatAtGeneration:'NONE',generatedWithoutSdkText:true,feedbackRequired:true,lines:[{text:'Example',startMs:100,endMs:null,startOrigin:'aligned'}]};
test('accepts explicit external revision, rejects missing provenance',()=>{assert.equal(normalizeStoredLyrics(revision,1000).lines.length,1);assert.equal(normalizeLyricsQuality(revision).feedbackRequired,true);assert.equal(normalizeStoredLyrics({...revision,generatedResultId:null},1000).lines.length,0);assert.equal(normalizeLyricsQuality({...revision,generatedWithoutSdkText:false}),null)});
test('community timing requires revision and keeps strict bounds',()=>{const r={...revision,timingOrigin:'community',lines:[{...revision.lines[0],startOrigin:'community'}]};assert.equal(normalizeStoredLyrics(r,1000).lines.length,1);assert.equal(normalizeStoredLyrics({...r,lines:[{...r.lines[0],startMs:1000}]},1000).lines.length,0)});

import {validProposalLines,shiftProposalLines,insertProposalLine} from '../src/lyrics-revisions.mjs';
import {normalizeJob,normalizeTracks,normalizeQualityGate} from '../src/api.mjs';
test('quality gate survives public normalization, legacy defaults remain unchanged',()=>{
 const status={state:'ready',pairOperationId:revision.generatedResultId,karaokeAvailable:false,karaokeUnavailableReason:'lyrics_quality_blocked',qualityEditorRevisionId:revision.generatedResultId};
 assert.equal(normalizeJob(status).karaokeAvailable,false);
 assert.equal(normalizeTracks({items:[{providerTrackId:'1',title:'A',artist:'B',durationMs:1000,karaokeStatus:status}]} )[0].qualityEditorRevisionId,revision.generatedResultId);
 assert.deepEqual(normalizeQualityGate({}),{});
});
test('editor preserves repeat lines and does not sort invalid edits',()=>{
 const a=[{id:'a',text:'Repeat',startMs:100},{id:'b',text:'Repeat',startMs:300}];
 assert.equal(validProposalLines(a,1000),true);
 assert.equal(validProposalLines([{...a[0],startMs:300},a[1]],1000),false);
 assert.equal(validProposalLines(insertProposalLine(a,0,1000,'New'),1000),true);
 assert.throws(()=>shiftProposalLines(a,-200,1000));assert.equal(shiftProposalLines(a,50,1000)[1].startMs,350);
});
