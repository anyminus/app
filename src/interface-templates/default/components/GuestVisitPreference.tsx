import {Button} from './design-system';
import {getLanguage} from '../../../i18n.mjs';
const strings={
 ru:['Учёт гостевых визитов','Если разрешить, AnyMinus один раз засчитает гостевой визит с этого браузера. В уведомлении для поддержки нет токена, имени и контактов. Можно отключить учёт здесь.','Разрешить учёт визита','Отключить учёт визита','Не удалось сохранить выбор на этом устройстве.'],
 en:['Guest visit measurement','If enabled, AnyMinus counts one guest visit from this browser. The support notice contains no token, name or contact details. You can turn it off here.','Allow visit measurement','Turn off visit measurement','Could not save this choice on this device.'],
 de:['Erfassung von Gastbesuchen','Wenn du zustimmst, zählt AnyMinus einen Gastbesuch aus diesem Browser. Die Support-Mitteilung enthält keine Token, Namen oder Kontaktdaten. Du kannst die Erfassung hier deaktivieren.','Besuchserfassung erlauben','Besuchserfassung deaktivieren','Die Auswahl konnte auf diesem Gerät nicht gespeichert werden.'],
 es:['Medición de visitas de invitados','Si lo permites, AnyMinus cuenta una visita de invitado desde este navegador. El aviso de soporte no contiene tokens, nombres ni datos de contacto. Puedes desactivar la medición aquí.','Permitir la medición','Desactivar la medición','No se pudo guardar la elección en este dispositivo.'],
 el:['Μέτρηση επισκέψεων επισκεπτών','Αν το επιτρέψεις, το AnyMinus μετρά μία επίσκεψη από αυτό το πρόγραμμα περιήγησης. Η ειδοποίηση προς την υποστήριξη δεν περιέχει token, όνομα ή στοιχεία επικοινωνίας. Μπορείς να το απενεργοποιήσεις εδώ.','Να επιτρέπεται η μέτρηση','Απενεργοποίηση μέτρησης','Δεν ήταν δυνατή η αποθήκευση της επιλογής σε αυτή τη συσκευή.'],
};
type Preference={allowed:boolean;failed:boolean;setAllowed:(allowed:boolean)=>void};
export function GuestVisitPreference({allowed,failed,setAllowed}:Preference){
 const [title,body,on,off,error]=strings[getLanguage() as keyof typeof strings]??strings.ru;
 return <><strong>{title}</strong><p className="metadata">{body}</p><Button variant="secondary" onClick={()=>setAllowed(!allowed)}>{allowed?off:on}</Button>{failed&&<p role="status" className="metadata">{error}</p>}</>;
}
