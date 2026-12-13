import {keepTitleWords,keepUiWords} from '../../../titleTypography.mjs';
import appIconUrl from '../../../brand/app-icon-v1.3.svg';
import {tryOpenExternalInMiniApp} from '../../../miniAppLinks.mjs';
import {Children,isValidElement,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useNavigationGlass} from '../../../navigationGlass';
import {LiquidSurface,useLiquidGlassHost} from '../../liquid/LiquidSurface';
import {useSwipeDismiss} from '../../../swipeDismiss';
import type {ComponentPropsWithoutRef,CSSProperties,FormEventHandler,KeyboardEvent,ReactNode,Ref} from 'react';
import {Search,X,LoaderCircle,Check,UserRound,ChevronRight,ExternalLink,Instagram,Music2,Pencil} from 'lucide-react';
export function SettingsGroup({title,children}:{title:string;children:ReactNode}){
 const glass=useLiquidGlassHost();
 return <section className="ds-settings-group"><h2 className="ds-section-label">{keepUiWords(title)}</h2><div className="ds-settings-surface" {...glass}><LiquidSurface material="clear"/>{children}</div></section>
}
type NavigationItemProps={active:boolean;label:string;icon:ReactNode;onClick:()=>void};
export function NavigationBar({activeIndex,count,children,style,className='',...props}:ComponentPropsWithoutRef<'nav'>&{activeIndex:number;count:number}){
 const {nav,pill,fill,glass,glyphs}=useNavigationGlass(activeIndex,count);
 const liquid=useLiquidGlassHost();
 return <nav {...props} {...liquid} ref={nav} data-no-edge-back className={'tab-bar ds-sliding-nav'+(count===5?' five-tabs':'')+(className?' '+className:'')} style={{...style,'--ds-nav-index':Math.max(0,activeIndex),'--ds-nav-count':count} as CSSProperties}><LiquidSurface material="clear"/>{activeIndex>=0&&<><span ref={pill} className="ds-nav-highlight" aria-hidden="true"><span ref={fill} className="ds-nav-highlight-fill"/></span><span ref={glass} className="ds-nav-glass" aria-hidden="true"/><span ref={glyphs} className="ds-nav-glass-glyphs" aria-hidden="true">{Children.toArray(children).map((child,i)=>isValidElement<NavigationItemProps>(child)&&child.type===NavigationItem?<span key={i} data-lens-glyph="true" className="ds-nav-glass-glyph">{child.props.icon}</span>:null)}</span></>}{children}</nav>
}
export function NavigationItem({active,label,icon,onClick}:NavigationItemProps){
 return <button type="button" className={active?'active':''} aria-current={active?'page':undefined} onClick={onClick}><span className="ds-nav-indicator" aria-hidden="true">{icon}</span><span className="ds-nav-label">{keepUiWords(label)}</span></button>
}

type ButtonProps=ComponentPropsWithoutRef<'button'>&{variant?:'primary'|'secondary'|'danger';busy?:boolean};
export function Button({variant='primary',busy=false,disabled,type='button',className='',children,...props}:ButtonProps){
 const glass=useLiquidGlassHost();
 return <button {...props} {...glass} type={type} className={(variant==='danger'?'danger-button':variant)+(className?' '+className:'')} disabled={disabled||busy} aria-busy={busy||undefined}><LiquidSurface interactive/>{children}</button>
}
type IconButtonProps=Omit<ComponentPropsWithoutRef<'button'>,'aria-label'>&{label:string;active?:boolean;liquidGlass?:boolean};
export function IconButton({label,active,type='button',className='',children,liquidGlass=true,...props}:IconButtonProps){
 const glass=useLiquidGlassHost();
 return <button {...props} {...(liquidGlass?glass:{})} type={type} className={'icon-button'+(active?' active':'')+(className?' '+className:'')} aria-label={label} title={label} aria-pressed={active}>{liquidGlass&&<LiquidSurface interactive/>}{children}</button>
}
export function ScreenHeader({title,leading,trailing,primary=false}:{title:string;leading?:ReactNode;trailing?:ReactNode;primary?:boolean}){
 if(primary&&!leading&&!trailing)return <h1 className="ds-settings-title">{keepUiWords(title)}</h1>;
 return <header className="screen-header">{leading??<span className="header-space" aria-hidden="true"/>}{title&&(primary?<h1 className="ds-page-header-title">{keepUiWords(title)}</h1>:<strong>{keepUiWords(title)}</strong>)}{trailing??<span className="header-space" aria-hidden="true"/>}</header>
}
export function SearchField({inputRef,label,placeholder,value,onChange,onClear,clearLabel,maxLength=200,autoFocus=false}:{inputRef?:Ref<HTMLInputElement>;label:string;placeholder:string;value:string;onChange:(value:string)=>void;onClear:()=>void;clearLabel:string;maxLength?:number;autoFocus?:boolean}){
 const glass=useLiquidGlassHost();
 return <div className="search-field ds-search-field" data-am-search {...glass}><LiquidSurface material="clear"/><Search size={22} aria-hidden="true"/><input ref={inputRef} autoFocus={autoFocus} aria-label={label} placeholder={placeholder} value={value} maxLength={maxLength} onChange={e=>onChange(e.target.value)}/>{value&&<IconButton label={clearLabel} onClick={onClear}><X aria-hidden="true"/></IconButton>}</div>
}

