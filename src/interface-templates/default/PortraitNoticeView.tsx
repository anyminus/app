import {Smartphone} from 'lucide-react';
import {t as trUi} from '../../i18n.mjs';
export function renderDefaultPortraitNotice(){return <div className="portrait-notice" role="alert"><Smartphone size={42} aria-hidden="true"/><strong>{trUi('Поверните телефон вертикально')}</strong><p>{trUi('AnyMinus работает в портретном режиме.')}</p></div>}
