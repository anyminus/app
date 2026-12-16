import { useEffect, useRef, useState } from 'react';
import { Button } from './design-system';
import type { PlaylistRequest } from './publishedPlaylists.mjs';
import { getProviderPlaylist, searchProviderPlaylists, type ProviderDraft, type ProviderPreview, type ProviderFailure } from './providerPlaylistPicker.mjs';

export const providerPickerCopy = {
  heading: 'Найти плейлист в Яндекс Музыке',
  query: 'Название или тема плейлиста',
  search: 'Найти плейлисты',
  searching: 'Ищем варианты…',
  checking: 'Проверяем песни и готовые караоке…',
  empty: 'Подходящих вариантов не найдено.',
  denied: 'Нет доступа к поиску плейлистов.',
  limited: 'Превышен лимит запросов. Попробуйте позже.',
  unknown: 'Не удалось подтвердить состав плейлиста.',
  error: 'Сервис временно недоступен. Попробуйте позже.',
  invalid: 'Введите от 2 до 160 символов.',
  noReady: 'В этом варианте нет песен с готовым караоке и таймкодами.',
  save: 'Сохранить как черновик',
  saving: 'Сохраняем черновик…',
  saved: 'Черновик сохранён. Плейлист не опубликован и не добавлен в любимое.',
  saveError: 'Не удалось подтвердить сохранение. Проверьте список черновиков перед повтором.',
  candidates: 'Варианты из Яндекс Музыки',
  preview: (name: string, n: number | null) => n===null?name:`${name} (позиций в источнике: ${n})`,
  counts: (ready: number, total: number) => `Готовых караоке с таймкодами: ${ready} из ${total} песен.`,
};

type Props = {
  /** Non-secret identity from the existing dedicated server role check; null for an unverified session. */
  verifiedAdminScope: string | null;
  /** Same-origin API transport for the verified session; must not retry these POST requests. */
  request: PlaylistRequest;
  /** Creates a private admin-owned collection using the existing account profile store. */
  onSaveDraft: (draft: ProviderDraft) => void | Promise<void>;
  labels?: typeof providerPickerCopy;
};

type Status = ProviderFailure['state'] | 'searching' | 'checking' | 'empty' | 'saving' | 'saved' | 'saveError' | null;
type Selected = { playlist: ProviderDraft & { id: string }; musicCount: number };

export function ProviderPlaylistPicker(props: Props) {
  if (!props.verifiedAdminScope) return null;
  return <ScopedPicker key={props.verifiedAdminScope} {...props} />;
}

function ScopedPicker({ request, onSaveDraft, labels = providerPickerCopy }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ProviderPreview[]>([]);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const lock = useRef<AbortController | null>(null);
  const busy = status === 'searching' || status === 'checking' || status === 'saving';

  useEffect(() => {
    setResults([]);
    setSelected(null);
    setStatus(null);
    return () => { lock.current?.abort(); lock.current = null; };
  }, [request]);

  async function run(kind: 'search' | 'detail', value: string) {
    if (lock.current || status === 'denied') return;
    const c = new AbortController();
    lock.current = c;
    const timer = setTimeout(() => {
      if (lock.current !== c) return;
      c.abort();
      lock.current = null;
      setStatus('error');
    }, kind==='detail'?21000:12000);
    setSelected(null);
    if (kind === 'search') setResults([]);
    setStatus(kind === 'search' ? 'searching' : 'checking');
    try {
      if (kind === 'search') {
        const response = await searchProviderPlaylists(request, value, c.signal);
        if (c.signal.aborted) return;
        if (response.state === 'ok') { setResults(response.playlists); setStatus(response.playlists.length ? null : 'empty'); }
        else setStatus(response.state);
      } else {
        const response = await getProviderPlaylist(request, value, c.signal);
        if (c.signal.aborted) return;
        if (response.state === 'ok') { setSelected(response); setStatus(null); }
        else setStatus(response.state);
      }
    } finally {
      clearTimeout(timer);
      if (lock.current === c) lock.current = null;
    }
  }

  async function save() {
    if (!selected?.playlist.trackIds.length || lock.current || status === 'saved' || status === 'saveError') return;
    const c = new AbortController();
    lock.current = c;
    setStatus('saving');
    try {
      await onSaveDraft({ title: selected.playlist.title, trackIds: [...selected.playlist.trackIds] });
      if (!c.signal.aborted) setStatus('saved');
    } catch {
      if (!c.signal.aborted) setStatus('saveError');
    } finally {
      if (lock.current === c) lock.current = null;
    }
  }

  return <section className="ds-playlists" aria-label={labels.heading} aria-busy={busy}>
    <h2>{labels.heading}</h2>
    <form onSubmit={event => { event.preventDefault(); void run('search', query); }}>
      <label>{labels.query}<input type="search" value={query} maxLength={160} disabled={busy || status === 'denied'}
        onChange={event => { setQuery(event.target.value); setSelected(null); setResults([]); setStatus(null); }}/></label>
      <button type="submit" disabled={busy || status === 'denied' || query.trim().length < 2}>{labels.search}</button>
    </form>
    {status && <p role="status">{labels[status]}</p>}
    {!!results.length && status !== 'denied' && <ul aria-label={labels.candidates}>
      {results.map(row => <li key={row.id}><Button variant="secondary" disabled={busy} onClick={() => void run('detail', row.id)}>
        {labels.preview(row.title, row.trackCount)}
      </Button></li>)}
    </ul>}
    {selected && <div>
      <h3>{selected.playlist.title}</h3>
      <p>{labels.counts(selected.playlist.trackIds.length, selected.musicCount)}</p>
      {!selected.playlist.trackIds.length && <p role="status">{labels.noReady}</p>}
      <Button variant="primary" disabled={busy || !selected.playlist.trackIds.length || status === 'saved' || status === 'saveError'}
        onClick={() => void save()}>{labels.save}</Button>
    </div>}
  </section>;
}
