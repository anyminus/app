import type {Meta,StoryObj} from '@storybook/react';
import {SettingsGroup,NavigationItem,Button,IconButton,ScreenHeader,SearchField} from '../src/design-system';
import {House,Search,Heart,UserRound,ArrowLeft,Share2} from 'lucide-react';
const meta={title:'Design System/Settings and navigation',component:SettingsGroup,decorators:[Story=><div className="app dark" style={{width:360,minHeight:0,padding:16}}><Story/></div>]} satisfies Meta<typeof SettingsGroup>;
export default meta;
export const Settings:StoryObj<typeof meta>={args:{title:'Appearance',children:<><label className="setting-row"><span>Artwork background</span><input type="checkbox" className="settings-switch" defaultChecked/></label><label className="setting-row"><span>Remember preferences</span><input type="checkbox" className="settings-switch"/></label><button className="setting-row">Theme</button></>}};
export const Light:StoryObj<typeof meta>={...Settings,decorators:[Story=><div className="app light" style={{minHeight:0,padding:12}}><Story/></div>]};
export const Navigation:StoryObj<typeof meta>={args:{title:'Navigation',children:<nav className="tab-bar" style={{position:'static',transform:'none',width:'100%'}}>{[House,Search,Heart,UserRound].map((Icon,i)=><NavigationItem key={i} label={['Home','Search','Favorites','Profile'][i]} icon={<Icon size={20}/>} active={i===1} onClick={()=>{}}/>)}</nav>}};

export const NavigationLight:StoryObj<typeof meta>={...Navigation,decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};

export const Controls:StoryObj<typeof meta>={args:{title:'Controls',children:<div style={{display:'grid',gap:12,padding:12}}><Button>Primary action</Button><Button variant="secondary">Secondary action</Button><Button disabled>Disabled</Button><Button busy>Loading…</Button><div style={{display:'flex',gap:8}}><IconButton label="Add favorite" active={false}><Heart/></IconButton><IconButton label="Remove favorite" active><Heart fill="currentColor"/></IconButton><IconButton label="Share"><Share2/></IconButton><IconButton label="Disabled" disabled><Share2/></IconButton></div><ScreenHeader title="Screen title" leading={<IconButton label="Back"><ArrowLeft/></IconButton>}/><SearchField label="Search song" placeholder="Song or artist" value="AnyMinus" clearLabel="Clear" onChange={()=>{}} onClear={()=>{}}/></div>}};
export const ControlsLight:StoryObj<typeof meta>={...Controls,decorators:[Story=><div className="app light" style={{width:320,minHeight:0,padding:12}}><Story/></div>]};
