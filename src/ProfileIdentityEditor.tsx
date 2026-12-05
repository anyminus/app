import {useEffect,useRef,useState,type FormEvent} from 'react';
import {UserRound} from 'lucide-react';
import {BottomSheet,Button,ErrorState} from './design-system';
import {AvatarCropEditor} from './AvatarCropEditor';
import {t as trUi} from './i18n.mjs';
import {api} from './catalog';
import {normalizeUsername,parseProfileIdentity} from './profileIdentity.mjs';
export type ProfileIdentity={username:string|null;avatar:string|null};
export type IdentityPatch={username?:string|null;avatar?:string|null};
type State={token:string|null;value:ProfileIdentity|null;error:boolean};
const empty:State={token:null,value:null,error:false};
export function useProfileIdentity(token:string|null,active:boolean){
 const [state,setState]=useState<State>(empty);
 const serial=useRef(0),request=useRef<AbortController|null>(null),writeRequest=useRef<AbortController|null>(null),current=useRef(token),writing=useRef(false);
 current.current=token;
 useEffect(()=>()=>{++serial.current;request.current?.abort();writeRequest.current?.abort()},[token]);
 async function refresh(){
  if(!token||writing.current)return;
  const n=++serial.current;request.current?.abort();const c=new AbortController();request.current=c;
  const timeout=window.setTimeout(()=>c.abort(),12000);
  try{const value=parseProfileIdentity(await api.profileIdentity(token,null,c.signal));if(current.current===token&&n===serial.current&&!c.signal.aborted)setState({token,value,error:false})}
  catch{if(current.current===token&&n===serial.current)setState(old=>({token,value:old.token===token?old.value:null,error:true}))}
  finally{clearTimeout(timeout);if(request.current===c)request.current=null}
 }
 useEffect(()=>{
  if(!token){setState(empty);return}
  if(!active)return;
  const wake=()=>{if(document.visibilityState!=='hidden')void refresh()};
  wake();const interval=window.setInterval(wake,30000);
  window.addEventListener('focus',wake);window.addEventListener('online',wake);document.addEventListener('visibilitychange',wake);
  return()=>{++serial.current;request.current?.abort();clearInterval(interval);window.removeEventListener('focus',wake);window.removeEventListener('online',wake);document.removeEventListener('visibilitychange',wake)};
 },[token,active]);
 async function save(patch:IdentityPatch){
  if(!token||writing.current)throw Error('profile unavailable');
  writing.current=true;const n=++serial.current;request.current?.abort();const c=new AbortController();writeRequest.current=c;const timeout=window.setTimeout(()=>c.abort(),15000);
  try{const value=parseProfileIdentity(await api.profileIdentity(token,patch,c.signal));if(current.current!==token||n!==serial.current||c.signal.aborted)throw Error('profile changed');setState({token,value,error:false});return value}
  finally{clearTimeout(timeout);if(writeRequest.current===c)writeRequest.current=null;writing.current=false}
 }
 return {value:state.token===token?state.value:null,error:state.token===token&&state.error,pending:!!token&&state.token!==token,refresh,save};
}
export function ProfileIdentityEditor({name,identity,onClose,onSave}:{name:string;identity:ProfileIdentity|null;onClose:()=>void;onSave:(name:string|null,patch:IdentityPatch)=>Promise<void>}){
 const [draft,setDraft]=useState(name),[username,setUsername]=useState(identity?.username??''),[avatar,setAvatar]=useState(identity?.avatar??null),[source,setSource]=useState<HTMLImageElement|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[decoding,setDecoding]=useState(false);
 const baseline=useRef({name,identity}).current;
 const mounted=useRef(true),generation=useRef(0),saving=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;++generation.current}},[]);
 const valid=!username.trim()||!!normalizeUsername(username);
 async function pick(file:File|null){
  if(!file)return;
  const seq=++generation.current;setError('');
  if(file.size>20*1024*1024||!file.type.startsWith('image/')){setError(trUi('Выберите фото размером до 20 МБ'));return}
  setDecoding(true);const url=URL.createObjectURL(file);
  try{
   const img=new Image();img.src=url;await img.decode();
   if(!mounted.current||seq!==generation.current)return;
   if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>40_000_000)throw Error('dimensions');
   setSource(img);
  }catch{if(mounted.current&&seq===generation.current)setError(trUi('Не удалось обработать фото'))}
  finally{URL.revokeObjectURL(url);if(mounted.current&&seq===generation.current)setDecoding(false)}
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(source||saving.current||decoding||!draft.trim()||!valid)return;
  const patch:IdentityPatch={};
  if(baseline.identity){const value=normalizeUsername(username);if(value!==baseline.identity.username)patch.username=value;if(avatar!==baseline.identity.avatar)patch.avatar=avatar}
  saving.current=true;setBusy(true);setError('');
  try{await onSave(draft.trim()===baseline.name.trim()?null:draft.trim(),patch);if(mounted.current)onClose()}
  catch(e){if(mounted.current){const status=e&&typeof e==='object'&&'status' in e?e.status:undefined;setError(trUi(status===409?'Этот username уже занят':status===400?'Не удалось принять фото или username. Выберите фото повторно.':status===401?'Сессия истекла. Откройте приложение заново.':status===429?'Слишком много попыток. Попробуйте позже.':status===503?'Сервис профиля временно недоступен.':status===0?'Не удалось подключиться. Проверьте интернет.':'Не удалось сохранить профиль. Повторите попытку.'))}}
  finally{saving.current=false;if(mounted.current)setBusy(false)}
 }
 if(source)return <BottomSheet label={trUi('Кадрирование фото')} onClose={()=>setSource(null)}><AvatarCropEditor source={source} onConfirm={value=>{setAvatar(value);setSource(null);setError('')}} onCancel={()=>setSource(null)}/></BottomSheet>;
 return <BottomSheet label={trUi('Редактировать профиль')} onClose={()=>{if(!saving.current)onClose()}} onSubmit={submit}>
  <h2>{trUi('Редактировать профиль')}</h2>
  {identity&&<div className="ds-identity-photo"><div className="avatar">{avatar?<img className="profile-avatar-photo" src={avatar} alt=""/>:<UserRound size={34}/>}</div><label className="ds-identity-file">{trUi('Выбрать фото')}<input type="file" accept="image/*" disabled={busy||decoding} aria-label={trUi('Выбрать фото')} onChange={e=>{void pick(e.target.files?.[0]??null);e.target.value=''}}/></label>{avatar&&<Button variant="secondary" disabled={busy||decoding} onClick={()=>{++generation.current;setSource(null);setAvatar(null);setError('')}}>{trUi('Удалить фото')}</Button>}</div>}
  <label className="ds-profile-name-label">{trUi('Имя')}<input className="name-input" value={draft} maxLength={60} required disabled={busy} onChange={e=>setDraft(e.target.value)}/></label>
  {identity?<label className="ds-profile-name-label">Username<input className="name-input" aria-label="Username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="@username" value={username} maxLength={33} disabled={busy} aria-invalid={!valid} onChange={e=>{setUsername(e.target.value);setError('')}}/><span className="metadata">{trUi('5–32 латинских букв, цифр или знаков подчёркивания')}</span></label>:<p className="metadata">{trUi('Фото и username пока недоступны. Имя можно изменить.')}</p>}
  {error&&<ErrorState inline className="ds-profile-save-error">{error}</ErrorState>}
  <Button variant="primary" type="submit" disabled={!draft.trim()||!valid||busy||decoding} busy={busy}>{trUi('Сохранить')}</Button>
  <Button variant="secondary" disabled={busy} onClick={onClose}>{trUi('Отмена')}</Button>
 </BottomSheet>
}
