import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Eye, EyeOff, Trash2 } from 'lucide-react';
import {SortableTrackList} from './SortableTrackList';
import {moveItem} from './order.mjs';
import { Button } from './design-system';
import { CollectionArtwork } from './CollectionArtwork';
import {
  changePublishedPlaylists, changeSharedPlaylist, featuredPlaylistId, fetchPublishedManagement, fetchPublishedPlaylists, publicPlaylistUuid, reorderPublishedPlaylists,
  type CollectionAudience, type ManagedPublishedPlaylist, type PlaylistRequest, type PublishedManagement, type PublishedPlaylist,
} from './publishedPlaylists.mjs';

export const publicPlaylistLabels = {
  title: 'Публичные плейлисты',
  adminTitle: 'Подборки на главной',
  visible: 'На главной',
  hidden: 'Скрыта с главной',
  hide: 'Скрыть с главной',
  show: 'Вернуть на главную',
  delete: 'Удалить из подборок',
  empty: 'Нет опубликованных плейлистов',
  loading: 'Загрузка…',
  publish: 'Опубликовать для всех',
  published: 'Опубликовано',
  cancel: 'Отмена',
  retry: 'Обновить список',
  unavailable: 'Не удалось загрузить список.',
  denied: 'У вас больше нет доступа к управлению плейлистами.',
  conflict: 'Другой администратор обновил список. Проверьте его и подтвердите действие заново.',
  notConfirmed: 'Не удалось подтвердить результат. Проверьте обновлённый список перед повтором.',
  saved: 'Список обновлён.',
  reorder: 'Изменить порядок',
  saveOrder: 'Сохранить порядок',
  moveUp: 'Переместить выше',
  moveDown: 'Переместить ниже',
  audience: 'Аудитория подборок',
  ru: 'Русские',
  international: 'Иностранные',
  capacity: 'Список публичных плейлистов заполнен.',
  noReady: 'В этом плейлисте пока нет готовых караоке.',
  confirmPublish: (title: string, count: number) =>
    `«${title}» (${count} песен) появится на главной у всех. Никому в избранное он не добавится.`,
  confirmDelete: (title: string) => `«${title}» исчезнет из подборок, а ссылка перестанет открываться. Личный плейлист останется.`,
};

type Labels = typeof publicPlaylistLabels;
type OwnPlaylist = { id: string; title: string; count: number };
type PublicationChoice = {action:'publish';id:string;title:string;count:number} | {action:'delete';id:string;title:string};
type PublicationOperation = PublicationChoice | {action:'set-visibility';id:string;title:string;visible:boolean}
  | {action:'reorder';ids:string[]} | {action:'set-audience';id:string;title:string;audience:CollectionAudience};
type Notice = 'conflict' | 'notConfirmed' | 'saved' | 'capacity' | 'noReady' | null;
type ManagementState = PublishedManagement | { status: 'loading' | 'error' };

type AdminProps = {
  /** Non-secret account/session identity, only after the current server-verified full-admin check. */
  verifiedAdminScope: string | null;
  /** Existing authenticated fetch, resolving paths against the backend origin. Must not retry POST. */
  request: PlaylistRequest;
  /** Pass only for a server-synced playlist owned by this account; server verifies independently. */
  ownPlaylist?: OwnPlaylist;
  /** Profile management renders the shared list; local details should set this false. */
  showSharedList?: boolean;
  onOpen?: (item: PublishedPlaylist) => void;
  labels?: Labels;
};

export function PublicPlaylistManagement(props: AdminProps) {
  if (!props.verifiedAdminScope) return null;
  // Close confirmations and clear state when the account or the owned playlist changes.
  return <ScopedManagement key={JSON.stringify([props.verifiedAdminScope, props.ownPlaylist?.id])} {...props} />;
}