type NativeInputProps=Omit<ComponentPropsWithoutRef<'input'>,'type'>;
export function Switch({className='',...props}:NativeInputProps){
 return <input {...props} type="checkbox" className={'settings-switch'+(className?' '+className:'')}/>
}
// Read the browser-sanitized range value (including step rounding). The fill
// is presentation only: never change the native value or invoke feature logic.
function syncSliderFill(input:HTMLInputElement){
 const min=input.min===''?0:Number(input.min),max=input.max===''?100:Number(input.max);
 const value=input.valueAsNumber;
 const fraction=Number.isFinite(min)&&Number.isFinite(max)&&Number.isFinite(value)&&max>min?Math.max(0,Math.min(1,(value-min)/(max-min))):0;
 input.style.setProperty('--am-slider-fraction',String(fraction));
}
export function Slider({className='',onInput,value,...props}:NativeInputProps){
 const input=useRef<HTMLInputElement>(null);
 // Also handles programmatic/controlled changes and updated duration bounds.
 useLayoutEffect(()=>{if(input.current)syncSliderFill(input.current)});
 return <input {...props} ref={input} value={value} type="range" className={'ds-slider'+(className?' '+className:'')} onInput={e=>{if(value==null)syncSliderFill(e.currentTarget);onInput?.(e)}}/>
}
export function SettingsRow({children,className='',...props}:ComponentPropsWithoutRef<'label'>){
 return <label {...props} className={'setting-row'+(className?' '+className:'')}>{children}</label>
}
export function BottomSheet({label,onClose,children,role='dialog',onSubmit,dismissLabel}:{label:string;onClose:()=>void;children:ReactNode;role?:'dialog'|'alertdialog';onSubmit?:FormEventHandler<HTMLFormElement>;dismissLabel?:string}){
 const glass=useLiquidGlassHost();
 const swipe=useSwipeDismiss('down',dismissLabel?onClose:undefined);
 const root=useRef<HTMLDivElement>(null);
 const opener=useRef(typeof document!=='undefined'?document.activeElement:null);
 useLayoutEffect(()=>{
  const panel=root.current?.querySelector<HTMLElement>('.share-sheet');
  if(panel&&!panel.contains(document.activeElement))panel.focus({preventScroll:true});
  return()=>{const previous=opener.current;if(previous instanceof HTMLElement&&previous.isConnected&&!panel?.contains(previous))previous.focus({preventScroll:true})};
 },[]);
 useLayoutEffect(()=>{if(dismissLabel)root.current?.querySelector<HTMLButtonElement>('.ds-dismiss-handle')?.focus({preventScroll:true})},[dismissLabel]);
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
 const common={...glass,'data-am-sheet':true,className:'share-sheet ds-bottom-sheet'+(dismissLabel?' ds-swipe-dismiss':''),role,'aria-modal':true as const,'aria-label':label,tabIndex:-1,onKeyDown:keyboard,...swipe};
 const content=<><LiquidSurface material="clear"/>{dismissLabel?<DismissHandle label={dismissLabel} onDismiss={onClose}/>:<div className="sheet-handle" aria-hidden="true"/>}{children}</>;
 return <div ref={root} className="modal-backdrop" data-am-edge-block onClick={e=>{if(e.target===e.currentTarget)onClose()}}>{onSubmit?<form {...common} onSubmit={onSubmit}>{content}</form>:<section {...common}>{content}</section>}</div>
}

