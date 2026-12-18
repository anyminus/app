import {Share2} from 'lucide-react';
import {useRef} from 'react';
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
 onOpenUnconfirmed:(id:string,coverUrl?:string,title?:string)=>void;
 onShare:(id:string,title:string,coverUrl?:string)=>void;
 onAdminReview?:(item:VerifiedExternalPlaylist)=>void;
};
type CardProps={item:ExternalPlaylistRow;open:()=>void;share:()=>void;review?:()=>void;publicationState?:'published'|'loading'|'blocked'};
function Card({item,open,share,review,publicationState}:CardProps){
 return <article className="collection-card external-playlist-card">
  <button type="button" className="collection-card-open collection-card-cover-first external-playlist-open" onClick={open}>
   <span className="collection-card-copy external-playlist-copy">
    <strong>{item.title}</strong>
    <span className="external-playlist-status">{trUi('Плейлист')}</span>
   </span>
   <CollectionCardCover id={item.id} title={item.title} coverUrl={item.coverUrl}/>
  </button>
  {review&&<Button variant="secondary" className="external-playlist-admin-action" aria-busy={publicationState==='loading'||undefined} disabled={!!publicationState} aria-label={trUi(publicationState==='published'?'Опубликовано':publicationState==='loading'?'Загрузка…':'Опубликовать для всех')+': '+item.title} onClick={review}>{trUi(publicationState==='published'?'Опубликовано':publicationState==='loading'?'Загрузка…':'Опубликовать для всех')}</Button>}
  <button type="button" className="external-playlist-share-action" aria-label={trUi('Поделиться подборкой')+': '+item.title} onClick={share}><Share2 size={17} aria-hidden="true"/></button>
 </article>;
}
export function ExternalPlaylistRail({query,showHeading=true,canModerate,onOpenUnconfirmed,onShare,onAdminReview,publicationBusy,publishingId,isPublished}:Props){
 const {items,isLoading,discoveryError,retryDiscovery}=useExternalPlaylistDiscovery(query);
 const root=useRef<HTMLDivElement|null>(null);
 const label=trUi(showHeading?'Подборки':'Другие подборки');
 if(!items.length&&!isLoading&&!discoveryError)return null;
 return <section className="ds-artist-rail external-playlist-section" aria-label={label}>
  {showHeading&&<h2 className="ds-section-label">{label}</h2>}
  {isLoading&&!items.length&&<p className="body-muted" role="status">{trUi('Загрузка…')}</p>}
  {discoveryError&&<Button variant="secondary" onClick={retryDiscovery}>{trUi('Повторить запрос')}</Button>}
  {!!items.length&&<><div ref={root} className="ds-artist-rail-scroll collection-card-rail external-playlist-rail" role="group" aria-label={label} tabIndex={0} data-no-edge-back>
   {items.map(item=>{
    return <Card key={item.id} item={item}
     open={()=>onOpenUnconfirmed(item.id,item.coverUrl,item.title)} share={()=>onShare(item.id,item.title,item.coverUrl)}
     publicationState={isPublished?.(item.id)?'published':publishingId===item.id?'loading':publicationBusy?'blocked':undefined}
     review={canModerate&&onAdminReview?()=>onAdminReview(item):undefined}/>;
   })}
  </div><CollectionRailMeter railRef={root} count={items.length}/></>}
 </section>;
}
