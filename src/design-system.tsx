import type {ComponentPropsWithoutRef,ReactNode,Ref} from 'react';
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