// Feature owners retain showModal/close timing and media/focus cleanup; this
// primitive standardizes native top-layer dismissal and accessible naming.
type NativeDialogProps=Omit<ComponentPropsWithoutRef<'dialog'>,'onCancel'|'onClick'|'aria-label'>&{dialogRef:Ref<HTMLDialogElement>;label:string;onDismiss:()=>void};
export function NativeDialog({dialogRef,label,onDismiss,children,...props}:NativeDialogProps){
 const glass=useLiquidGlassHost();
 return <dialog {...props} {...glass} ref={dialogRef} aria-label={label} onCancel={e=>{e.preventDefault();onDismiss()}} onClick={e=>{if(e.target===e.currentTarget)onDismiss()}}><LiquidSurface/>{children}</dialog>;
}

type StepperPanelProps={label:string;title:string;value:ReactNode;valueLabel:string;minusLabel:string;plusLabel:string;minusDisabled?:boolean;plusDisabled?:boolean;onMinus:()=>void;onPlus:()=>void;className?:string};
export function StepperPanel({label,title,value,valueLabel,minusLabel,plusLabel,minusDisabled,plusDisabled,onMinus,onPlus,className=''}:StepperPanelProps){
 const glass=useLiquidGlassHost();
 return <section {...glass} className={'karaoke-pitch ds-stepper'+(className?' '+className:'')} aria-label={label}><LiquidSurface material="clear"/><div className="mixer-title">{keepUiWords(title)}</div><output aria-label={valueLabel}>{value}</output><div className="pitch-buttons"><button type="button" aria-label={minusLabel} disabled={minusDisabled} onClick={onMinus}>−</button><button type="button" aria-label={plusLabel} disabled={plusDisabled} onClick={onPlus}>+</button></div></section>
}
type CaptureActionProps=ComponentPropsWithoutRef<'button'>&{record?:boolean};
export function CaptureAction({record=false,type='button',className='',children,...props}:CaptureActionProps){
 return <button {...props} type={type} className={'ds-capture-action'+(record?' video-karaoke-start':'')+(className?' '+className:'')}>{children}</button>
}
export function RecordingBadge({startedAt}:{startedAt?:number}={}){
 const elapsed=()=>startedAt===undefined?0:Math.max(0,Math.floor((performance.now()-startedAt)/1000));
 const [seconds,setSeconds]=useState(elapsed);
 useEffect(()=>{
  if(startedAt===undefined)return;
  const update=()=>setSeconds(elapsed());update();
  const interval=window.setInterval(update,200);
  document.addEventListener('visibilitychange',update);
  return()=>{window.clearInterval(interval);document.removeEventListener('visibilitychange',update)};
 },[startedAt]);
 return <span className="video-karaoke-rec ds-recording-badge" role="timer" aria-live="off">REC {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</span>
}
export function DialogHeading({title,closeLabel,onClose}:{title:string;closeLabel:string;onClose:()=>void}){
 return <div className="video-sync-heading ds-dialog-heading"><strong>{keepUiWords(title)}</strong><button type="button" aria-label={closeLabel} onClick={onClose}><X size={15} aria-hidden="true"/></button></div>
}

export function LoadingState({children,inline=false}:{children:ReactNode;inline?:boolean}){
 return <p role="status" className={'metadata ds-loading'+(inline?' ds-feedback-inline':'')}><LoaderCircle size={16} aria-hidden="true"/><span>{typeof children==='string'?keepUiWords(children):children}</span></p>
}
export function ErrorState({children,inline=false,className=''}:{children:ReactNode;inline?:boolean;className?:string}){
 return <p role="alert" className={'live-error ds-error'+(inline?' ds-feedback-inline':'')+(className?' '+className:'')}>{typeof children==='string'?keepUiWords(children):children}</p>
}
export function EmptyState({icon,title,children,action,compact=false}:{icon?:ReactNode;title?:string;children?:ReactNode;action?:ReactNode;compact?:boolean}){
 if(compact)return <p className="metadata ds-empty-inline">{typeof children==='string'?keepUiWords(children):children}</p>;
 return <div className="empty ds-empty">{icon}{title&&<h2>{keepUiWords(title)}</h2>}{children&&<p>{typeof children==='string'?keepUiWords(children):children}</p>}{action}</div>
}
function DismissHandle({label,onDismiss}:{label:string;onDismiss:()=>void}){
 return <button type="button" className="ds-dismiss-handle" aria-label={label} onClick={onDismiss}/>;
}
export function Notice({kind,label,icon,children,dismiss}:{kind:'release'|'karaoke-ready'|'lyrics';label?:string;icon:ReactNode;children:ReactNode;dismiss?:{label:string;onDismiss:()=>void}}){
 const glass=useLiquidGlassHost();
 const swipe=useSwipeDismiss('up',dismiss?.onDismiss);
 return <aside className={kind+'-notification ds-notice'+(dismiss?' ds-swipe-dismiss':'')} aria-label={label} role={kind==='lyrics'?'status':undefined} data-no-edge-back={dismiss?true:undefined} {...swipe} {...glass}><LiquidSurface material="clear"/>{icon}{children}{dismiss&&<DismissHandle {...dismiss}/>}</aside>
}
export function Toast({children}:{children:ReactNode}){
 const glass=useLiquidGlassHost();
 return <div className="toast ds-toast" role="status" {...glass}><LiquidSurface material="clear"/><Check size={18} aria-hidden="true"/><span>{typeof children==='string'?keepUiWords(children):children}</span></div>
}

export function TrackRowLayout({variant='catalog',artwork,children,actions}:{variant?:'catalog'|'playlist';artwork:ReactNode;children:ReactNode;actions:ReactNode}){
 return <article className={(variant==='catalog'?'track-row':'playlist-track')+' ds-track-row'}>{artwork}<div className="track-info">{children}</div>{actions}</article>
}
export function ArtistCard({name,subtitle,label,portrait,onClick,variant='row'}:{name:string;subtitle:string;label:string;portrait?:ReactNode;onClick:()=>void;variant?:'row'|'compact'}){
 const glass=useLiquidGlassHost();
 return <button {...glass} type="button" className={'search-artist-result ds-artist-card'+(variant==='compact'?' ds-artist-card-compact':'')} aria-label={label} title={variant==='compact'?name:undefined} onClick={onClick}><LiquidSurface material="tinted" interactive/><span className="search-artist-icon" aria-hidden="true"><UserRound size={25} strokeWidth={1.7}/>{portrait}</span><span className="search-artist-info"><strong>{keepTitleWords(name)}</strong>{variant==='row'&&<small>{keepUiWords(subtitle)}</small>}</span>{variant==='row'&&<ChevronRight size={20} aria-hidden="true"/>}</button>
}
export function ArtistRail({label,children}:{label:string;children:ReactNode}){
 return <section className="ds-artist-rail" aria-label={label}><h2 className="ds-section-label">{keepUiWords(label)}</h2><div className="ds-artist-rail-scroll" data-no-edge-back>{children}</div></section>
}
export function TrackSkeleton({label,count=4}:{label:string;count?:number}){
 return <div className="ds-track-skeleton" role="status"><span className="ds-skeleton-label">{keepUiWords(label)}</span><div aria-hidden="true">{Array.from({length:Math.min(6,Math.max(1,count))},(_,i)=><div className="ds-skeleton-row" key={i}><span className="ds-skeleton-art"/><span className="ds-skeleton-copy"><i/><i/></span><span className="ds-skeleton-action"/><span className="ds-skeleton-action"/></div>)}</div></div>
}

export function SettingsDisclosure({title,heading,children,className='',group,initiallyOpen=false}:{title:string;heading?:ReactNode;children:ReactNode;className?:string;group?:string;initiallyOpen?:boolean}){
 const [open,setOpen]=useState(initiallyOpen);
 return <details className={'ds-settings-disclosure'+(className?' '+className:'')} data-settings-group={group} open={initiallyOpen?open:undefined} onToggle={initiallyOpen?e=>setOpen(e.currentTarget.open):undefined}><summary aria-label={title}>{heading??<span>{keepUiWords(title)}</span>}</summary>{children}</details>
}

export function SettingsLink({icon,label,value,count,onClick}:{icon:ReactNode;label:string;value?:string;count?:number;onClick:()=>void}){
 return <button type="button" className="setting-row ds-settings-link" aria-label={label} aria-description={[value,count===undefined?undefined:String(count)].filter(Boolean).join(", ")||undefined} onClick={onClick}><span className="ds-settings-icon" aria-hidden="true">{icon}</span><span className="ds-settings-copy">{keepUiWords(label)}</span>{value&&<span className="ds-settings-value" aria-hidden="true">{value}</span>}{count!==undefined&&<span className="ds-settings-count" aria-hidden="true">{count}</span>}<ChevronRight size={18} aria-hidden="true"/></button>
}
export function ProfileSummary({avatar,name,username,status,statusVisuallyHidden=false,children,stats,editAction}:{avatar:ReactNode;name:string;username?:string|null;status:string;statusVisuallyHidden?:boolean;children?:ReactNode;editAction?:{label:string;onClick:()=>void;disabled?:boolean};stats:{label:string;value:number;icon:ReactNode;onClick?:()=>void;actionLabel?:string}[]}){
 const glass=useLiquidGlassHost();
 return <section className="ds-profile-summary" {...glass}><LiquidSurface material="clear"/><div className="profile-card">{avatar}<div className="ds-profile-identity"><h2>{name}</h2>{username&&<p className="ds-profile-username">@{username}</p>}<span className={statusVisuallyHidden?"ds-visually-hidden":"metadata"}>{keepUiWords(status)}</span>{editAction&&<button type="button" className="ds-profile-edit-link" disabled={editAction.disabled} onClick={editAction.onClick}><Pencil size={16} aria-hidden="true"/><span>{editAction.label}</span></button>}</div></div>{children&&<div className="ds-profile-account">{children}</div>}<div className="stats">{stats.map(s=>{const content=<><span className="ds-stat-icon" aria-hidden="true">{s.icon}</span><strong>{s.value}</strong><span>{s.label}</span></>;return s.onClick?<button type="button" className="ds-stat-action" aria-label={s.actionLabel??s.label} key={s.label} onClick={s.onClick}>{content}</button>:<div key={s.label}>{content}</div>})}</div></section>
}
export function PlaylistSummary({title,subtitle,icon,eyebrow,action}:{title:string;subtitle?:string;icon:ReactNode;eyebrow?:string;action?:ReactNode}){
 const glass=useLiquidGlassHost();
 return <div className="playlist-detail ds-playlist-summary" {...glass}><LiquidSurface material="clear"/><div className="playlist-cover big" aria-hidden="true">{icon}</div><div className="ds-playlist-summary-copy">{eyebrow&&<div className="eyebrow">{eyebrow}</div>}<h1>{keepUiWords(title)}</h1>{subtitle&&<p className="metadata">{keepUiWords(subtitle)}</p>}</div>{action}</div>
}

/** Public documentation link: native anchor preserves normal browser navigation. */
export function SettingsExternalLink({icon,label,href,telegramMode='browser'}:{icon:ReactNode;label:string;href:string;telegramMode?:'mini'|'browser'|'checking'}){
 return <a className="setting-row ds-settings-link ds-settings-external-link" href={href} target="_blank" rel="noopener noreferrer" onClick={e=>{if(e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&tryOpenExternalInMiniApp(href,telegramMode))e.preventDefault()}}><span className="ds-settings-icon" aria-hidden="true">{icon}</span><span className="ds-settings-copy">{keepUiWords(label)}</span><ExternalLink size={18} aria-hidden="true"/></a>
}

export type SocialPlatform='Instagram'|'TikTok';
export function SocialPublishActions({label,instagramLabel,tiktokLabel,disabled,onPublish}:{label:string;instagramLabel:string;tiktokLabel:string;disabled?:boolean;onPublish:(platform:SocialPlatform)=>void}){
 return <div className="ds-social-publish" role="group" aria-label={label}><Button variant="secondary" disabled={disabled} aria-label={instagramLabel} onClick={()=>onPublish('Instagram')}><Instagram size={17} aria-hidden="true"/>Instagram</Button><Button variant="secondary" disabled={disabled} aria-label={tiktokLabel} onClick={()=>onPublish('TikTok')}><Music2 size={17} aria-hidden="true"/>TikTok</Button></div>
}

/** Official app identity; decorative beside the wordmark, not a functional control. */
export function AppBrandIcon({size=28}:{size?:number}){return <img src={appIconUrl} width={size} height={size} alt="" aria-hidden="true" className="ds-app-brand-icon" style={{display:'block',flexShrink:0,borderRadius:size*.22}}/>;}

/** Separate from lyric font size. Native select retains keyboard/screen-reader semantics. */
export function TextScaleSetting({value,onChange,label}:{value:number;onChange:(value:number)=>void;label:string}){
 return <SettingsRow className="ds-text-scale-setting"><span>{keepUiWords(label)}</span><select aria-label={label} value={value} onChange={e=>onChange(Number(e.target.value))}>{[100,125,150,200].map(n=><option key={n} value={n}>{n}%</option>)}</select></SettingsRow>
}
