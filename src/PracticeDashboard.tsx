import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {DefaultPracticeCard} from './interface-templates/default/PracticeCardView';
import {useCallback,useId,useState,useSyncExternalStore} from 'react';
import {Button} from './design-system';
import {getLanguage,t as appText} from './i18n.mjs';
import {listenPractice,parsePractice,practiceSummary,readPractice,setPracticeEnabled,setPracticeGoal} from './localPractice.mjs';

export function PracticeCard(props:Parameters<typeof DefaultPracticeCard>[0]){const templateId=useInterfaceTemplateId();const Card=resolveInterfaceView(templateId,{default:DefaultPracticeCard});return <Card {...props}/>;}
export function PracticeDashboard({scope}:{scope:string|null}){
 const subscribe=useCallback((listener:()=>void)=>listenPractice(scope,listener),[scope]);
 const snapshot=useCallback(()=>readPractice(scope),[scope]);
 const raw=useSyncExternalStore(subscribe,snapshot,()=>null),[blocked,setBlocked]=useState(false);
 if(!scope)return null;
 const state=parsePractice(raw),s=practiceSummary(state);
 return <PracticeCard key={scope} view={{enabled:state.enabled,goal:state.goal,activeDays:s.weeklyActiveDays,songs:s.uniqueSongs,earned:s.achievements}} blocked={blocked}
  onEnable={()=>setBlocked(!setPracticeEnabled(scope,true))}
  onReset={()=>setBlocked(!setPracticeEnabled(scope,false))}
  onGoal={goal=>setBlocked(!setPracticeGoal(scope,goal))}/>;
}
