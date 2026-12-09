import {useInterfaceTemplateId,resolveInterfaceView} from './interface-templates/selection';
import {renderDefaultPlaylistManager} from './interface-templates/default/PlaylistManagerView';
import {keepTitleWords} from './titleTypography.mjs';
import {t as trUi} from './i18n.mjs';
import {useEffect,useState} from 'react';
import type {Dispatch,SetStateAction,ReactNode} from 'react';
import {Fragment} from 'react';
import {ArrowLeft,Check,ChevronRight,EyeOff,ListMusic,Plus,Search,Trash2,X,Pencil} from 'lucide-react';
import {Artwork,IconButton,type Track} from './components';
import {Button,ScreenHeader,BottomSheet,EmptyState,TrackSkeleton,ErrorState,TrackRowLayout,SearchField,PlaylistSummary} from './design-system';
import {useCatalog,coverFor,type LiveTrack} from './catalog';
import {addPlaylist,renamePlaylist,deletePlaylist,addTrack,removeTrack,normalizeName,movePlaylistTrack} from './playlists.mjs';
import {SortableTrackList} from './SortableTrackList';
export type Playlist={id:string;name:string;trackIds:string[]};
type Props={tracks:Track[];renderMissing:(id:string)=>ReactNode;remember:(items:LiveTrack[])=>void;playlists:Playlist[];setPlaylists:Dispatch<SetStateAction<Playlist[]>>;playlistId:string|null;nativeBack?:boolean;navigate:(page:string,id?:string)=>void;onHide:()=>void;notify:(message:string)=>void};
function usePlaylistManagerController({tracks,renderMissing,remember,playlists,setPlaylists,playlistId,nativeBack=false,navigate,onHide,notify}:Props){
 const playlist=playlists.find(p=>p.id===playlistId);
 const [query,setQuery]=useState('');const [searching,setSearching]=useState(false);const result=useCatalog(searching?query:'');useEffect(()=>{if(result.items.length)remember(result.items)},[result.items,remember]);const found=result.items.map(t=>({id:t.providerTrackId,title:t.title,artist:t.artist,artistId:t.artist,durationSeconds:(t.durationMs??0)/1000,ready:!!t.pairOperationId,genre:'',color:'#7961bd',artworkUrl:coverFor(t.providerTrackId,t.coverUrl)}));
 const [editing,setEditing]=useState<'create'|'rename'|null>(null);const [name,setName]=useState('');
 const [deleting,setDeleting]=useState<Playlist|null>(null);
 const [removing,setRemoving]=useState(false);
 function save(){const clean=normalizeName(name);if(!clean)return;if(editing==='create'){const id=crypto.randomUUID();setPlaylists(old=>addPlaylist(old,id,clean));setEditing(null);navigate('playlist',id);notify(trUi('Плейлист создан'));}else if(playlist){setPlaylists(old=>renamePlaylist(old,playlist.id,clean));setEditing(null);notify(trUi('Название сохранено'));}}
 function remove(){if(!deleting)return;setPlaylists(old=>deletePlaylist(old,deleting.id));if(playlistId===deleting.id)navigate('playlists');setDeleting(null);notify(trUi('Плейлист удалён'));}
 const addSong=(id:string)=>{if(playlist){setPlaylists(old=>addTrack(old,playlist.id,id));notify(trUi('Песня добавлена'));}};
 const removeSong=(id:string)=>{if(playlist){setPlaylists(old=>removeTrack(old,playlist.id,id));notify(trUi('Песня удалена из плейлиста'));}};
 const removeMissingSong=(id:string)=>{if(playlist)setPlaylists(old=>removeTrack(old,playlist.id,id))};
 const moveSong=(from:number,to:number)=>{if(playlist)setPlaylists(old=>movePlaylistTrack(old,playlist.id,from,to))};
 return {addSong,removeSong,removeMissingSong,moveSong,playlist,tracks,renderMissing,playlists,setPlaylists,playlistId,nativeBack,navigate,onHide,notify,query,setQuery,searching,setSearching,result,found,editing,setEditing,name,setName,deleting,setDeleting,removing,setRemoving,save,remove};
}
export type PlaylistManagerViewModel=ReturnType<typeof usePlaylistManagerController>;
export function PlaylistManager(props:Parameters<typeof usePlaylistManagerController>[0]){
 const templateId=useInterfaceTemplateId();const model=usePlaylistManagerController(props);
 return resolveInterfaceView(templateId,{default:renderDefaultPlaylistManager})(model);
}
