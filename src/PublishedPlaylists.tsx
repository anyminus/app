import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Eye, EyeOff, Trash2 } from 'lucide-react';
import { SortableTrackList } from './SortableTrackList';
import { moveItem } from './order.mjs';
import { Button } from './design-system';
import { CollectionArtwork } from './CollectionArtwork';
import {trustedCover} from './externalPlaylistDiscovery.mjs';
import {
  changePublishedPlaylists, changeSharedPlaylist, featuredPlaylistId, fetchPublishedManagement, fetchPublishedPlaylists, publicPlaylistUuid, reorderPublishedPlaylists,
  type ManagedPublishedPlaylist, type PlaylistRequest, type PublishedManagement, type PublishedPlaylist,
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
  | {action:'reorder';ids:string[]};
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
  function move(from: string, to: string) {
    if (working || choice !== null) return;
    setOrder(current => current ? moveItem(current, from, to) : current);
  }
  const playlists = state.status === 'ready' ? state.playlists : [];
  const byId = new Map(playlists.map(row => [row.id,row]));
  const rows = order?.map(id=>byId.get(id)).filter((row):row is ManagedPublishedPlaylist=>!!row) ?? playlists;
  const orderChanged = order?.some((id,i)=>id!==playlists[i]?.id);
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
      {showSharedList && (state.playlists.length === 0 ? <p>{labels.empty}</p> :
        <>
        {state.playlists.length > 1 && <div className="am-managed-order-toolbar">
          {order ? <>
            <Button variant="primary" disabled={working || !orderChanged}
              onClick={()=>void mutate({action:'reorder',ids:order})}>{labels.saveOrder}</Button>
            <Button variant="secondary" disabled={working} onClick={()=>setOrder(null)}>{labels.cancel}</Button>
          </> : <Button variant="secondary" disabled={working || choice!==null} onClick={()=>{
            setNotice(null);
            setOrder(state.playlists.map(row=>row.id));
          }}>{labels.reorder}</Button>}
        </div>}
        {order ? <div className="am-managed-collections am-managed-collections-edit" role="list">
          <SortableTrackList ids={order} disabled={working || choice !== null}
            onMove={move} itemLabel={id=>byId.get(id)?.title ?? id} label={labels.reorder}
            renderItem={id=>{
              const playlist = byId.get(id);
              if (!playlist) return null;
              return <div className="am-managed-collection am-managed-collection-edit" role="listitem">
                <span className="am-managed-collection-position" aria-hidden="true">{order.indexOf(id)+1}</span>
                <div className="am-managed-collection-name">
                  <strong className="am-managed-collection-title">{playlist.title}</strong>
                  <span className="metadata">{playlist.visible?labels.visible:labels.hidden}</span>
                </div>
              </div>;
            }}/>
        </div> : <ul className="am-managed-collections">
          {rows.map(playlist=>{
            const visibilityLabel = (playlist.visible?labels.hide:labels.show)+': '+playlist.title;
            return <li className="am-managed-collection" key={playlist.id}>
              <div className="am-managed-collection-name">
                {onOpen && !order ? <button type="button" className="am-managed-collection-title" onClick={()=>onOpen(playlist)}>{playlist.title}</button> :
                  <strong className="am-managed-collection-title">{playlist.title}</strong>}
                <span className="metadata">{playlist.visible?labels.visible:labels.hidden}</span>
              </div>
              <div className="am-managed-collection-actions">
                <button type="button" aria-label={visibilityLabel} title={visibilityLabel}
                  disabled={working||choice!==null} onClick={()=>toggleVisibility(playlist)}>
                  {playlist.visible?<Eye size={21} aria-hidden="true"/>:<EyeOff size={21} aria-hidden="true"/>}
                </button>
                <button type="button" aria-label={labels.delete+': '+playlist.title} title={labels.delete+': '+playlist.title}
                  disabled={working||choice!==null} onClick={()=>setChoice({action:'delete',id:playlist.id,title:playlist.title})}>
                  <Trash2 size={19} aria-hidden="true"/>
                </button>
              </div>
            </li>;
          })}
        </ul>}</>)}
    </>}
    {choice && <div role="group" className="am-managed-collection-confirm" aria-label={choice.action === 'publish' ? labels.publish : labels.delete}>
      <p>{choice.action === 'publish' ? labels.confirmPublish(choice.title, choice.count) : labels.confirmDelete(choice.title)}</p>
      <Button variant="primary" onClick={() => void mutate(choice)}>{choice.action === 'publish' ? labels.publish : labels.delete}</Button>
      <Button variant="secondary" onClick={() => setChoice(null)}>{labels.cancel}</Button>
    </div>}
  </section>;
}

type CollectionCardData = { id: string; title: string; trackIds: readonly string[]; coverUrl?: string | null };

