import {useEffect,useRef,useState,type FormEvent} from 'react';
import {UserRound} from 'lucide-react';
import {BottomSheet,Button,Slider} from './design-system';
import {t as trUi} from './i18n.mjs';
import {api} from './catalog';
import {normalizeUsername,parseProfileIdentity,encodeAvatar} from './profileIdentity.mjs';
export type ProfileIdentity={username:string|null;avatar:string|null};
export type IdentityPatch={username?:string|null;avatar?:string|null};
type State={token:string|null;value:ProfileIdentity|null;error:boolean};
const empty:State={token:null,value:null,error:false};
export function useProfileIdentity(token:string|null,active:boolean){
 const [state,setState]=useState<State>(empty);
 const serial=useRef(0),request=useRef<AbortController|null>(null),current=useRef(token),writing=useRef(false);
 current.current=token;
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
  writing.current=true;const n=++serial.current;request.current?.abort();const c=new AbortController();const timeout=window.setTimeout(()=>c.abort(),15000);
  try{const value=parseProfileIdentity(await api.profileIdentity(token,patch,c.signal));if(current.current!==token||n!==serial.current||c.signal.aborted)throw Error('profile changed');setState({token,value,error:false});return value}
  finally{clearTimeout(timeout);writing.current=false}
 }
 return {value:state.token===token?state.value:null,error:state.token===token&&state.error,pending:!!token&&state.token!==token,refresh,save};
}
export function ProfileIdentityEditor({name,identity,onClose,onSave}:{name:string;identity:ProfileIdentity|null;onClose:()=>void;onSave:(name:string,patch:IdentityPatch)=>Promise<void>}){
 const [draft,setDraft]=useState(name),[username,setUsername]=useState(identity?.username??''),[avatar,setAvatar]=useState(identity?.avatar??null),[source,setSource]=useState<HTMLImageElement|null>(null),[zoom,setZoom]=useState(1),[x,setX]=useState(.5),[y,setY]=useState(.5),[error,setError]=useState(''),[busy,setBusy]=useState(false),[decoding,setDecoding]=useState(false);
 const mounted=useRef(true),generation=useRef(0),saving=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;++generation.current}},[]);
 const valid=!username.trim()||!!normalizeUsername(username);
 function crop(img:HTMLImageElement,z:number,cx:number,cy:number){
  try{setAvatar(encodeAvatar(img,img.naturalWidth,img.naturalHeight,z,cx,cy));setError('')}catch{setError(trUi('Не удалось обработать фото'))}
 }
 async function pick(file:File|null){
  if(!file)return;
  const seq=++generation.current;setError('');
  if(file.size>20*1024*1024||!file.type.startsWith('image/')){setError(trUi('Выберите фото размером до 20 МБ'));return}
  setDecoding(true);const url=URL.createObjectURL(file);
  try{
   const img=new Image();img.src=url;await img.decode();
   if(!mounted.current||seq!==generation.current)return;
   if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>40_000_000)throw Error('dimensions');
   setSource(img);setZoom(1);setX(.5);setY(.5);crop(img,1,.5,.5);
  }catch{if(mounted.current&&seq===generation.current)setError(trUi('Не удалось обработать фото'))}
  finally{URL.revokeObjectURL(url);if(mounted.current&&seq===generation.current)setDecoding(false)}
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(saving.current||decoding||!draft.trim()||!valid)return;
  const patch:IdentityPatch={};
  if(identity){const value=normalizeUsername(username);if(value!==identity.username)patch.username=value;if(avatar!==identity.avatar)patch.avatar=avatar}
  saving.current=true;setBusy(true);setError('');
  try{await onSave(draft.trim(),patch);if(mounted.current)onClose()}
  catch(e){if(mounted.current)setError(e&&typeof e==='object'&&'status' in e&&e.status===409?trUi('Этот username уже занят'):trUi('Не удалось сохранить профиль. Повторите попытку.'))}
  finally{saving.current=false;if(mounted.current)setBusy(false)}
 }
 return <BottomSheet label={trUi('Редактировать профиль')} onClose={()=>{if(!saving.current)onClose()}} onSubmit={submit}>
  <h2>{trUi('Редактировать профиль')}</h2>
  {identity&&<div className="ds-identity-photo"><div className="avatar">{avatar?<img className="profile-avatar-photo" src={avatar} alt=""/>:<UserRound size={34}/>}</div><label className="ds-identity-file">{trUi('Выбрать фото')}<input type="file" accept="image/*" disabled={busy||decoding} aria-label={trUi('Выбрать фото')} onChange={e=>{void pick(e.target.files?.[0]??null);e.target.value=''}}/></label>{avatar&&<Button variant="secondary" disabled={busy||decoding} onClick={()=>{++generation.current;setSource(null);setAvatar(null);setError('')}}>{trUi('Удалить фото')}</Button>}</div>}
  {source&&<div className="ds-identity-crop"><label>{trUi('Масштаб фото')}<Slider aria-label={trUi('Масштаб фото')} min="1" max="5" step=".1" value={zoom} disabled={busy} onChange={e=>{const z=+e.target.value;setZoom(z);crop(source,z,x,y)}}/></label><label>{trUi('По горизонтали')}<Slider aria-label={trUi('По горизонтали')} min="0" max="1" step=".01" value={x} disabled={busy} onChange={e=>{const p=+e.target.value;setX(p);crop(source,zoom,p,y)}}/></label><label>{trUi('По вертикали')}<Slider aria-label={trUi('По вертикали')} min="0" max="1" step=".01" value={y} disabled={busy} onChange={e=>{const p=+e.target.value;setY(p);crop(source,zoom,x,p)}}/></label></div>}
  <label className="ds-profile-name-label">{trUi('Имя')}<input className="name-input" value={draft} maxLength={60} required disabled={busy} onChange={e=>setDraft(e.target.value)}/></label>
  {identity?<label className="ds-profile-name-label">Username<input className="name-input" aria-label="Username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="@username" value={username} maxLength={33} disabled={busy} aria-invalid={!valid} onChange={e=>{setUsername(e.target.value);setError('')}}/><span className="metadata">{trUi('5–32 латинских букв, цифр или знаков подчёркивания')}</span></label>:<p className="metadata">{trUi('Фото и username пока недоступны. Имя можно изменить.')}</p>}
  {error&&<p role="alert" className="metadata">{error}</p>}
  <Button variant="primary" type="submit" disabled={!draft.trim()||!valid||busy||decoding} busy={busy}>{trUi('Сохранить')}</Button>
  <Button variant="secondary" disabled={busy} onClick={onClose}>{trUi('Отмена')}</Button>
 </BottomSheet>
}
