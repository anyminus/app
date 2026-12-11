import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reviewIndex,reviewQueue,reviewDetail,reviewDecision} from '../src/lyrics-review.mjs';
import {parseRoute} from '../src/model.mjs';
const id='c62c26d6-8287-4a43-9954-92f42ac098c8';
const pilot='pilot-149116008';
const version=2;
const rows=[{startMs:150,text:'First'},{startMs:1380,text:'Second'}];
const example={id,draft:rows,existing:[],version,canPublish:true,canRework:true,durationMs:4000};
test('route opens a separate private screen',()=>assert.deepEqual(parseRoute('#/lyrics-review'), {page:'lyrics-review',id:''}));
test('lyrics highlight exact starts and never depends on ends',()=>{
 assert.deepEqual([0,149,150,1379,1380].map(ms=>reviewIndex(rows,ms)),[-1,-1,0,0,1]);
 assert.throws(()=>reviewDetail({...example,draft:[rows[0],rows[0]]},id));
 assert.throws(()=>reviewDetail({...example,draft:[{startMs:4000,text:'invalid'}]},id));
});
test('pilot clips are never publishable',()=>{
 const d=reviewDetail({...example,id:pilot,canRework:false,canPublish:false},pilot);
 assert.throws(()=>reviewDecision(d,'publish'));
 assert.throws(()=>reviewDetail({...example,id:pilot},pilot));
});
test('decision is tied to revision and exact version; rework has a reason',()=>{
 const d=reviewDetail(example,id);
 assert.deepEqual(reviewDecision(d,'publish'),{id,version,action:'publish'});
 assert.throws(()=>reviewDecision(d,'rework','  '));
 assert.deepEqual(reviewDecision(d,'rework',' bad first line '),{id,version,action:'rework',reason:'bad first line'});
 assert.throws(()=>reviewDecision({...d,canPublish:false},'publish'));
});
test('queue rejects invalid or duplicate rows',()=>{
 const draft={id,trackId:'1234',title:'Title',artist:'Singer',phase:'ready',favorite:true};
 assert.equal(reviewQueue({next:null,items:[draft]}).items[0].id,id);
 assert.throws(()=>reviewQueue({next:null,items:[draft,draft]}));
 assert.throws(()=>reviewQueue({next:null,items:[{...draft,phase:'pilot'}]}));
});
