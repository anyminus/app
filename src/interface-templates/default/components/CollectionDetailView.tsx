import type {ReactNode} from 'react';
import {Heart,Share2} from 'lucide-react';
import {t as trUi} from '../../../i18n.mjs';
import {CollectionCardCover} from '../../../PublishedPlaylists';
import {CatalogProfileHero} from './components';
import {Button} from './design-system';

type CollectionDetailViewProps={
 header?:ReactNode;
 id:string;
 title:string;
 coverUrl?:string|null;
 summary:ReactNode;
 favorite:boolean;
 actionsDisabled?:boolean;
 onFavorite?:()=>void;
 onShare?:()=>void;
 feedback?:ReactNode;
 administration?:ReactNode;
 children:ReactNode;
};

// One collection page for public and provider data. Route-specific controllers
// own loading, permissions, favorites and sharing; only their content varies.
export function CollectionDetailView({header,id,title,coverUrl,summary,favorite,actionsDisabled,onFavorite,onShare,feedback,administration,children}:CollectionDetailViewProps){
 return <>
  {header}
  <CatalogProfileHero kind="playlist" title={title} eyebrow={trUi('Подборка')} artwork={<CollectionCardCover id={id} title={title} coverUrl={coverUrl}/>} summary={summary}/>
  <div className="artist-profile-actions playlist-profile-actions">
   <Button variant="primary" aria-pressed={favorite} disabled={actionsDisabled||!onFavorite} onClick={onFavorite}><Heart size={20} fill={favorite?'currentColor':'none'}/>{trUi(favorite?'Убрать из любимого':'В любимое')}</Button>
   <Button variant="secondary" disabled={actionsDisabled||!onShare} onClick={onShare}><Share2 size={20}/>{trUi('Поделиться')}</Button>
  </div>
  {feedback}
  {administration}
  {children}
 </>;
}
