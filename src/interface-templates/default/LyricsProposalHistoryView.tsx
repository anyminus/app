import {BottomSheet,Button,DialogHeading,ErrorState,LoadingState} from './components/design-system';
import {t} from '../../i18n.mjs';
import type {LyricsProposalHistoryViewModel} from '../../LyricsProposalHistory';
export function renderDefaultLyricsProposalHistory(model:LyricsProposalHistoryViewModel){
 const {label,onClose,busy,loaded,error,rows,trackTitle,onTrack,refresh,more,reviewAllowed,review}=model;
 return <BottomSheet label={label} onClose={onClose}><DialogHeading title={label} closeLabel={t('Закрыть')} onClose={onClose}/>
 <div style={{maxHeight:'60dvh',overflowY:'auto',display:'grid',gap:12}}>
 {busy&&!loaded&&<LoadingState inline>{t('Загрузка…')}</LoadingState>}{error&&<ErrorState inline>{error}</ErrorState>}
 {loaded&&!rows.length&&<p className="metadata">{t('Отправленных исправлений пока нет.')}</p>}
 {rows.map(v=><div key={v.id} className="setting-row"><div><strong>{trackTitle(v.trackId)}</strong><p className="metadata">{t(v.proposalState==='pending'?'На модерации':v.proposalState==='accepted'?v.active?'Принято · активная версия':'Принято':'Отклонено')} · {new Date(v.createdAt).toLocaleDateString()}</p></div><Button variant="secondary" onClick={()=>reviewAllowed&&v.proposalState==='pending'?review(v):onTrack(v.trackId)}>{t(reviewAllowed&&v.proposalState==='pending'?'Проверить исправление':'Открыть')}</Button></div>)}
 <Button variant="secondary" disabled={busy} onClick={()=>void refresh()}>{t('Обновить')}</Button>
 {more&&<Button variant="secondary" disabled={busy} onClick={()=>void refresh(true)}>{t('Ещё исправления')}</Button>}
 </div></BottomSheet>
}
