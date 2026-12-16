import {trustedCover} from './externalPlaylistDiscovery.mjs';

const adminPath = '/v1/playlists/published';
const publicPath = '/demo/playlists/public';
const isId = (value) => typeof value === 'string' && value.trim().length > 0;
const isRevision = (value) => Number.isSafeInteger(value) && value >= 0;

export function parsePublishedPlaylists(value) {
  if (!Array.isArray(value?.playlists)) throw new Error('Invalid playlist list');
  const seen = new Set();
  return value.playlists.map((row) => {
    if (!isId(row?.id) || !isId(row?.title) || seen.has(row.id)
      || !Array.isArray(row.trackIds) || !row.trackIds.every(isId)) {
      throw new Error('Invalid published playlist');
    }
    seen.add(row.id);
    // Never propagate fields outside the public display contract.
    const coverUrl=trustedCover(row.coverUrl);
    const sourceBacked=row.complete===true&&Number.isSafeInteger(row.musicCount)&&row.musicCount>=row.trackIds.length&&row.musicCount<=2000;
    return { id: row.id, title: row.title, ...(sourceBacked?{complete:true,musicCount:row.musicCount}:{}), trackIds: [...new Set(row.trackIds)], ...(coverUrl?{coverUrl}:{}) };
  });
}
export async function fetchPublishedPlaylists(request, signal, preference, hint) {
  const suffix=preference===undefined?'':'?audience='+normalizeContentPreference(preference)+(hint==='cis'?'&hint=cis':'');
  const response = await request(publicPath+suffix, { signal });
  if (!response.ok) throw new Error('Unavailable');
  return parsePublishedPlaylists(await response.json());
}
export async function fetchPublishedManagement(request, signal) {
  const response = await request(adminPath, { signal, cache: 'no-store' });
  if (response.status === 401 || response.status === 403) return { status: 'denied' };
  if (!response.ok) throw new Error('Unavailable');
  return parseManagement(await response.json());
}
function parseManagement(data) {
  if (!isRevision(data?.revision)) throw new Error('Invalid revision');
  const playlists = parsePublishedPlaylists(data).map((row, i) => ({...row, visible: data.playlists[i].visible !== false,...(['cis','international'].includes(data.playlists[i].audience)?{audience:data.playlists[i].audience}:{})}));
  const own = data.ownPublications;
  if (own === undefined) return { status: 'ready', revision: data.revision, playlists };
  if (!Array.isArray(own) || own.length > 100) throw new Error('Invalid owned publication list');
  const publicIds = new Set(playlists.map(row => row.id)), seen = new Set(), seenPublic = new Set();
  const ownPublications = own.map(row => {
    const playlistId = publicPlaylistUuid(row?.playlistId), publicId = publicPlaylistUuid(row?.publicId);
    if (!playlistId || !publicId || !publicIds.has(publicId) || seen.has(playlistId) || seenPublic.has(publicId)) throw new Error('Invalid owned publication');
    seen.add(playlistId);
    seenPublic.add(publicId);
    const providerPlaylistId = isProviderId(row.providerPlaylistId) ? row.providerPlaylistId : undefined;
    return { playlistId, publicId, ...(providerPlaylistId ? {providerPlaylistId} : {}) };
  });
  return { status: 'ready', revision: data.revision, playlists, ownPublications };
}
export async function changePublishedPlaylists(request, revision, action, id, signal, providerPlaylistId) {
  if (!isRevision(revision) || !isId(id) || !['publish', 'unpublish'].includes(action)) {
    throw new Error('Invalid playlist action');
  }
  if (providerPlaylistId !== undefined && (action !== 'publish' || typeof providerPlaylistId !== 'string'
    || !/^ym-[1-9][0-9]{0,19}-[1-9][0-9]{0,19}$/.test(providerPlaylistId))) throw new Error('Invalid provider playlist');
  const payload = { action, revision, [action === 'publish' ? 'playlistId' : 'id']: id,
    ...(providerPlaylistId === undefined ? {} : {providerPlaylistId}) };
  const response = await request(adminPath, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    cache: 'no-store', signal, body: JSON.stringify(payload),
  });
  if (response.status === 401 || response.status === 403) return 'denied';
  if (response.status === 429) throw Object.assign(new Error('Rate limited'), { status: 429 });
  if (response.status === 422) return 'noReady';
  if (response.status === 409) {
    const data = await response.json().catch(() => null);
    return data?.error === 'playlist_capacity' || data?.code === 'playlist_capacity' ? 'capacity' : 'conflict';
  }
  if (!response.ok) throw new Error('Unavailable');
  return parseManagement(await response.json());
}

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export function publicPlaylistUuid(id) {
  return typeof id === 'string' && uuid.test(id) ? id : null;
}
export function featuredPlaylistId(id) {
  return typeof id === 'string' && id.startsWith('public-') ? publicPlaylistUuid(id.slice(7)) : null;
}

