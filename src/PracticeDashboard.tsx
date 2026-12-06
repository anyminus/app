import {useCallback,useId,useState,useSyncExternalStore} from 'react';
import {Button} from './design-system';
import {getLanguage,t as appText} from './i18n.mjs';
import {listenPractice,parsePractice,practiceSummary,readPractice,setPracticeEnabled,setPracticeGoal} from './localPractice.mjs';

// Keep this isolated optional surface in the five application locales.
const practiceLabels:Record<string,string[]>={"Пока раздел видят только администраторы.":["For now, only administrators can see this section.","Diesen Bereich sehen vorerst nur Administratoren.","Por ahora, solo los administradores pueden ver esta sección.","Προς το παρόν, μόνο οι διαχειριστές βλέπουν αυτή την ενότητα."],"Мой прогресс":["My progress","Mein Fortschritt","Mi progreso","Η πρόοδός μου"],"Хранится только на этом устройстве. История запусков не учитывается.":["Stored only on this device. Starting a song alone does not count.","Nur auf diesem Gerät gespeichert. Das Starten eines Liedes allein zählt nicht.","Solo se guarda en este dispositivo. Empezar una canción no cuenta.","Αποθηκεύεται μόνο σε αυτή τη συσκευή. Η απλή έναρξη τραγουδιού δεν μετρά."],"Включить прогресс":["Enable progress","Fortschritt aktivieren","Activar el progreso","Ενεργοποίηση προόδου"],"Отключить прогресс":["Turn off progress","Fortschritt deaktivieren","Desactivar el progreso","Απενεργοποίηση προόδου"],"Активные дни на этой неделе":["Active days this week","Aktive Tage in dieser Woche","Días activos esta semana","Ενεργές ημέρες αυτή την εβδομάδα"],"Разные песни за 90 дней":["Different songs in 90 days","Verschiedene Lieder in 90 Tagen","Canciones distintas en 90 días","Διαφορετικά τραγούδια σε 90 ημέρες"],"Цель на неделю, дней":["Weekly goal, days","Wochenziel, Tage","Objetivo semanal, días","Εβδομαδιαίος στόχος, ημέρες"],"Достижения":["Milestones","Meilensteine","Logros","Ορόσημα"],"Удалить локальный прогресс":["Delete local progress","Lokalen Fortschritt löschen","Eliminar el progreso local","Διαγραφή τοπικής προόδου"],"Не удалось сохранить локальный прогресс.":["Could not save local progress.","Lokaler Fortschritt konnte nicht gespeichert werden.","No se pudo guardar el progreso local.","Δεν ήταν δυνατή η αποθήκευση της τοπικής προόδου."],"Первое исполнение":["First performance","Erster Auftritt","Primera actuación","Πρώτη ερμηνεία"],"10 разных песен":["10 different songs","10 verschiedene Lieder","10 canciones distintas","10 διαφορετικά τραγούδια"],"50 разных песен":["50 different songs","50 verschiedene Lieder","50 canciones distintas","50 διαφορετικά τραγούδια"],"10 активных дней":["10 active days","10 aktive Tage","10 días activos","10 ενεργές ημέρες"]};
function t(label:string){const index=['en','de','es','el'].indexOf(getLanguage());return practiceLabels[label]?.[index]??appText(label)}
const awardLabels:Record<string,string>={'first-song':'Первое исполнение','ten-songs':'10 разных песен','fifty-songs':'50 разных песен','ten-active-days':'10 активных дней'};
type View={enabled:boolean;goal:number;activeDays:number;songs:number;earned:string[]};
export function PracticeCard({view,onEnable,onReset,onGoal,blocked=false}:{view:View;onEnable:()=>void;onReset:()=>void;onGoal:(goal:number)=>void;blocked?:boolean}){
 const heading=useId(),goalId=useId(),[confirm,setConfirm]=useState(false);
 const n=new Intl.NumberFormat(getLanguage());
 return <section className="ds-practice" aria-labelledby={heading}>
  <h2 id={heading}>{t('Мой прогресс')}</h2>
  <p className="metadata">{t('Пока раздел видят только администраторы.')}</p>
  <p className="metadata">{t('Хранится только на этом устройстве. История запусков не учитывается.')}</p>
  {!view.enabled?<Button variant="secondary" onClick={onEnable}>{t('Включить прогресс')}</Button>:<>
   <div className="ds-practice-stat"><span>{t('Активные дни на этой неделе')}</span><strong>{n.format(view.activeDays)} / {n.format(view.goal)}</strong></div>
   <progress aria-label={t('Активные дни на этой неделе')} max={view.goal} value={Math.min(view.activeDays,view.goal)}/>
   <div className="ds-practice-stat"><span>{t('Разные песни за 90 дней')}</span><strong>{n.format(view.songs)}</strong></div>
   <div className="ds-practice-stat"><label htmlFor={goalId}>{t('Цель на неделю, дней')}</label><select id={goalId} value={view.goal} onChange={e=>onGoal(Number(e.target.value))}>{[1,2,3,4,5,6,7].map(day=><option key={day} value={day}>{n.format(day)}</option>)}</select></div>
   {view.earned.length>0&&<><p className="ds-practice-awards">{t('Достижения')}</p><ul>{view.earned.map(id=><li key={id}>{t(awardLabels[id]??id)}</li>)}</ul></>}
   {confirm?<div className="ds-practice-actions"><Button variant="secondary" onClick={()=>{onReset();setConfirm(false)}}>{t('Удалить локальный прогресс')}</Button><Button variant="secondary" onClick={()=>setConfirm(false)}>{t('Отмена')}</Button></div>:<Button variant="secondary" onClick={()=>setConfirm(true)}>{t('Отключить прогресс')}</Button>}
  </>}
  {blocked&&<p className="metadata" role="status">{t('Не удалось сохранить локальный прогресс.')}</p>}
 </section>;
}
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
