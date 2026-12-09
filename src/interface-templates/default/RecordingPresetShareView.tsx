import {Button} from './components/design-system';
import {t as trUi} from '../../i18n.mjs';
import {ShareLinkField} from './components/ShareLinkField';
import {Share2,Copy} from 'lucide-react';
import type {RecordingPresetShareViewModel} from '../../RecordingPreset';
export function renderDefaultRecordingPresetShare(model:RecordingPresetShareViewModel){
 const {disabled,url,open,setOpen,setStatus,version,share,copy,currentUrl,browser,telegram,status}=model;
 return <div className="audio-setting-item"><Button variant="secondary" disabled={disabled||!url} onClick={()=>{setOpen(v=>!v);setStatus('')}} aria-expanded={open}><Share2 size={18}/>{trUi('Поделиться настройками звука')}</Button>{open&&<div className="audio-advanced-body"><p>{trUi('Получатель сможет применить настройки только в той же версии приложения.')}</p><p className="metadata">v{version}</p><ShareLinkField url={url} label={trUi('Ссылка на настройки звука')}/><Button variant="primary" disabled={!url} onClick={()=>void share()}><Share2 size={18}/>{trUi('Поделиться')}</Button><Button variant="secondary" disabled={!url} onClick={()=>void copy(currentUrl())}><Copy size={18}/>{trUi('Копировать ссылку')}</Button>{browser&&telegram&&<><input className="share-link" aria-label={trUi('Ссылка на настройки для Telegram')} value={telegram} readOnly onFocus={e=>e.currentTarget.select()}/><Button variant="secondary" onClick={()=>void copy(telegram)}><Copy size={18}/>{trUi('Копировать ссылку для Telegram')}</Button></>}<p role="status">{status}</p></div>}</div>
}