function ScopedManagement({ request, ownPlaylist, showSharedList = true, onOpen,
  labels = publicPlaylistLabels }: AdminProps) {
  const [state, setState] = useState<ManagementState>({ status: 'loading' });
  const [choice, setChoice] = useState<PublicationChoice | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [working, setWorking] = useState(false);
  const [order, setOrder] = useState<string[] | null>(null);
  const [audience,setAudience]=useState<CollectionAudience>('ru');
  const active = useRef<AbortController | null>(null);
  const mutations = useRef<AbortController | null>(null);

  async function load(controller: AbortController) {
    setState({ status: 'loading' });
    setOrder(null);
    try {
      const current = await fetchPublishedManagement(request, controller.signal);
      if (!controller.signal.aborted) setState(current);
    } catch {
      if (!controller.signal.aborted) setState({ status: 'error' });
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    active.current = controller;
    mutations.current = null;
    setChoice(null);
    setNotice(null);
    setWorking(false);
    void load(controller);
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [request]);

  async function refresh() {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setChoice(null);
    await load(controller);
  }

  async function mutate(operation:PublicationOperation) {
    if (state.status !== 'ready' || working) return;
    if (operation.action === 'reorder' && (!showSharedList || !order ||
        order.length !== state.playlists.length || order.every((id,i)=>id===state.playlists[i].id))) return;
    if (operation.action === 'publish' && (operation.id !== ownPlaylist?.id
      || operation.title !== ownPlaylist.title || operation.count !== ownPlaylist.count)) {
      setChoice(null);
      return;
    }
    // A ref-level abort lock covers duplicate clicks before React commits the busy state.
    if (!active.current || mutations.current) return;
    const controller = active.current;
    mutations.current = controller;
    setWorking(true);
    setChoice(null);
    setNotice(null);
    try {
      const outcome = operation.action === 'publish'
        ? await changePublishedPlaylists(request,state.revision,'publish',operation.id,controller.signal)
        : operation.action === 'reorder'
          ? await reorderPublishedPlaylists(request,state.revision,operation.ids,controller.signal)
          : await changeSharedPlaylist(request,state.revision,operation.id,operation,controller.signal);
      if (controller.signal.aborted) return;
      if (outcome === 'denied') {
        setState({ status: 'denied' });
        return;
      }
      if (outcome === 'conflict') {
        setNotice('conflict');
        await load(controller);
      } else if (outcome === 'capacity' || outcome === 'noReady') {
        setNotice(outcome);
      } else {
        setState(outcome);
        setOrder(null);
        setNotice('saved');
      }
    } catch {
      if (controller.signal.aborted) return;
      // The write may have reached the server. Refresh without ever replaying it.
      setNotice('notConfirmed');
      await load(controller);
    } finally {
      if (mutations.current === controller) mutations.current = null;
      if (!controller.signal.aborted) setWorking(false);
    }
  }
  const playlists = state.status === 'ready' ? state.playlists : [];
  const byId = new Map(playlists.map(row => [row.id,row]));
  const fullOrder = order ?? playlists.map(row=>row.id);
  const belongs=(id:string)=>(byId.get(id)?.audience??'ru')===audience;
  const regionalIds=fullOrder.filter(belongs);
  const orderChanged = order?.some((id,i)=>id!==playlists[i]?.id);
  function move(from:string,to:string){
    if(working||choice!==null||!regionalIds.includes(from)||!regionalIds.includes(to))return;
    setOrder(current=>{
      const all=current??playlists.map(row=>row.id);
      const subset=all.filter(belongs);
      const reordered=moveItem(subset,from,to);
      if(reordered===subset)return current;
      let index=0;
      return all.map(id=>belongs(id)?reordered[index++]!:id);
    });
  }
  const ownLink = state.status === 'ready' && ownPlaylist
    ? state.ownPublications?.find(row => row.playlistId === ownPlaylist.id) : undefined;
  const publishedOwn = state.status === 'ready' && ownLink
    ? state.playlists.find(row => row.id === ownLink.publicId) : undefined;
  const toggleVisibility=(item:ManagedPublishedPlaylist)=>void mutate({action:'set-visibility',id:item.id,title:item.title,visible:!item.visible});
  if (state.status === 'denied') return <p role="status">{labels.denied}</p>;
  return <section className="ds-playlists" aria-label={showSharedList?labels.adminTitle:labels.title} aria-busy={working || state.status === 'loading'}>
    {notice && !(notice === 'saved' && publishedOwn) && <p role="status">{labels[notice]}</p>}
    {state.status === 'loading' && <p role="status">{labels.loading}</p>}
    {state.status === 'error' && <>
      <p role="status">{labels.unavailable}</p>
      <Button variant="secondary" disabled={working} onClick={() => void refresh()}>{labels.retry}</Button>
    </>}
    {state.status === 'ready' && <>
      {ownPlaylist && <>
        {publishedOwn && <p role="status">{publishedOwn.visible?labels.published:labels.hidden}: {publishedOwn.title}</p>}
        {!publishedOwn && <Button variant="secondary" disabled={working || choice !== null || ownPlaylist.count <= 0}
          onClick={() => setChoice({ action: 'publish', ...ownPlaylist })}>{labels.publish}</Button>}
        {publishedOwn && <Button variant="secondary" disabled={working || choice !== null} onClick={() =>
          toggleVisibility(publishedOwn)}>{publishedOwn.visible?labels.hide:labels.show}</Button>}
      </>}
      {showSharedList&&<>
        <div className="chips favorites-tabs" role="group" aria-label={labels.audience}>
          {(['ru','international'] as const).map(value=><button type="button" key={value} aria-pressed={audience===value}
            className={audience===value?'selected':''} disabled={working||choice!==null||order!==null}
            onClick={()=>setAudience(value)}>{labels[value]}</button>)}
        </div>
        {regionalIds.length===0?<p>{labels.empty}</p>:<>
          {regionalIds.length>1&&<div className="am-managed-order-toolbar">
            {order?<>
              <Button variant="primary" disabled={working||!orderChanged} onClick={()=>void mutate({action:'reorder',ids:order})}>{labels.saveOrder}</Button>
              <Button variant="secondary" disabled={working} onClick={()=>setOrder(null)}>{labels.cancel}</Button>
            </>:<Button variant="secondary" disabled={working||choice!==null} onClick={()=>{setNotice(null);setOrder(playlists.map(row=>row.id))}}>{labels.reorder}</Button>}
          </div>}
          <div className="am-managed-collections" role="list">
            <SortableTrackList ids={regionalIds} onMove={move} itemLabel={id=>byId.get(id)?.title??id} label={labels.reorder}
              disabled={working||choice!==null||regionalIds.length<2} renderItem={id=>{
                const playlist=byId.get(id)!;
                const visibilityLabel=(playlist.visible?labels.hide:labels.show)+': '+playlist.title;
                return <div className="am-managed-collection" role="listitem">
                  <div className="am-managed-collection-name">
                    {onOpen&&!order?<button type="button" className="am-managed-collection-title" onClick={()=>onOpen(playlist)}>{playlist.title}</button>:
                      <strong className="am-managed-collection-title">{playlist.title}</strong>}
                    <span className="metadata">{playlist.visible?labels.visible:labels.hidden}</span>
                    <select className="am-managed-audience" aria-label={labels.audience+': '+playlist.title} value={playlist.audience??'ru'}
                      disabled={working||choice!==null||order!==null} onChange={event=>void mutate({action:'set-audience',id:playlist.id,title:playlist.title,audience:event.target.value as CollectionAudience})}>
                      <option value="ru">{labels.ru}</option><option value="international">{labels.international}</option>
                    </select>
                  </div>
                  <div className="am-managed-collection-actions">
                    <button type="button" aria-label={visibilityLabel} title={visibilityLabel} disabled={working||choice!==null||order!==null} onClick={()=>toggleVisibility(playlist)}>
                      {playlist.visible?<Eye size={21} aria-hidden="true"/>:<EyeOff size={21} aria-hidden="true"/>}
                    </button>
                    <button type="button" aria-label={labels.delete+': '+playlist.title} title={labels.delete+': '+playlist.title}
                      disabled={working||choice!==null||order!==null} onClick={()=>setChoice({action:'delete',id:playlist.id,title:playlist.title})}>
                      <Trash2 size={19} aria-hidden="true"/>
                    </button>
                  </div>
                </div>;
              }}/>
          </div>
        </>}
      </>}
    </>}
    {choice && <div role="group" className="am-managed-collection-confirm" aria-label={choice.action === 'publish' ? labels.publish : labels.delete}>
      <p>{choice.action === 'publish' ? labels.confirmPublish(choice.title, choice.count) : labels.confirmDelete(choice.title)}</p>
      <Button variant="primary" onClick={() => void mutate(choice)}>{choice.action === 'publish' ? labels.publish : labels.delete}</Button>
      <Button variant="secondary" onClick={() => setChoice(null)}>{labels.cancel}</Button>
    </div>}
  </section>;
}

type CollectionCardData = { id: string; title: string; trackIds: readonly string[]; coverUrl?: string | null };

function CoverImage({src,onFail}:{src:string;onFail:()=>void}) {
  const [loaded,setLoaded]=useState(false);
  return <img className="collection-card-cover" data-source="sdk" data-loaded={loaded}
    style={{position:'relative'}} src={src} alt="" loading="lazy" decoding="async" draggable={false} referrerPolicy="no-referrer"
    onLoad={()=>setLoaded(true)} onError={onFail}/>;
}

// Local art is painted immediately. A real provider cover can replace it when loaded.
export function CollectionCardCover({id,title,coverUrl}:{id:string;title:string;coverUrl?:string|null}) {
  const [rejected,setRejected]=useState<string[]>([]);
  const src=coverUrl&&!rejected.includes(coverUrl)?coverUrl:null;
  return <span className="collection-card-cover-slot" aria-hidden="true">
   <CollectionArtwork id={id} title={title}/>
   {src&&<CoverImage key={src} src={src} onFail={()=>setRejected(old=>[...old,src])}/>}
  </span>;
}

export function CollectionRailMeter({railRef,count}:{
  railRef:RefObject<HTMLDivElement|null>;count:number;
}) {
  const meterRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rail = railRef.current;
    const meter = meterRef.current;
    if (!rail || !meter) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const travel = rail.scrollWidth - rail.clientWidth;
      meter.hidden = travel <= 1;
      const position = travel > 1 ? Math.min(1, Math.abs(rail.scrollLeft) / travel) : 0;
      meter.style.setProperty('--collection-scroll-position', String(position));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = typeof ResizeObserver==='function' ? new ResizeObserver(schedule) : null;
    observer?.observe(rail);
    rail.addEventListener('scroll', schedule, { passive: true });
    update();
    return () => {
      observer?.disconnect();
      rail.removeEventListener('scroll', schedule);
      cancelAnimationFrame(frame);
    };
  }, [railRef,count]);
  return <div ref={meterRef} className="collection-scroll-meter" aria-hidden="true" hidden />;
}

