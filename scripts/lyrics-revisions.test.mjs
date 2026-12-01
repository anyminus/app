import test from 'node:test';
import assert from 'node:assert/strict';
import {editLine,makeSeed,applySeed,exportLrc} from '../src/lyrics-revisions.mjs';
const base = [{id:'a',text:'Припев',startMs:1000},{id:'b',text:'Припев',startMs:2000}];
test('immutable repeat occurrences and chained seeds', () => {
 const v1=editLine(base,'b',2120,5000), s1=makeSeed(base,v1,5000);
 const v2=editLine(v1,'b',2070,5000), s2=makeSeed(v1,v2,5000);
 assert.equal(base[1].startMs,2000);
 assert.deepEqual(applySeed(applySeed(base,s1,5000),s2,5000),v2);
 assert.throws(()=>applySeed(v2,s2,5000));
 assert.equal(s2[0].deltaMs,-50);
 assert.equal(exportLrc(v2,5000),'[00:01.00]Припев\n[00:02.07]Припев\n');
});
test('bounds, ordering, source and incomplete draft',()=>{
 assert.throws(()=>editLine(base,'b',900,5000));
 assert.throws(()=>editLine(base,'b',5000,5000));
 assert.throws(()=>makeSeed(base,[base[0],{...base[1],text:'changed'}],5000));
 const draft=editLine(base,'a',null,5000);
 assert.throws(()=>exportLrc(draft,5000));
 assert.deepEqual(applySeed(draft,makeSeed(draft,base,5000),5000),base);
});
