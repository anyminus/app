import {useEffect,useState} from 'react';
import {origin} from './catalog';
import type {Playlist} from './PlaylistManager';
import {readPublicPlaylists,playlistSearchKey} from './playlistSearch.mjs';

export function usePublicPlaylistSearch(query:string|null):Playlist[]{
 const [result,setResult]=useState<{query:string;items:Playlist[]}|null>(null);
 useEffect(()=>{
  setResult(null);
  if(!query||query.length>200||playlistSearchKey(query).length<2)return;
  const controller=new AbortController();
  let deadline:number|undefined;
  const debounce=window.setTimeout(async()=>{
   deadline=window.setTimeout(()=>controller.abort(),6000);
   try{
    const url=new URL('/demo/playlists/search',origin);
    url.searchParams.set('q',query);
    // This optional read must never send a Telegram token or profile data.
    const response=await fetch(url,{signal:controller.signal,credentials:'omit',redirect:'error'});
    if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))return;
    const items=readPublicPlaylists(await response.json()) as Playlist[];
    if(!controller.signal.aborted)setResult({query,items});
   }catch{/* Playlist discovery never changes song search state. */}
   finally{window.clearTimeout(deadline)}
  },420);
  return()=>{window.clearTimeout(debounce);window.clearTimeout(deadline);controller.abort()};
 },[query]);
 return result&&result.query===query?result.items:[];
}
