import { useEffect, useRef, useState } from 'react';
import {
  changePublishedPlaylists, fetchPublishedManagement, fetchPublishedPlaylists,
  type PlaylistAdminAction, type PlaylistRequest, type PublishedManagement, type PublishedPlaylist,
} from './publishedPlaylists.mjs';

export const publicPlaylistLabels = {
  title: 'Публичные плейлисты',
  empty: 'Нет опубликованных плейлистов',
  loading: 'Загрузка…',
  publish: 'Опубликовать для всех',
  unpublish: 'Снять с публикации',
  cancel: 'Отмена',
  retry: 'Обновить список',
  unavailable: 'Не удалось загрузить список.',
  denied: 'У вас больше нет доступа к управлению плейлистами.',
  conflict: 'Другой администратор обновил список. Проверьте его и подтвердите действие заново.',
  notConfirmed: 'Не удалось подтвердить результат. Проверьте обновлённый список перед повтором.',
  saved: 'Список обновлён.',
  confirmPublish: (title: string, count: number) =>
    `«${title}» (${count} песен) появится на главной у всех. Никому в избранное он не добавится.`,
  confirmUnpublish: (title: string) => `«${title}» будет убран с главной и из публичной выдачи.`,
};

type Labels = typeof publicPlaylistLabels;
type OwnPlaylist = { id: string; title: string; count: number };
type PublicationChoice = { action: PlaylistAdminAction; id: string; title: string; count: number };
type Notice = 'conflict' | 'notConfirmed' | 'saved' | null;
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

  async function confirm() {
    if (!choice || state.status !== 'ready' || working) return;
    if (choice.action === 'publish' && (choice.id !== ownPlaylist?.id
      || choice.title !== ownPlaylist.title || choice.count !== ownPlaylist.count)) {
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
      const outcome = await changePublishedPlaylists(request, state.revision, choice.action, choice.id, controller.signal);
      if (controller.signal.aborted) return;
      if (outcome === 'denied') {
        setState({ status: 'denied' });
        return;
      }
      if (outcome === 'conflict') {
        setNotice('conflict');
        await load(controller);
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
  if (state.status === 'denied') return <p role="status">{labels.denied}</p>;
  return <section aria-label={labels.title} aria-busy={working || state.status === 'loading'}>
    {showSharedList && <h2>{labels.title}</h2>}
    {notice && <p role="status">{labels[notice]}</p>}
    {state.status === 'loading' && <p role="status">{labels.loading}</p>}
    {state.status === 'error' && <>
      <p role="status">{labels.unavailable}</p>
      <button type="button" disabled={working} onClick={() => void refresh()}>{labels.retry}</button>
    </>}
    {state.status === 'ready' && <>
      {ownPlaylist && <button type="button" disabled={working || choice !== null || ownPlaylist.count <= 0}
        onClick={() => setChoice({ action: 'publish', ...ownPlaylist })}>{labels.publish}</button>}
      {showSharedList && (state.playlists.length === 0 ? <p>{labels.empty}</p> : <ul>
        {state.playlists.map((playlist) => <li key={playlist.id}>
          {onOpen ? <button type="button" onClick={() => onOpen(playlist)}>{playlist.title}</button> : <span>{playlist.title}</span>}
          {' '}
          <button type="button" disabled={working || choice !== null}
            aria-label={`${labels.unpublish}: ${playlist.title}`}
            onClick={() => setChoice({ action: 'unpublish', id: playlist.id, title: playlist.title,
              count: playlist.trackIds.length })}>{labels.unpublish}</button>
        </li>)}
      </ul>)}
    </>}
    {choice && <div role="group" aria-label={choice.action === 'publish' ? labels.publish : labels.unpublish}>
      <p>{choice.action === 'publish' ? labels.confirmPublish(choice.title, choice.count) : labels.confirmUnpublish(choice.title)}</p>
      <button type="button" onClick={() => void confirm()}>{choice.action === 'publish' ? labels.publish : labels.unpublish}</button>
      <button type="button" onClick={() => setChoice(null)}>{labels.cancel}</button>
    </div>}
  </section>;
}

/** Mount on the home screen, with a guest-safe transport (never send admin auth headers). */
export function PublicPlaylistHomeShelf({ request, onOpen, labels = publicPlaylistLabels }: {
  request: PlaylistRequest; onOpen: (item: PublishedPlaylist) => void; labels?: Labels;
}) {
  const [items, setItems] = useState<PublishedPlaylist[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    setItems([]);
    void fetchPublishedPlaylists(request, controller.signal).then((result) => {
      if (!controller.signal.aborted) setItems(result);
    }).catch(() => { /* Keep the rest of the homepage available. */ });
    return () => controller.abort();
  }, [request]);
  if (!items.length) return null;
  return <section aria-label={labels.title}>
    <h2>{labels.title}</h2>
    <ul style={{ display: 'flex', overflowX: 'auto', gap: '1rem', padding: 0, listStyle: 'none' }}>
      {items.map((item) => <li key={item.id} style={{ flex: '0 0 auto' }}>
        <button type="button" onClick={() => onOpen(item)}>{item.title}</button>
      </li>)}
    </ul>
  </section>;
}
