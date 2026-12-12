import {useState} from 'react';
import {type LiveTrack} from './catalog';
import {LiveCatalog} from './LiveCatalog';
import {type fullReviewDetail} from './fullLyricsReview.mjs';
import {LyricsReviewActions} from './interface-templates/default/components/LyricsReviewActions';

const noop=()=>{};
const emptyLaunch=()=>null;
type Props={track:LiveTrack;detail:ReturnType<typeof fullReviewDetail>;token:string;onBack:()=>void;busy:boolean;error:boolean;onDecision:(action:'publish'|'rework',reason:string)=>void};

export function FullLyricsReviewPlayer({track,detail,token,onBack,busy,error,onDecision}:Props){
 const [heard,setHeard]=useState(false);
 const lyrics=(rows:typeof detail.draft)=>rows.map(row=>({...row,endMs:null}));
 return <LiveCatalog creationEnabled={false} telegramAuthorized telegramBusy={false} telegramError="" getTelegramToken={()=>token} onTelegramLogin={noop} onTelegramLogout={noop} lyricsSubscribed={false} onToggleLyricsSubscription={noop} onOpenLyricsRequests={noop} onLyricsAvailable={noop} onBack={onBack} track={track} takeLaunch={emptyLaunch} onReady={noop} liked={false} onLike={noop} onShare={noop} onArtist={noop} onSearch={noop} onPlayed={noop} font={32} autoScroll rememberSongPlayback={false} privateReview={{
  trackId:detail.trackId,pairId:detail.pairId,durationMs:detail.durationMs,draft:lyrics(detail.draft),existing:lyrics(detail.existing),onHeard:()=>setHeard(true),toolbar:<LyricsReviewActions canPublish={detail.canPublish} canRework={detail.canRework} heard={heard} busy={busy} error={error} onDecision={onDecision}/>
 }}/>;
}
