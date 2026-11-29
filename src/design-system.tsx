import {useLayoutEffect,useRef} from 'react';
import type {ComponentPropsWithoutRef,FormEventHandler,KeyboardEvent,ReactNode,Ref} from 'react';
import {Search,X} from 'lucide-react';
export function SettingsGroup({title,children}:{title:string;children:ReactNode}){
 return <section className="ds-settings-group"><h2 className="ds-section-label">{title}</h2><div className="ds-settings-surface">{children}</div></section>
}
export function NavigationItem({active,label,icon,onClick}:{active:boolean;label:string;icon:ReactNode;onClick:()=>void}){
 return <button type="button" className={active?'active':''} aria-current={active?'page':undefined} onClick={onClick}><span className="ds-nav-indicator" aria-hidden="true">{icon}</span><span className="ds-nav-label">{label}</span></button>
}

type ButtonProps=ComponentPropsWithoutRef<'button'>&{variant?:'primary'|'secondary';busy?:boolean};
export function Button({variant='primary',busy=false,disabled,type='button',className='',children,...props}:ButtonProps){
 return <button {...props} type={type} className={variant+(className?' '+className:'')} disabled={disabled||busy} aria-busy={busy||undefined}>{children}</button>
}
type IconButtonProps=Omit<ComponentPropsWithoutRef<'button'>,'aria-label'>&{label:string;active?:boolean};
export function IconButton({label,active,type='button',className='',children,...props}:IconButtonProps){
 return <button {...props} type={type} className={'icon-button'+(active?' active':'')+(className?' '+className:'')} aria-label={label} title={label} aria-pressed={active}>{children}</button>
}
export function ScreenHeader({title,leading,trailing}:{title:string;leading?:ReactNode;trailing?:ReactNode}){
 return <header className="screen-header">{leading??<span className="header-space" aria-hidden="true"/>}<strong>{title}</strong>{trailing??<span className="header-space" aria-hidden="true"/>}</header>
}
export function SearchField({inputRef,label,placeholder,value,onChange,onClear,clearLabel,maxLength=200}:{inputRef?:Ref<HTMLInputElement>;label:string;placeholder:string;value:string;onChange:(value:string)=>void;onClear:()=>void;clearLabel:string;maxLength?:number}){
 return <div className="search-field ds-search-field"><Search size={22} aria-hidden="true"/><input ref={inputRef} aria-label={label} placeholder={placeholder} value={value} maxLength={maxLength} onChange={e=>onChange(e.target.value)}/>{value&&<IconButton label={clearLabel} onClick={onClear}><X aria-hidden="true"/></IconButton>}</div>
}

type NativeInputProps=Omit<ComponentPropsWithoutRef<'input'>,'type'>;
export function Switch({className='',...props}:NativeInputProps){
 return <input {...props} type="checkbox" className={'settings-switch'+(className?' '+className:'')}/>
}
export function Slider({className='',...props}:NativeInputProps){
 return <input {...props} type="range" className={'ds-slider'+(className?' '+className:'')}/>
}
export function SettingsRow({children,className='',...props}:ComponentPropsWithoutRef<'label'>){
 return <label {...props} className={'setting-row'+(className?' '+className:'')}>{children}</label>
}
export function BottomSheet({label,onClose,children,role='dialog',onSubmit}:{label:string;onClose:()=>void;children:ReactNode;role?:'dialog'|'alertdialog';onSubmit?:FormEventHandler<HTMLFormElement>}){
 const root=useRef<HTMLDivElement>(null);
 const opener=useRef(typeof document!=='undefined'?document.activeElement:null);
 useLayoutEffect(()=>{
  const panel=root.current?.querySelector<HTMLElement>('.share-sheet');
  if(panel&&!panel.contains(document.activeElement))panel.focus({preventScroll:true});
  return()=>{const previous=opener.current;if(previous instanceof HTMLElement&&previous.isConnected&&!panel?.contains(previous))previous.focus({preventScroll:true})};
 },[]);
 function keyboard(e:KeyboardEvent){
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();return}
  if(e.key!=='Tab')return;
  const panel=root.current?.querySelector<HTMLElement>('.share-sheet');if(!panel)return;
  const items=Array.from(panel.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex]:not([tabindex="-1"])')).filter(el=>el.tabIndex>=0&&el.getClientRects().length>0);
  if(!items.length){e.preventDefault();return}
  const first=items[0],last=items[items.length-1],current=document.activeElement;
  if(e.shiftKey&&(current===first||current===panel)){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&current===last){e.preventDefault();first.focus()}
 }
 const common={className:'share-sheet ds-bottom-sheet',role,'aria-modal':true as const,'aria-label':label,tabIndex:-1,onKeyDown:keyboard};
 const content=<><div className="sheet-handle" aria-hidden="true"/>{children}</>;
 return <div ref={root} className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)onClose()}}>{onSubmit?<form {...common} onSubmit={onSubmit}>{content}</form>:<section {...common}>{content}</section>}</div>
}
