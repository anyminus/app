// Second, AST-level proof after the project's normal npm installation.
// Only edits inside the existing component body are eligible for scoped visual tests.
import ts from 'typescript';
import {execFileSync} from 'node:child_process';
const names=new Map([['src/AvatarCropEditor.tsx','AvatarCropEditor'],['src/ProfileIdentityEditor.tsx','ProfileIdentityEditor']]);
export function withoutBody(source,path){
 const name=names.get(path);
 if(!name)throw Error('Unknown profile source');
 const sf=ts.createSourceFile(path,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 if(sf.parseDiagnostics.length)throw Error('Cannot parse '+path);
 const matches=sf.statements.filter(s=>ts.isFunctionDeclaration(s)&&s.name?.text===name&&s.body);
 if(matches.length!==1)throw Error('Expected exactly one top-level component');
 const body=matches[0].body;
 return source.slice(0,body.getStart(sf))+'{/* component body */}'+source.slice(body.end);
}
const base=process.argv[2];
if(!/^[a-f0-9]{40}$/.test(base||''))throw Error('Missing base SHA');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024});
const changed=git('diff','--no-renames','--name-only','-z',base,'HEAD').split('\0').filter(p=>names.has(p));
if(!changed.length)throw Error('No changed profile source');
for(const path of changed){
 const before=git('show',base+':'+path),after=git('show','HEAD:'+path);
 if(withoutBody(before,path)!==withoutBody(after,path))throw Error('Change outside component body: '+path);
}
console.log('AST-confirmed profile-only component bodies:',changed.join(', '));
