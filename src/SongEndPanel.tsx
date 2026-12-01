import {Button} from './design-system';
import {keepTitleWords} from './titleTypography.mjs';
import {Play,Search} from 'lucide-react';
import {t as trUi} from './i18n.mjs';
type Credit={author_id:string;name:string};
export function SongEndPanel({artist,credits,replayDisabled,onReplay,onArtist,onSearch}:{artist:string;credits?:Credit[];replayDisabled?:boolean;onReplay?:()=>void;onArtist:(credit?:Credit)=>void;onSearch:()=>void}){
 return <div className="karaoke-end-panel"><p className="metadata">{trUi('Песня закончилась')}</p>{onReplay&&<Button variant="primary" className="karaoke-end-replay" disabled={replayDisabled} onClick={onReplay}><Play size={18} fill="currentColor"/>{trUi('Спеть песню заново')}</Button>}<h2>{trUi('Выбрать другую песню исполнителя')}</h2>{credits?.length?credits.map(credit=><Button variant="secondary" className="karaoke-end-artist" key={credit.author_id} onClick={()=>onArtist(credit)}><span className="karaoke-end-artist-name">{keepTitleWords(credit.name)}</span><span className="karaoke-end-arrow" aria-hidden="true">→</span></Button>):<Button variant="secondary" className="karaoke-end-artist" onClick={()=>onArtist()}><span className="karaoke-end-artist-name">{keepTitleWords(artist)}</span><span className="karaoke-end-arrow" aria-hidden="true">→</span></Button>}<Button variant="secondary" className="karaoke-end-search" onClick={onSearch}><Search size={18}/>{trUi('Перейти в глобальный поиск')}</Button></div>;
}