/** Hide only private rows proven to have an active public counterpart on this shelf. */
export function personalHomePlaylists(items, ownPublications, featured) {
  const featuredIds = new Set(featured.map(row => row.id));
  const sources = new Set((ownPublications ?? []).filter(link => featuredIds.has(link.publicId)).map(link => link.playlistId));
  return items.filter(row => !sources.has(row.id));
}

/** Each phase gets its own bounded child signal; a timed-out POST never disables receipt readback. */
export async function externalPublicationPhase(lifetime, phase, limitMs, run) {
  if (lifetime.aborted) throw lifetime.reason;
  const controller = new AbortController();
  const cancel = () => controller.abort(lifetime.reason);
  const started = performance.now();
  const timeout = setTimeout(() => controller.abort(new Error('Publication phase timeout')), limitMs);
  lifetime.addEventListener('abort', cancel, {once:true});
  try { return await run(controller.signal); }
  finally {
    clearTimeout(timeout);
    lifetime.removeEventListener('abort', cancel);
    const name = 'anyminus.external-publication.' + phase;
    try {
      performance.clearMeasures(name);
      performance.measure(name, {start:started, end:performance.now()});
    } catch { /* Older browsers need no instrumentation fallback. */ }
  }
}

export function waitForPublishedDraft(account, confirmed, signal) {
  return new Promise((resolve, reject) => {
    let stop = [];
    function finish(ok) {
      for (const unsubscribe of stop) unsubscribe();
      signal.removeEventListener('abort', aborted);
      ok ? resolve() : reject(signal.aborted ? signal.reason : new Error('Profile not confirmed'));
    }
    function aborted() { finish(false); }
    function check() {
      if (signal.aborted) { finish(false); return; }
      if (confirmed()) { finish(true); return; }
      if (account.getStatus() === 'conflict' || account.getStatus() === 'offline') finish(false);
    }
    stop = [account.subscribeConfirmed(check), account.subscribeStatus(check)];
    signal.addEventListener('abort', aborted, {once:true});
    check();
  });
}

/** Direct provider action: caller supplies the verified identity, never a partial track array. */
export async function publishProviderPlaylist(request, providerPlaylistId, signal, existingPublicId) {
  if (!isProviderId(providerPlaylistId) || (existingPublicId !== undefined && !publicPlaylistUuid(existingPublicId))) {
    throw new Error('Invalid provider playlist');
  }
  const payload = { action:'publish-provider', providerPlaylistId, ...(existingPublicId ? {existingPublicId} : {}) };
  const response = await request(adminPath, { method:'POST', cache:'no-store', signal,
    headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload) });
  if (response.status === 401 || response.status === 403) return 'denied';
  if (response.status === 429) return 'limited';
  if (response.status === 409) return 'conflict';
  if (response.status === 422) return 'rejected';
  if (response.status !== 200 && response.status !== 202) throw new Error('Publication receipt unavailable');
  const {publication} = await response.json() ?? {};
  if (publication?.providerPlaylistId !== providerPlaylistId) throw new Error('Invalid receipt');
  if (response.status === 202 && publication.status === 'pending') {
    const raw = response.headers.get('retry-after');
    return { status:'pending', retryAfterMs: raw !== null && /^\d{1,4}$/.test(raw) ? Math.max(500, Number(raw)*1000) : 2000 };
  }
  const publicId = publicPlaylistUuid(publication.publicId);
  if (response.status === 200 && publication.status === 'published' && publicId
    && (!existingPublicId || publicId === existingPublicId) && Number.isSafeInteger(publication.musicCount)
    && publication.musicCount > 0) return { status:'published', publicId };
  throw new Error('Invalid receipt');
}

function isProviderId(value) {
  return typeof value === 'string' && /^ym-[1-9][0-9]{0,19}-[1-9][0-9]{0,19}$/.test(value);
}
export function delayProviderPublication(ms, signal) {
  return new Promise((resolve,reject)=>{
    if (signal.aborted) { reject(signal.reason); return; }
    const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve()},ms);
    function cancel(){clearTimeout(timer);reject(signal.reason)}
    signal.addEventListener('abort',cancel,{once:true});
  });
}

