import {RefreshCw} from 'lucide-react';
import type {CSSProperties} from 'react';
import {t as trUi} from './i18n.mjs';
import type {PullState} from './usePullRefresh';
export function PullRefreshIndicator({distance,refreshing}:PullState){
 if(distance<=0&&!refreshing)return null;
 const armed=distance>=64;
 return <div className={'ds-pull-refresh'+(refreshing?' refreshing':'')+(armed?' armed':'')} style={{'--pull-distance':Math.max(0,distance-18)+'px','--pull-opacity':Math.min(1,distance/24)} as CSSProperties} role="status"><RefreshCw size={18} aria-hidden="true"/><span>{trUi(refreshing?'Обновляем страницу…':armed?'Отпустите для обновления':'Потяните для обновления')}</span></div>;
}
