import {t as trUi} from '../../../i18n.mjs';
/** Display only an already resolved, context-appropriate public URL. */
export function ShareLinkField({url,label}:{url:string|null;label:string}){
 return url?<input className="share-link" aria-label={label} readOnly value={url} onFocus={e=>e.currentTarget.select()}/>:<p className="metadata" role="status">{trUi('Не удалось подготовить ссылку.')}</p>;
}
