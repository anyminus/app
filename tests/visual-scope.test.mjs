import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseVisualScope} from '../scripts/visual-scope.mjs';
const consumers=()=>['src/App.tsx','src/AvatarCropEditor.tsx','src/ProfileIdentityEditor.tsx','stories/DesignSystem.stories.tsx'];
const read=(rev,path)=>'import React from "react";\nexport function '+(path.includes('AvatarCrop')?'AvatarCropEditor':'ProfileIdentityEditor')+'(){\n return '+(rev==='base'?'1':'2')+'\n}\n';
const profile={paths:['src/AvatarCropEditor.tsx'],read,consumers};
test('only proven editor changes select profile and exact approved stories',()=>{
 assert.equal(chooseVisualScope(profile),'profile');
 assert.equal(chooseVisualScope({...profile,requested:'ProfileAvatarCrop ProfileAvatarCropLight'}),'profile');
 assert.equal(chooseVisualScope({...profile,requested:'PlayerTransport'}),'full');
 assert.equal(chooseVisualScope({...profile,paths:[...profile.paths,'src/styles.css']}),'full');
 assert.equal(chooseVisualScope({...profile,paths:[...profile.paths,'src/App.tsx']}),'full');
 assert.equal(chooseVisualScope({...profile,consumers:()=>[...consumers(),'src/Other.tsx']}),'full');
 assert.equal(chooseVisualScope({...profile,read:(rev,path)=>rev==='head'?'const changed=true;\n'+read(rev,path):read(rev,path)}),'full');
 assert.equal(chooseVisualScope({...profile,read:()=>{throw Error('missing')}}),'full');
});
test('unit-only changes omit visual suite; mixed or unknown inputs fail closed',()=>{
 assert.equal(chooseVisualScope({paths:['tests/model.test.mjs','docs/ci-policy.md']}),'none');
 assert.equal(chooseVisualScope({paths:['tests/model.test.mjs','src/nativeMixModel.mjs']}),'full');
 assert.equal(chooseVisualScope({paths:['tests/model.test.mjs'],requested:'ProfileScreen'}),'full');
 assert.equal(chooseVisualScope({paths:['docs/ci-policy.md']}),'full');
});