function CollectionCoverComposition({id,title,src}:{id:string;title:string;src:string|null}) {
  const [loaded,setLoaded]=useState(false);
  const [failed,setFailed]=useState(false);
  return <span className="collection-card-cover-slot" aria-hidden="true" data-artwork-source={loaded&&!failed?'provider':'vector'}>
   {src&&!failed&&<img className="collection-card-provider-art" data-loaded={loaded} src={src} alt="" loading="lazy" decoding="async" draggable={false} referrerPolicy="no-referrer"
     style={{position:'absolute',insetInlineEnd:0,top:0,width:'72%',height:'100%',objectFit:'cover',objectPosition:'center',filter:'saturate(.78) contrast(1.13)',opacity:loaded?1:0}}
     ref={node=>{if(node?.complete){if(node.naturalWidth>0)setLoaded(true);else if(node.currentSrc)setFailed(true)}}} onLoad={()=>setLoaded(true)} onError={()=>setFailed(true)}/>}
   <CollectionArtwork id={id} title={title} photo={loaded&&!failed}/>
  </span>;
}
// Same trusted image URL and vector composition in search, home and detail.
export function CollectionCardCover({id,title,coverUrl}:{id:string;title:string;coverUrl?:string|null}) {
  const src=trustedCover(coverUrl);
  return <CollectionCoverComposition key={id+':'+(src??'')} id={id} title={title} src={src}/>;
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
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const before = rail.scrollLeft;
      const direction = getComputedStyle(rail).direction === 'rtl' ? -1 : 1;
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rail.clientWidth : 1;
      rail.scrollLeft += direction * event.deltaY * scale;
      if (rail.scrollLeft !== before) event.preventDefault();
    };
    let drag: {id:number;x:number;y:number;left:number;active:boolean} | null = null;
    let suppressClick = false;
    const down = (event: PointerEvent) => {
      suppressClick = false;
      if (event.pointerType !== 'mouse' || event.button !== 0 || rail.scrollWidth <= rail.clientWidth) return;
      if ((event.target as Element).closest('button:not(.collection-card-open),a,input,select,textarea')) return;
      drag = {id:event.pointerId,x:event.clientX,y:event.clientY,left:rail.scrollLeft,active:false};
    };
    const move = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId) return;
      if (!event.buttons) { end(event); return; }
      const dx = event.clientX - drag.x;
      if (!drag.active) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(event.clientY-drag.y)) return;
        drag.active = true;
        rail.setPointerCapture(event.pointerId);
        rail.style.cursor = 'grabbing';
        rail.style.userSelect = 'none';
      }
      event.preventDefault();
      rail.scrollLeft = drag.left - dx;
    };
    const end = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId) return;
      suppressClick = drag.active;
      drag = null;
      rail.style.cursor = '';
      rail.style.userSelect = '';
      if (rail.hasPointerCapture(event.pointerId)) rail.releasePointerCapture(event.pointerId);
    };
    const click = (event: MouseEvent) => {
      if (suppressClick && event.detail !== 0) { event.preventDefault(); event.stopPropagation(); }
      suppressClick = false;
    };
    const seek = (event: PointerEvent) => {
      const rect = meter.getBoundingClientRect();
      if (!rect.width) return;
      const fraction = Math.max(0, Math.min(1, (event.clientX-rect.left)/rect.width));
      const rtl = getComputedStyle(rail).direction === 'rtl';
      rail.scrollLeft = (rtl ? fraction-1 : fraction)*(rail.scrollWidth-rail.clientWidth);
    };
    const meterDown = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      event.preventDefault();
      meter.setPointerCapture(event.pointerId);
      seek(event);
    };
    const meterMove = (event: PointerEvent) => {
      if (meter.hasPointerCapture(event.pointerId)) seek(event);
    };
    rail.addEventListener('wheel',wheel,{passive:false});
    rail.addEventListener('pointerdown',down);
    window.addEventListener('pointermove',move,{passive:false});
    window.addEventListener('pointerup',end);
    window.addEventListener('pointercancel',end);
    rail.addEventListener('click',click,true);
    meter.addEventListener('pointerdown',meterDown);
    meter.addEventListener('pointermove',meterMove);
    update();
    return () => {
      rail.removeEventListener('wheel',wheel);
      rail.removeEventListener('pointerdown',down);
      window.removeEventListener('pointermove',move);
      window.removeEventListener('pointerup',end);
      window.removeEventListener('pointercancel',end);
      rail.removeEventListener('click',click,true);
      meter.removeEventListener('pointerdown',meterDown);
      meter.removeEventListener('pointermove',meterMove);
      rail.style.cursor = '';
      rail.style.userSelect = '';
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
            <CollectionCardCover id={id??item.id} title={item.title} coverUrl={item.coverUrl}/>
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
    void fetchPublishedPlaylists(request, controller.signal).then((result) => {
      if (!controller.signal.aborted) setItems(result);
    }).catch(() => { /* Keep the rest of the homepage available. */ }).finally(() => clearTimeout(timer));
    return () => { controller.abort(); clearTimeout(timer); };
  }, [request]);
  return <PublishedCollectionRail items={items} title={title} onOpen={onOpen} />;
}