export function PublishedCollectionRail({ items, title, onOpen, renderAction }: {
  items: CollectionCardData[]; title: string; onOpen: (item: CollectionCardData) => void; renderAction?: (item: CollectionCardData) => ReactNode;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const count = items.length;
  if (!count) return null;
  return <section className="ds-artist-rail" aria-label={title}>
    <h2 className="ds-section-label">{title}</h2>
    <div ref={railRef} className="ds-artist-rail-scroll collection-card-rail" data-no-edge-back tabIndex={0} role="group" aria-label={title}>
      {items.map(item => {
        // Home provides the raw public UUID; search prefixes the same ID for its own namespace.
        const id = featuredPlaylistId(item.id) ?? publicPlaylistUuid(item.id);
        return <article key={item.id} className="collection-card">
          <button type="button" className="collection-card-open collection-card-cover-first" onClick={() => onOpen(item)}>
            <strong className="collection-card-copy">{item.title}</strong>
            <CollectionCardCover id={id??item.id} title={item.title}/>
          </button>
          {renderAction && <div className="collection-card-action">{renderAction(item)}</div>}
        </article>;
      })}
    </div>
    <CollectionRailMeter railRef={railRef} count={count} />
  </section>;
}

/** Mount on the home screen, with a guest-safe transport (never send admin auth headers). */
export function PublicPlaylistHomeShelf({ request, onOpen, title }: {
  request: PlaylistRequest; onOpen: (item: CollectionCardData) => void; title: string;
}) {
  const [items, setItems] = useState<PublishedPlaylist[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    setItems([]);
    const timer = setTimeout(() => controller.abort(), 12000);
    void fetchPublishedPlaylists(request, controller.signal, true).then((result) => {
      if (!controller.signal.aborted) setItems(result);
    }).catch(() => { /* Keep the rest of the homepage available. */ }).finally(() => clearTimeout(timer));
    return () => { controller.abort(); clearTimeout(timer); };
  }, [request]);
  return <PublishedCollectionRail items={items} title={title} onOpen={onOpen} />;
}
