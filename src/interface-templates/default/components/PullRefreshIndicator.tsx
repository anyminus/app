import type {CSSProperties} from 'react';
import {t as trUi} from '../../../i18n.mjs';
import type {PullState} from '../../../usePullRefresh';
export function PullRefreshIndicator({distance,refreshing}:PullState){
 if(distance<=0&&!refreshing)return null;
 const armed=distance>=64;
 return <div className={'ds-pull-refresh'+(refreshing?' refreshing':'')+(armed?' armed':'')} style={{'--pull-distance':Math.max(0,distance-18)+'px','--pull-opacity':Math.min(1,distance/24)} as CSSProperties} role="status" aria-label={trUi(refreshing?'Обновляем страницу…':armed?'Отпустите для обновления':'Потяните для обновления')}>
  <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true" focusable="false">
   {Array.from({length:12},(_,i)=><line key={i} x1="14" y1="3" x2="14" y2="8.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" opacity={0.16+i*0.076} transform={'rotate('+(i*30)+' 14 14)'}/>)}
  </svg>
 </div>;
}
