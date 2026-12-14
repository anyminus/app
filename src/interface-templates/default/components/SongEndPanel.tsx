import type {ReactNode} from 'react';
import {Button} from './design-system';
import {keepTitleWords} from '../../../titleTypography.mjs';
import {ChevronRight,RotateCcw,Search,Share2,UserRound} from 'lucide-react';
import {t as trUi} from '../../../i18n.mjs';
type Credit={author_id:string;name:string};
export function SongEndPanel({artist,credits,replayDisabled,onReplay,onArtist,onSearch,onShare,shortcutOffer,nextActions}:{artist:string;credits?:Credit[];replayDisabled?:boolean;onReplay?:()=>void;onArtist:(credit?:Credit)=>void;onSearch:()=>void;onShare?:()=>void;shortcutOffer?:ReactNode;nextActions?:ReactNode}){
 const artistButton=(name:string,credit?:Credit)=><Button variant="secondary" className="karaoke-end-artist" key={credit?.author_id??name} aria-label={name} onClick={()=>onArtist(credit)}><span className="karaoke-end-artist-name"><UserRound size={18} aria-hidden="true"/><span>{trUi('Другие песни')}: {keepTitleWords(name)}</span></span><span className="karaoke-end-arrow" aria-hidden="true"><ChevronRight size={18}/></span></Button>;
 return <div className="karaoke-end-panel">
  <p className="metadata">{trUi('Песня закончилась')}</p>{nextActions}
  {(onReplay||onShare)&&<div className="karaoke-end-actions">
   {onReplay&&<Button variant="secondary" className="karaoke-end-replay" aria-label={trUi('Спеть песню заново')} disabled={replayDisabled} onClick={onReplay}><RotateCcw size={18} aria-hidden="true"/><span>{trUi('Спеть заново')}</span></Button>}
   {onShare&&<Button variant="secondary" className="karaoke-end-share" aria-label={trUi('Поделиться песней')} onClick={onShare}><Share2 size={18} aria-hidden="true"/><span>{trUi('Поделиться')}</span></Button>}
  </div>}
  {shortcutOffer}
  <h2 className="karaoke-end-navigation-label">{trUi('Выбрать другую песню исполнителя')}</h2>
  <div className="karaoke-end-navigation">
   {credits?.length?credits.map(credit=>artistButton(credit.name,credit)):artistButton(artist)}
   <Button variant="secondary" className="karaoke-end-search" aria-label={trUi('Перейти в глобальный поиск')} onClick={onSearch}><span className="karaoke-end-artist-name"><Search size={18} aria-hidden="true"/><span>{trUi('Глобальный поиск')}</span></span><span className="karaoke-end-arrow" aria-hidden="true"><ChevronRight size={18}/></span></Button>
  </div>
 </div>;
}
