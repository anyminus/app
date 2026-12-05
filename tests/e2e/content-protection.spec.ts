import {test,expect} from '@playwright/test';
import {createHash} from 'node:crypto';
import {mockApi} from './fixture';

function wav(fill:number){
 const payload=384000,bytes=Buffer.alloc(44+payload,fill);
 bytes.write('RIFF',0);bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);
 bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);
 bytes.writeUInt32LE(24000,24);bytes.writeUInt32LE(48000,28);bytes.writeUInt16LE(2,32);
 bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(payload,40);
 return bytes;
}

test('bounded byte ranges preserve both complete compressed inputs to the existing decoder',async({page})=>{
 const tracks={instrumental:wav(0x11),vocals:wav(0x22)};
 const expected=Object.values(tracks).map(b=>createHash('sha256').update(b).digest('hex')).sort();
 const ranges:{instrumental:number[];vocals:number[]}={instrumental:[],vocals:[]};
 await page.addInitScript(()=>{
  const original=BaseAudioContext.prototype.decodeAudioData;
  const digests:Promise<string>[]=[];
  Reflect.set(window,'__transportDigests',digests);
  BaseAudioContext.prototype.decodeAudioData=function(bytes,success?,failure?){
   digests.push(crypto.subtle.digest('SHA-256',bytes.slice(0)).then(hash=>Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')));
   return original.call(this,bytes,success,failure);
  };
  const fetchOriginal=window.fetch.bind(window);
  const started=new Set<string>();
  window.fetch=async(input,init)=>{
   const url=typeof input==='string'?input:input instanceof URL?input.href:input.url;
   if(!/\/demo\/catalog\/media\/[^/]+\/(instrumental|vocals)$/.test(url)||started.has(url))return fetchOriginal(input,init);
   started.add(url);
   const response=await fetchOriginal(input,init);
   const bytes=new Uint8Array(await response.arrayBuffer());
   return new Response(bytes.slice(0,100000),{status:200,headers:{'Content-Length':String(bytes.length),'Content-Type':'audio/wav'}});
  };
 });
 await mockApi(page);
 await page.route(/^https:\/\/[^/]+\/demo\/catalog\/media\/[^/]+\/(instrumental|vocals)$/,async route=>{
  const request=route.request(),role=new URL(request.url()).pathname.split('/').at(-1) as keyof typeof tracks;
  const body=tracks[role];
  const headers={'Access-Control-Allow-Origin':request.headers().origin||'http://127.0.0.1:4173','Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'range,x-anyminus-media-ticket,x-anyminus-media-protocol','Access-Control-Expose-Headers':'Content-Range,Accept-Ranges','Accept-Ranges':'bytes','Cache-Control':'private, no-store'};
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  expect(request.headers()['x-anyminus-media-protocol']).toBe('2');
  const range=request.headers().range;
  if(!range)return route.fulfill({status:200,body,contentType:'audio/wav',headers:{...headers,'Content-Length':String(body.length)}});
  const start=Number(range.match(/^bytes=(\d+)-$/)?.[1]);
  expect(Number.isInteger(start)&&start>=100000&&start<body.length).toBe(true);
  ranges[role].push(start);
  const end=Math.min(start+100000,body.length);
  return route.fulfill({status:206,body:body.subarray(start,end),contentType:'audio/wav',headers:{...headers,'Content-Range':`bytes ${start}-${end-1}/${body.length}`,'Content-Length':String(end-start)}});
 });
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled({timeout:20000});
 expect(ranges).toEqual({instrumental:[100000,200000,300000],vocals:[100000,200000,300000]});
 const hashes=await page.evaluate(async()=>{const values=await Promise.all(Reflect.get(window,'__transportDigests') as Promise<string>[]);return values.sort()});
 expect(hashes).toEqual(expected);
});
