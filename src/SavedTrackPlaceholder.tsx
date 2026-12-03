import {Button,ErrorState,TrackSkeleton} from './design-system';
import {t as trUi} from './i18n.mjs';

export function SavedTrackPlaceholder({failed=false,onRetry,retryDisabled=false}:{failed?:boolean;onRetry?:()=>void;retryDisabled?:boolean}){
 if(!failed)return <TrackSkeleton count={1} label={trUi('Загрузка…')}/>;
 return <div className="saved-track-placeholder"><ErrorState inline>{trUi('Метаданные песни недоступны')}</ErrorState>{onRetry&&<Button variant="secondary" disabled={retryDisabled} onClick={onRetry}>{trUi('Повторить запрос')}</Button>}</div>;
}
