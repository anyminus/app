import {Button,BottomSheet} from './components/design-system';
import {t as trUi} from '../../i18n.mjs';
import {hifiLabels} from '../../hiFiCapture';
import type {RecordingPresetImportViewModel} from '../../RecordingPreset';
export function renderDefaultRecordingPresetImport(model:RecordingPresetImportViewModel){
 const {label,close,p,version,match,error,yes}=model;
 return <BottomSheet label={label} onClose={close}><h2>{label}</h2>{!p?<p role="alert">{trUi('Ссылка на настройки повреждена или недействительна.')}</p>:<><p>{trUi('Версия отправителя')}: {p.version}</p><p>{trUi('Ваша версия')}: {version}</p>{!match?<p role="alert">{trUi('Версии приложения не совпадают. Настройки не будут применены. Обновите приложение или попросите новую ссылку.')}</p>:<><p>{trUi('Текущие настройки звука видеозаписи будут заменены.')}</p><dl><dt>{trUi('Музыка в записи')}</dt><dd>{p.levels.music}%</dd><dt>{trUi('Голос в записи')}</dt><dd>{p.levels.voice}%</dd><dt>{trUi('Эхо')}</dt><dd>{p.effects.echo}%</dd><dt>{trUi('Реверберация')}</dt><dd>{p.effects.reverb}%</dd><dt>{trUi('Усиление голоса')}</dt><dd>+{p.effects.boostDb} dB</dd><dt>{trUi('Целевая громкость видео')}</dt><dd>{p.mastering?p.masterTarget+' LUFS':trUi('Выкл.')}</dd><dt>{trUi('Режим звука при записи')}</dt><dd>{trUi(hifiLabels[p.hifi])}</dd></dl><p className="metadata">{trUi('Мониторинг микрофона не включается автоматически.')}</p>{error&&<p role="alert">{error}</p>}<Button variant="primary" onClick={yes}>{trUi('Да')}</Button></>}</>}<Button variant="secondary" onClick={close}>{trUi(match?'Нет':'Закрыть')}</Button></BottomSheet>
}
