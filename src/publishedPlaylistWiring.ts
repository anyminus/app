import { useEffect, useMemo, useState } from 'react';
import { origin } from './catalog';
import { t } from './i18n.mjs';
import { fetchPublishedManagement, fetchPublishedPlaylists, type PlaylistRequest, type PublishedPlaylist } from './publishedPlaylists.mjs';
import { publicPlaylistLabels } from './PublishedPlaylists';

export const publicPlaylistRequest: PlaylistRequest = (path, init) => fetch(origin + path, {
  ...init, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store',
});

export function usePublishedAdmin(token: string | null, enabled: boolean) {
  const request = useMemo<PlaylistRequest>(() => (path, init) => {
    if (!token || path !== '/v1/playlists/published') return Promise.reject(new Error('Unauthorized'));
    const headers = new Headers(init?.headers);
    headers.set('Authorization', 'Bearer ' + token);
    return publicPlaylistRequest(path, { ...init, headers });
  }, [token]);
  const [result, setResult] = useState<{ token: string; state: 'ready' | 'denied' | 'error' } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setResult(null);
    if (!token || !enabled) return;
    const c = new AbortController();
    const timer = setTimeout(() => {
      if (!c.signal.aborted) {
        setResult({ token, state: 'error' });
        c.abort();
      }
    }, 12000);
    void fetchPublishedManagement(request, c.signal).then(result => {
      if (!c.signal.aborted) setResult({ token, state: result.status });
    }).catch(() => {
      if (!c.signal.aborted) setResult({ token, state: 'error' });
    }).finally(() => clearTimeout(timer));
    return () => { c.abort(); clearTimeout(timer); };
  }, [token, enabled, request, attempt]);
  return { request, state: !enabled || !token ? 'denied' as const : result?.token === token ? result.state : 'loading' as const,
    retry: () => { setResult(null); setAttempt(value => value + 1); } };
}

export function usePublishedPlaylistList(key: string | null) {
  const [result, setResult] = useState<{ key: string; items: PublishedPlaylist[]; error: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setResult(null);
    if (!key) return;
    let active: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    function load() {
      if (!key || document.visibilityState === 'hidden') return;
      if (active && !active.signal.aborted) return;
      const c = new AbortController();
      active = c;
      timer = setTimeout(() => {
        if (!c.signal.aborted) {
          setResult({ key, items: [], error: true });
          c.abort();
        }
      }, 12000);
      void fetchPublishedPlaylists(publicPlaylistRequest, c.signal).then(items => {
        if (!c.signal.aborted) setResult({ key, items, error: false });
      }).catch(() => {
        if (!c.signal.aborted) setResult({ key, items: [], error: true });
      }).finally(() => {
        if (active === c) {
          if (timer !== null) clearTimeout(timer);
          timer = null;
          active = null;
        }
      });
    }
    load();
    window.addEventListener('focus', load);
    window.addEventListener('online', load);
    document.addEventListener('visibilitychange', load);
    return () => {
      active?.abort();
      if (timer !== null) clearTimeout(timer);
      document.removeEventListener('visibilitychange', load);
      window.removeEventListener('focus', load);
      window.removeEventListener('online', load);
    };
  }, [key, attempt]);
  const current = result?.key === key ? result : null;
  return { items: current?.items ?? [], error: current?.error === true,
    loading: !!key && !current, retry: () => { setResult(null); setAttempt(value => value + 1); } };
}

export function localizedPublishedPlaylistLabels() {
  return {
    ...publicPlaylistLabels,
    title: t(publicPlaylistLabels.title), empty: t(publicPlaylistLabels.empty), loading: t(publicPlaylistLabels.loading),
    publish: t(publicPlaylistLabels.publish), update: t(publicPlaylistLabels.update), published: t(publicPlaylistLabels.published), confirmUpdate:t(publicPlaylistLabels.confirmUpdate), unpublish: t(publicPlaylistLabels.unpublish), cancel: t(publicPlaylistLabels.cancel),
    retry: t(publicPlaylistLabels.retry), unavailable: t(publicPlaylistLabels.unavailable), denied: t(publicPlaylistLabels.denied),
    conflict: t(publicPlaylistLabels.conflict), notConfirmed: t(publicPlaylistLabels.notConfirmed), saved: t(publicPlaylistLabels.saved),
    capacity: t(publicPlaylistLabels.capacity), noReady: t(publicPlaylistLabels.noReady),
    confirmPublish: (title: string, count: number) => t('Плейлист «{title}» ({count}) появится на главной у всех. В него войдут только готовые караоке. Никому в избранное он не добавится.')
      .replace(/\{title\}|\{count\}/g, match => match === '{title}' ? title : String(count)),
    confirmUnpublish: (title: string) => t('«{title}» будет убран с главной и из публичной выдачи.').replace('{title}', () => title),
  };
}
