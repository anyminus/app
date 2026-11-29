import type {ReactNode} from 'react';
export function SettingsGroup({title,children}:{title:string;children:ReactNode}){
 return <section className="ds-settings-group"><h2 className="ds-section-label">{title}</h2><div className="ds-settings-surface">{children}</div></section>
}
export function NavigationItem({active,label,icon,onClick}:{active:boolean;label:string;icon:ReactNode;onClick:()=>void}){
 return <button type="button" className={active?'active':''} aria-current={active?'page':undefined} onClick={onClick}><span className="ds-nav-indicator" aria-hidden="true">{icon}</span><span className="ds-nav-label">{label}</span></button>
}
