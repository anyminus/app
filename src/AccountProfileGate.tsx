import {useEffect,useState,useSyncExternalStore,type ReactNode} from 'react';
import {t as trUi} from './i18n.mjs';
import {AccountProfileStore,openAccountProfile,ProfileStorageContext,useProfileStorage} from './profileStorage';
export function AccountProfileGate({token,onLogout,children}:{token:string;onLogout:()=>void;children:ReactNode}){
 const [attempt,setAttempt]=useState(0),[store,setStore]=useState<AccountProfileStore|null>(null),[error,setError]=useState(false);
 useEffect(()=>{
  const c=new AbortController();let opened:AccountProfileStore|null=null,disposed=false;setStore(null);setError(false);
  const timer=setTimeout(()=>c.abort(),20000);
  void openAccountProfile(token,c.signal).then(s=>{if(c.signal.aborted){s.dispose();return}opened=s;setStore(s)}).catch(()=>{if(!disposed)setError(true)}).finally(()=>clearTimeout(timer));
  return()=>{disposed=true;c.abort();clearTimeout(timer);opened?.dispose()};
 },[token,attempt]);
 return store?<ProfileStorageContext.Provider value={store}>{children}</ProfileStorageContext.Provider>:<div className="app dark"><main className="content" role={error?'alert':'status'}><h1>{trUi('Профиль')}</h1><p>{trUi(error?'Не удалось загрузить профиль. Локальные данные сохранены.':'Загружаем профиль…')}</p>{error&&<button className="primary" onClick={()=>setAttempt(n=>n+1)}>{trUi('Повторить')}</button>}<button className="secondary" onClick={onLogout}>{trUi('Выйти из аккаунта')}</button></main></div>;
}
export function AccountSyncStatus(){const scope=useProfileStorage();return scope instanceof AccountProfileStore?<Status store={scope}/>:null}
function Status({store}:{store:AccountProfileStore}){
 const status=useSyncExternalStore(store.subscribeStatus,store.getStatus,store.getStatus);
 return <section className="telegram-login-panel" aria-label={trUi('Синхронизация профиля')}><p role={status==='conflict'||status==='offline'?'alert':'status'} className="metadata">{trUi(status==='saved'?'Профиль сохранён в облаке':status==='saving'?'Сохраняем профиль…':status==='conflict'?'На другом устройстве изменены те же данные. Выберите, какие сохранить.':'Профиль не синхронизирован. Изменения сохранены локально.')}</p>{status==='offline'&&<button className="secondary" onClick={store.retry}>{trUi('Повторить')}</button>}{status==='conflict'&&<><button className="secondary" onClick={()=>store.resolve(false)}>{trUi('Загрузить серверные данные')}</button><button className="primary" onClick={()=>store.resolve(true)}>{trUi('Сохранить мои изменения')}</button></>}</section>;
}
