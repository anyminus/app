import { useEffect, useMemo, useState } from 'react';
import { origin } from './catalog';
import { t } from './i18n.mjs';
import { contentAudienceHint, fetchPublishedManagement, fetchPublishedPlaylists, type ContentPreference, type PlaylistRequest, type PublishedPlaylist, type PublishedManagement } from './publishedPlaylists.mjs';
import { publicPlaylistLabels } from './PublishedPlaylists';

export const publicPlaylistRequest: PlaylistRequest = (path, init) => fetch(origin + path, {
  ...init, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store',
});

export function usePublishedAdmin(token: string | null, enabled: boolean, routeScope?: string) {
  const request = useMemo<PlaylistRequest>(() => (path, init) => {
    if (!token || !(path === '/v1/playlists/published' ||
      (init?.method === 'POST' && (path === '/v1/playlists/provider/search' || path === '/v1/playlists/provider/detail')))) return Promise.reject(new Error('Unauthorized'));
    const headers = new Headers(init?.headers);
    headers.set('Authorization', 'Bearer ' + token);
    return publicPlaylistRequest(path, { ...init, headers });
  }, [token]);
  const [result, setResult] = useState<{ token: string; state: 'ready' | 'denied' | 'error'; scope?: string; ownPublications?: Extract<PublishedManagement, {status:'ready'}>['ownPublications'] } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setResult(null);
    if (!token || !enabled) return;
    const c = new AbortController();
    const timer = setTimeout(() => {
      if (!c.signal.aborted) {
        setResult({ token, scope: routeScope, state: 'error' });
        c.abort();
      }
    }, 12000);
    void fetchPublishedManagement(request, c.signal).then(result => {
      if (!c.signal.aborted) setResult({ token, scope: routeScope, state: result.status, ownPublications: result.status === 'ready' ? result.ownPublications : undefined });
    }).catch(() => {
      if (!c.signal.aborted) setResult({ token, scope: routeScope, state: 'error' });
    }).finally(() => clearTimeout(timer));
    return () => { c.abort(); clearTimeout(timer); };
  }, [token, enabled, request, attempt, routeScope]);
  const current = result?.token === token && result?.scope === routeScope ? result : null;
  return { request, state: !enabled || !token ? 'denied' as const : current?.state ?? 'loading' as const,
    ownPublications: enabled && token ? current?.ownPublications : undefined,
    retry: () => { setResult(null); setAttempt(value => value + 1); } };
}

export function usePublishedPlaylistList(key: string | null, preference?:ContentPreference) {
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
      const telegramLanguage=(window as Window&{Telegram?:{WebApp?:{initDataUnsafe?:{user?:{language_code?:string}}}}}).Telegram?.WebApp?.initDataUnsafe?.user?.language_code;
      const hint=contentAudienceHint(Intl.DateTimeFormat().resolvedOptions().timeZone,[navigator.language,...(navigator.languages??[]),telegramLanguage]);
      void fetchPublishedPlaylists(publicPlaylistRequest, c.signal, preference, hint).then(items => {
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
  }, [key, attempt, preference]);
  const current = result?.key === key ? result : null;
  return { items: current?.items ?? [], error: current?.error === true,
    loading: !!key && !current, retry: () => { setResult(null); setAttempt(value => value + 1); } };
}

export function localizedPublishedPlaylistLabels() {
  return {
    ...publicPlaylistLabels,
    title: t(publicPlaylistLabels.title), adminTitle: t(publicPlaylistLabels.adminTitle),
    visible: t(publicPlaylistLabels.visible), hidden: t(publicPlaylistLabels.hidden), hide: t(publicPlaylistLabels.hide),
    reorder: t(publicPlaylistLabels.reorder), done: t(publicPlaylistLabels.done),
    moveUp: t(publicPlaylistLabels.moveUp), moveDown: t(publicPlaylistLabels.moveDown),
    audience:t(publicPlaylistLabels.audience), cis:t(publicPlaylistLabels.cis), international:t(publicPlaylistLabels.international), all:t(publicPlaylistLabels.all),
    show: t(publicPlaylistLabels.show), delete: t(publicPlaylistLabels.delete), empty: t(publicPlaylistLabels.empty), loading: t(publicPlaylistLabels.loading),
    publish: t(publicPlaylistLabels.publish), published: t(publicPlaylistLabels.published), cancel: t(publicPlaylistLabels.cancel),
    retry: t(publicPlaylistLabels.retry), unavailable: t(publicPlaylistLabels.unavailable), denied: t(publicPlaylistLabels.denied),
    conflict: t(publicPlaylistLabels.conflict), notConfirmed: t(publicPlaylistLabels.notConfirmed), saved: t(publicPlaylistLabels.saved),
    capacity: t(publicPlaylistLabels.capacity), noReady: t(publicPlaylistLabels.noReady),
    confirmPublish: (title: string, count: number) => t('Плейлист «{title}» ({count}) появится на главной у всех. В него войдут только готовые караоке. Никому в избранное он не добавится.')
      .replace(/\{title\}|\{count\}/g, match => match === '{title}' ? title : String(count)),
    confirmDelete: (title: string) => t('«{title}» исчезнет из подборок, а ссылка перестанет открываться. Личный плейлист останется.').replace('{title}',()=>title),
  };
}
