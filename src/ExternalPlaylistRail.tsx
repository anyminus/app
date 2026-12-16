import {useEffect,useRef,type RefObject} from 'react';
import {CollectionArtwork,CollectionRailMeter} from './PublishedPlaylists';
import {t as trUi} from './i18n.mjs';
import {useExternalPlaylistDiscovery,type ExternalPlaylistRow,type VerifiedExternalPlaylist} from './useExternalPlaylistDiscovery';
import './externalPlaylistRail.css';

type Props={
 query:string|null;
 showHeading?:boolean;
 canModerate?:boolean;
 onOpen:(item:VerifiedExternalPlaylist)=>void;
 onAdminReview?:(item:VerifiedExternalPlaylist)=>void;
};
type CardProps={item:ExternalPlaylistRow; prioritise:(urgent?:boolean)=>void; open:()=>void; visibilityRoot:RefObject<HTMLDivElement|null>};
function Card({item,prioritise,open,visibilityRoot}:CardProps){
 const node=useRef<HTMLElement|null>(null);
 const latest=useRef(prioritise);latest.current=prioritise;
 useEffect(()=>{
  const el=node.current,root=visibilityRoot.current;
  if(!el||item.status!=='pending'||typeof IntersectionObserver!=='function')return;
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){latest.current(false);observer.disconnect()}
  },{root,threshold:0.35});
  observer.observe(el);
  return()=>observer.disconnect();
 },[item.id,item.status,visibilityRoot]);
 const pending=item.status==='pending';
 return <article ref={node} className="collection-card external-playlist-card">
  <button type="button" className="collection-card-open external-playlist-open" aria-busy={pending||undefined} onClick={pending?()=>prioritise(true):open}>
   {item.artworkUrl&&<CollectionArtwork key={item.artworkUrl} src={item.artworkUrl}/>}
   {item.coverUrl&&<CollectionArtwork key={'cover-'+item.coverUrl} src={item.coverUrl} kind="cover"/>}
   <span className="external-playlist-copy">
    <strong>{item.title}</strong>
    <span className="external-playlist-status">{pending?trUi('Проверяем состав'):item.musicCount?trUi('В источнике:')+' '+item.musicCount:trUi('Плейлист')}</span>
   </span>
  </button>
 </article>;
}
export function ExternalPlaylistRail({query,showHeading=true,canModerate,onOpen,onAdminReview}:Props){
 const {items,isLoading,prioritize}=useExternalPlaylistDiscovery(query);
 const root=useRef<HTMLDivElement|null>(null);
 const label=trUi(showHeading?'Подборки':'Другие подборки');
 if(!items.length&&!isLoading)return null;
 return <section className="ds-artist-rail external-playlist-section" aria-label={label}>
  {showHeading&&<h2 className="ds-section-label">{label}</h2>}
  {isLoading?<p className="body-muted" role="status">{trUi('Загрузка…')}</p>:<><div ref={root} className="ds-artist-rail-scroll collection-card-rail external-playlist-rail" role="group" aria-label={label} tabIndex={0} data-no-edge-back>
   {items.map(item=><Card key={item.id} item={item} visibilityRoot={root}
     prioritise={urgent=>prioritize(item,urgent)} open={()=>{
      if(item.status!=='music')return;
      const verified:VerifiedExternalPlaylist={id:item.id,title:item.title,ticket:item.ticket,musicCount:item.musicCount};
      if(canModerate&&onAdminReview)onAdminReview(verified);else onOpen(verified);
     }}/>)}
  </div><CollectionRailMeter railRef={root} count={items.length}/></>}
 </section>;
}
