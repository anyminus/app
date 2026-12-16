import {trustedCover} from './externalPlaylistDiscovery.mjs';
const playlistId=/^(?:ym-\d{1,20}-\d{1,20}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/;
const trackId=/^\d{1,20}$/;
export function playlistSearchKey(value){
 return typeof value==='string'?value.normalize('NFKC').toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,' ').trim():'';
}
export function findProfilePlaylists(playlists,query){
 const key=playlistSearchKey(query);
 if(key.length<2)return [];
 const words=key.split(' ');
 return playlists.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&Array.isArray(p.trackIds)&&words.every(word=>playlistSearchKey(p.name).includes(word))).slice(0,8);
}
// Public and profile IDs occupy separate view/storage namespaces.
export function readPublicPlaylists(payload){
 if(!payload||!Array.isArray(payload.playlists)||payload.playlists.length>20)return [];
 const seen=new Set(),out=[];
 for(const item of payload.playlists){
  if(!item||typeof item.id!=='string'||!playlistId.test(item.id)||seen.has(item.id)||typeof item.title!=='string'||item.title.length>120||/[\p{Cc}\p{Cf}]/u.test(item.title)||!item.title.trim()||!Array.isArray(item.trackIds)||!item.trackIds.length||item.trackIds.length>100||!item.trackIds.every(id=>typeof id==='string'&&trackId.test(id)))continue;
  const coverUrl=trustedCover(item.coverUrl);
  seen.add(item.id);out.push({id:'public-'+item.id,name:item.title.normalize('NFC').trim(),trackIds:[...new Set(item.trackIds)],...(coverUrl?{coverUrl}:{})});
 }
 return out.slice(0,8);
}
