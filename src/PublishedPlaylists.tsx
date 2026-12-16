import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ArrowUp, ArrowDown, Eye, EyeOff, Trash2 } from 'lucide-react';
import { Button } from './design-system';
import { origin } from './catalog';
import { trustedCover } from './externalPlaylistDiscovery.mjs';
import {
  changePublishedPlaylists, changeSharedPlaylist, featuredPlaylistId, fetchPublishedManagement, fetchPublishedPlaylists, publicPlaylistUuid,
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
  reorder: 'Изменить порядок',
  done: 'Готово',
  moveUp: 'Переместить вверх',
  moveDown: 'Переместить вниз',
  audience: 'Регион контента',
  cis: 'СНГ',
  international: 'Международные',
  all: 'Общие',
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
  capacity: 'Список публичных плейлистов заполнен.',
  noReady: 'В этом плейлисте пока нет готовых караоке.',
  confirmPublish: (title: string, count: number) =>
    `«${title}» (${count} песен) появится на главной у всех. Никому в избранное он не добавится.`,
  confirmDelete: (title: string) => `«${title}» исчезнет из подборок, а ссылка перестанет открываться. Личный плейлист останется.`,
};

type Labels = typeof publicPlaylistLabels;
type OwnPlaylist = { id: string; title: string; count: number };
type PublicationChoice = {action:'publish';id:string;title:string;count:number} | {action:'delete';id:string;title:string};
type PublicationOperation = PublicationChoice | {action:'set-visibility';id:string;title:string;visible:boolean} | {action:'move';id:string;title:string;direction:'up'|'down'} | {action:'set-audience';id:string;title:string;audience:CollectionAudience};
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
  const [reordering, setReordering] = useState(false);
  const [audience, setAudience] = useState<CollectionAudience>('all');
  const regionalRows = state.status==='ready'?state.playlists.filter(row=>(row.audience??'all')===audience):[];
  const active = useRef<AbortController | null>(null);
  const mutations = useRef<AbortController | null>(null);

  async function load(controller: AbortController) {
    setState({ status: 'loading' });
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
    setReordering(false);
    setAudience('all');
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
      {showSharedList && <div className="chips favorites-tabs" role="group" aria-label={labels.audience}>
        {(['all','cis','international'] as const).map(value=><button type="button" key={value} aria-pressed={audience===value} className={audience===value?'selected':''} disabled={working||choice!==null} onClick={()=>{setAudience(value);setReordering(false)}}>{labels[value]}</button>)}
      </div>}
      {showSharedList && regionalRows.length > 1 && <Button variant="secondary" disabled={working || choice !== null}
        onClick={() => setReordering(value=>!value)}>{reordering?labels.done:labels.reorder}</Button>}
      {showSharedList && (regionalRows.length === 0 ? <p>{labels.empty}</p> :
        <ul className="am-managed-collections">
          {regionalRows.map((playlist,index)=>{
            const visibilityLabel = (playlist.visible?labels.hide:labels.show)+': '+playlist.title;
            return <li className="am-managed-collection" key={playlist.id}>
              <div className="am-managed-collection-name">
                {onOpen ? <button type="button" className="am-managed-collection-title" onClick={()=>onOpen(playlist)}>{playlist.title}</button> :
                  <strong className="am-managed-collection-title">{playlist.title}</strong>}
                <span className="metadata">{playlist.visible?labels.visible:labels.hidden}</span>
                {!reordering&&<select aria-label={labels.audience+': '+playlist.title} value={playlist.audience??'all'} disabled={working||choice!==null}
                  onChange={event=>void mutate({action:'set-audience',id:playlist.id,title:playlist.title,audience:event.target.value as CollectionAudience})}>
                  {(['all','cis','international'] as const).map(value=><option key={value} value={value}>{labels[value]}</option>)}
                </select>}
              </div>
              <div className="am-managed-collection-actions">
                {reordering && regionalRows.length > 1 ? <>
                  <button type="button" aria-label={labels.moveUp+': '+playlist.title} title={labels.moveUp+': '+playlist.title}
                    disabled={working||index===0} onClick={()=>void mutate({action:'move',id:playlist.id,title:playlist.title,direction:'up'})}>
                    <ArrowUp size={21} aria-hidden="true"/>
                  </button>
                  <button type="button" aria-label={labels.moveDown+': '+playlist.title} title={labels.moveDown+': '+playlist.title}
                    disabled={working||index===regionalRows.length-1} onClick={()=>void mutate({action:'move',id:playlist.id,title:playlist.title,direction:'down'})}>
                    <ArrowDown size={21} aria-hidden="true"/>
                  </button>
                </> : <>
                <button type="button" aria-label={visibilityLabel} title={visibilityLabel}
                  disabled={working||choice!==null} onClick={()=>toggleVisibility(playlist)}>
                  {playlist.visible?<Eye size={21} aria-hidden="true"/>:<EyeOff size={21} aria-hidden="true"/>}
                </button>
                <button type="button" aria-label={labels.delete+': '+playlist.title} title={labels.delete+': '+playlist.title}
                  disabled={working||choice!==null} onClick={()=>setChoice({action:'delete',id:playlist.id,title:playlist.title})}>
                  <Trash2 size={19} aria-hidden="true"/>
                </button>
                </>}
              </div>
            </li>;
          })}
        </ul>)}
    </>}
    {choice && <div role="group" className="am-managed-collection-confirm" aria-label={choice.action === 'publish' ? labels.publish : labels.delete}>
      <p>{choice.action === 'publish' ? labels.confirmPublish(choice.title, choice.count) : labels.confirmDelete(choice.title)}</p>
      <Button variant="primary" onClick={() => void mutate(choice)}>{choice.action === 'publish' ? labels.publish : labels.delete}</Button>
      <Button variant="secondary" onClick={() => setChoice(null)}>{labels.cancel}</Button>
    </div>}
  </section>;
}

type CollectionCardData = { id: string; title: string; trackIds: readonly string[]; coverUrl?: string | null };

function CoverImage({src,source,onFail}:{src:string;source:'sdk'|'worker';onFail:()=>void}) {
  const [loaded,setLoaded]=useState(false);
  return <img className="collection-card-cover" data-source={source} data-loaded={loaded}
    src={src} alt="" loading="lazy" decoding="async" draggable={false} referrerPolicy="no-referrer"
    onLoad={()=>setLoaded(true)} onError={onFail}/>;
}

// The local square stays painted while loading and after either network source fails.
export function CollectionCardCover({coverUrl,artworkUrl}:{coverUrl?:string|null;artworkUrl?:string|null}) {
  const [rejected,setRejected]=useState<string[]>([]);
  const cover=coverUrl&&!rejected.includes(coverUrl)?coverUrl:null;
  const artwork=artworkUrl&&!rejected.includes(artworkUrl)?artworkUrl:null;
  const src=cover??artwork;
  return <span className="collection-card-cover-slot" aria-hidden="true">
   {src&&<CoverImage key={src} src={src} source={cover?'sdk':'worker'} onFail={()=>setRejected(old=>[...old,src])}/>}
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
        const artwork = id ? origin + '/demo/playlists/artwork/' + id : null;
        const cover = trustedCover(item.coverUrl);
        return <article key={item.id} className="collection-card">
          <button type="button" className="collection-card-open collection-card-cover-first" onClick={() => onOpen(item)}>
            <strong className="collection-card-copy">{item.title}</strong>
            <CollectionCardCover coverUrl={cover} artworkUrl={artwork}/>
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
