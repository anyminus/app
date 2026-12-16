import {Share2} from 'lucide-react';
import {useEffect,useRef,type RefObject} from 'react';
import {Button} from './design-system';
import {CollectionCardCover,CollectionRailMeter} from './PublishedPlaylists';
import {t as trUi} from './i18n.mjs';
import {useExternalPlaylistDiscovery,type ExternalPlaylistRow,type VerifiedExternalPlaylist} from './useExternalPlaylistDiscovery';
import './externalPlaylistRail.css';

type Props={
 query:string|null;
 showHeading?:boolean;
 canModerate?:boolean;
 onOpen:(item:VerifiedExternalPlaylist)=>void;
 publicationBusy?:boolean;
 publishingId?:string|null;
 isPublished?:(id:string)=>boolean;
 onOpenUnconfirmed:(id:string)=>void;
 onShare:(id:string,title:string)=>void;
 onAdminReview?:(item:VerifiedExternalPlaylist)=>void;
};
type CardProps={item:ExternalPlaylistRow; prioritise:(urgent?:boolean)=>void; open:()=>void; share:()=>void; review?:()=>void; publicationState?:'published'|'loading'|'blocked'; visibilityRoot:RefObject<HTMLDivElement|null>};
function Card({item,prioritise,open,share,review,publicationState,visibilityRoot}:CardProps){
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
 const pending=item.status==='pending',unconfirmed=item.status==='unconfirmed';
 return <article ref={node} className="collection-card external-playlist-card">
  <button type="button" className="collection-card-open collection-card-cover-first external-playlist-open" aria-busy={pending||undefined} onClick={open}>
   <span className="collection-card-copy external-playlist-copy">
    <strong>{item.title}</strong>
    <span className="external-playlist-status">{pending?trUi('Проверяем состав'):unconfirmed?trUi('Состав не подтверждён'):item.musicCount?trUi('В источнике:')+' '+item.musicCount:trUi('Плейлист')}</span>
   </span>
   <CollectionCardCover coverUrl={item.coverUrl} artworkUrl={item.artworkUrl}/>
  </button>
  {review&&<Button variant="secondary" className="external-playlist-admin-action" aria-busy={publicationState==='loading'||undefined} disabled={!!publicationState} aria-label={trUi(publicationState==='published'?'Опубликовано':publicationState==='loading'?'Загрузка…':'Опубликовать для всех')+': '+item.title} onClick={review}>{trUi(publicationState==='published'?'Опубликовано':publicationState==='loading'?'Загрузка…':'Опубликовать для всех')}</Button>}
  <button type="button" className="external-playlist-share-action" aria-label={trUi('Поделиться подборкой')+': '+item.title} onClick={share}><Share2 size={17} aria-hidden="true"/></button>
 </article>;
}
export function ExternalPlaylistRail({query,showHeading=true,canModerate,onOpen,onOpenUnconfirmed,onShare,onAdminReview,publicationBusy,publishingId,isPublished}:Props){
 const {items,isLoading,discoveryError,retryDiscovery,prioritize}=useExternalPlaylistDiscovery(query);
 const root=useRef<HTMLDivElement|null>(null);
 const label=trUi(showHeading?'Подборки':'Другие подборки');
 if(!items.length&&!isLoading&&!discoveryError)return null;
 return <section className="ds-artist-rail external-playlist-section" aria-label={label}>
  {showHeading&&<h2 className="ds-section-label">{label}</h2>}
  {isLoading&&!items.length&&<p className="body-muted" role="status">{trUi('Загрузка…')}</p>}
  {discoveryError&&<Button variant="secondary" onClick={retryDiscovery}>{trUi('Повторить запрос')}</Button>}
  {!!items.length&&<><div ref={root} className="ds-artist-rail-scroll collection-card-rail external-playlist-rail" role="group" aria-label={label} tabIndex={0} data-no-edge-back>
   {items.map(item=>{
    const verified:VerifiedExternalPlaylist|null=item.status==='music'?{id:item.id,title:item.title,ticket:item.ticket,musicCount:item.musicCount,coverUrl:item.coverUrl,artworkUrl:item.artworkUrl}:null;
    return <Card key={item.id} item={item} visibilityRoot={root} prioritise={urgent=>prioritize(item,urgent)}
     open={()=>{if(verified)onOpen(verified);else onOpenUnconfirmed(item.id)}} share={()=>onShare(item.id,item.title)}
     publicationState={isPublished?.(item.id)?'published':publishingId===item.id?'loading':publicationBusy?'blocked':undefined}
     review={verified&&canModerate&&onAdminReview?()=>onAdminReview(verified):undefined}/>;
   })}
  </div><CollectionRailMeter railRef={root} count={items.length}/></>}
 </section>;
}