/** A 202 is the only result that permits a repeated idempotent POST. */
export async function publishProviderUntilSettled(request, providerPlaylistId, signal, existingPublicId) {
  const end = performance.now() + 45000;
  for (let attempt=0; attempt<5; attempt++) {
    const budget = end-performance.now();
    if (budget <= 0) return {status:'pending'};
    const result = await externalPublicationPhase(signal,'publish',Math.min(25000,budget),phaseSignal=>
      publishProviderPlaylist(request,providerPlaylistId,phaseSignal,existingPublicId));
    if (typeof result === 'string' || result.status === 'published') return result;
    if (attempt === 4 || performance.now()+result.retryAfterMs >= end) return {status:'pending'};
    await delayProviderPublication(result.retryAfterMs,signal);
  }
  return {status:'pending'};
}
export async function readProviderPublication(request,providerPlaylistId,signal,existingPublicId) {
  if (!isProviderId(providerPlaylistId)) return null;
  const receipt = await fetchPublishedManagement(request,signal);
  if (receipt.status!=='ready') return null;
  const attached = receipt.ownPublications?.find(row=>row.providerPlaylistId===providerPlaylistId
    && (!existingPublicId||existingPublicId===row.publicId));
  return attached ? {status:'published',publicId:attached.publicId} : null;
}

/** Administrative visibility is reversible; deletion is a distinct, explicit action. */
export async function changeSharedPlaylist(request, revision, id, operation, signal) {
  if (!isRevision(revision) || !publicPlaylistUuid(id) || !operation
    || (operation.action !== 'delete' && !(operation.action === 'set-visibility' && typeof operation.visible === 'boolean')
      && !(operation.action === 'move' && (operation.direction === 'up' || operation.direction === 'down'))
      && !(operation.action==='set-audience'&&['all','cis','international'].includes(operation.audience)))) {
    throw new Error('Invalid shared playlist mutation');
  }
  const payload = { action: operation.action, revision, id,
    ...(operation.action === 'set-visibility' ? {visible: operation.visible} : {}),
    ...(operation.action === 'move' ? {direction:operation.direction} : {}),
    ...(operation.action === 'set-audience' ? {audience:operation.audience} : {}) };
  const response = await request(adminPath, {
    method:'POST', headers:{'Content-Type':'application/json'}, cache:'no-store', signal, body:JSON.stringify(payload),
  });
  if (response.status === 401 || response.status === 403) return 'denied';
  if (response.status === 409) return 'conflict';
  if (!response.ok) throw new Error('Unavailable');
  return parseManagement(await response.json());
}

export function normalizeContentPreference(value){return value==='cis'||value==='international'?value:'auto'}
const regionalZones=new Set('Europe/Moscow Europe/Kaliningrad Europe/Kirov Europe/Astrakhan Europe/Volgograd Europe/Saratov Europe/Samara Europe/Ulyanovsk Europe/Minsk Europe/Chisinau Europe/Kyiv Europe/Kiev Europe/Uzhgorod Europe/Zaporozhye Europe/Simferopol Asia/Yekaterinburg Asia/Omsk Asia/Novosibirsk Asia/Barnaul Asia/Tomsk Asia/Novokuznetsk Asia/Krasnoyarsk Asia/Irkutsk Asia/Chita Asia/Yakutsk Asia/Khandyga Asia/Vladivostok Asia/Ust-Nera Asia/Magadan Asia/Sakhalin Asia/Srednekolymsk Asia/Kamchatka Asia/Anadyr Asia/Almaty Asia/Qostanay Asia/Aqtau Asia/Aqtobe Asia/Atyrau Asia/Oral Asia/Qyzylorda Asia/Bishkek Asia/Tashkent Asia/Samarkand Asia/Dushanbe Asia/Ashgabat Asia/Ashkhabad Asia/Yerevan Asia/Baku Asia/Tbilisi'.split(' '));
export function contentAudienceHint(zone,languages){
 return regionalZones.has(zone)||languages.some(lang=>typeof lang==='string'&&(/^(ru|be|kk|uk|ky|uz|tg|tk|hy|az|ka)(?:-|$)/i.test(lang)||/-(RU|BY|KZ|AM|AZ|KG|MD|TJ|TM|UZ|UA|GE)(?:-|$)/i.test(lang)))?'cis':undefined;
}
