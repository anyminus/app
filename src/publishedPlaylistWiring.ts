import { useEffect, useMemo, useState } from 'react';
import { origin } from './catalog';
import { t } from './i18n.mjs';
import { fetchPublishedManagement, fetchPublishedPlaylists, type PlaylistRequest, type PublishedPlaylist, type PublishedManagement } from './publishedPlaylists.mjs';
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
    const verifiedToken=token;
    let disposed=false, active:AbortController|null=null, retry:ReturnType<typeof setTimeout>|undefined, attempts=0;
    const failed=()=>{
      if(disposed)return;
      setResult({token:verifiedToken,scope:routeScope,state:'error'});
      if(attempts++<1)retry=setTimeout(load,1500);
    };
    function load(){
      if(disposed||active||document.visibilityState==='hidden')return;
      const c=new AbortController();active=c;
      const timer=setTimeout(()=>{failed();c.abort()},12000);
      void fetchPublishedManagement(request,c.signal).then(value=>{
        if(disposed||c.signal.aborted)return;
        attempts=0;
        setResult({token:verifiedToken,scope:routeScope,state:value.status,ownPublications:value.status==='ready'?value.ownPublications:undefined});
      }).catch(()=>{if(!c.signal.aborted)failed()}).finally(()=>{clearTimeout(timer);active=null});
    }
    load();
    const resume=()=>{attempts=0;load()};
    window.addEventListener('focus',resume);window.addEventListener('online',resume);document.addEventListener('visibilitychange',resume);
    return()=>{disposed=true;active?.abort();clearTimeout(retry);window.removeEventListener('focus',resume);window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume)};
  }, [token, enabled, request, attempt, routeScope]);
  const current = result?.token === token && result?.scope === routeScope ? result : null;
  return { request, state: !enabled || !token ? 'denied' as const : current?.state ?? 'loading' as const,
    ownPublications: enabled && token ? current?.ownPublications : undefined,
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
    title: t(publicPlaylistLabels.title), adminTitle: t(publicPlaylistLabels.adminTitle),
    visible: t(publicPlaylistLabels.visible), hidden: t(publicPlaylistLabels.hidden), hide: t(publicPlaylistLabels.hide),
    show: t(publicPlaylistLabels.show), delete: t(publicPlaylistLabels.delete), empty: t(publicPlaylistLabels.empty), loading: t(publicPlaylistLabels.loading),
    publish: t(publicPlaylistLabels.publish), published: t(publicPlaylistLabels.published), cancel: t(publicPlaylistLabels.cancel),
    retry: t(publicPlaylistLabels.retry), unavailable: t(publicPlaylistLabels.unavailable), denied: t(publicPlaylistLabels.denied),
    conflict: t(publicPlaylistLabels.conflict), notConfirmed: t(publicPlaylistLabels.notConfirmed), saved: t(publicPlaylistLabels.saved),
    capacity: t(publicPlaylistLabels.capacity), noReady: t(publicPlaylistLabels.noReady),
    reorder: t(publicPlaylistLabels.reorder), saveOrder: t(publicPlaylistLabels.saveOrder),
    moveUp: t(publicPlaylistLabels.moveUp), moveDown: t(publicPlaylistLabels.moveDown),
    confirmPublish: (title: string, count: number) => t('Плейлист «{title}» ({count}) появится на главной у всех. В него войдут только готовые караоке. Никому в избранное он не добавится.')
      .replace(/\{title\}|\{count\}/g, match => match === '{title}' ? title : String(count)),
    confirmDelete: (title: string) => t('«{title}» исчезнет из подборок, а ссылка перестанет открываться. Личный плейлист останется.').replace('{title}',()=>title),
  };
}
