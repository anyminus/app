// Local MediaRecorder exports only. No fetching, decoding, uploading or rewriting source assets.
const MAX_BYTES = 48 * 1024 * 1024;
const MAX_TAG_CHARS = 256;
function label(value) {
  return typeof value === 'string'
    ? [...value.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').trim()].slice(0, MAX_TAG_CHARS).join('')
    : '';
}

export function recordingAudioTags({ title, artist, album, releaseYear, kind }) {
  const song = label(title);
  const performer = label(artist);
  const release = label(album);
  const year = typeof releaseYear === 'number' && Number.isInteger(releaseYear) &&
    releaseYear >= 1000 && releaseYear <= 9999 ? String(releaseYear) : null;
  if (!song && !performer && !release && !year) return null;
  return {
    ...(song ? { title: song } : {}),
    ...(performer ? { artist: performer } : {}),
    ...(release ? { album: release } : {}),
    ...(year ? { releaseYear: year } : {}),
    ...(kind === 'voice' || kind === 'music' ? { comment: 'AnyMinus karaoke: ' + kind } : {}),
    creationTime: null,
  };
}

export async function tagRecordingAudio(file, identity) {
  const mp4 = file.type === 'audio/mp4';
  if ((!mp4 && file.type !== 'audio/webm') || !file.size || file.size > MAX_BYTES) return file;
  const identityTags = recordingAudioTags(identity);
  if (!identityTags) return file;
  const { releaseYear, ...tags } = identityTags;
  if (releaseYear) tags.raw = mp4 ? { '©day': releaseYear } : { DATE: releaseYear };
  let input, conversion, timer, cancelled = false;
  const apply = async () => {
    try {
      const m = await import('mediabunny');
      if (cancelled) return file;
      input = new m.Input({ source: new m.BlobSource(file), formats: [mp4 ? m.MP4 : m.WEBM] });
      const tracks = await input.getTracks();
      if (cancelled || tracks.length !== 1 || tracks[0].type !== 'audio') return file;
      const target = new m.BufferTarget();
      const output = new m.Output({ target, format: mp4 ? new m.Mp4OutputFormat() : new m.WebMOutputFormat() });
      conversion = await m.Conversion.init({ input, output, tags, copy: { mode: 'forced' } });
      if (cancelled || !conversion.isValid || conversion.discardedTracks.length) return file;
      await conversion.execute();
      if (cancelled || !target.buffer?.byteLength || target.buffer.byteLength > MAX_BYTES) return file;
      return new File([target.buffer], file.name, { type: file.type, lastModified: file.lastModified });
    } catch {
      return file;
    } finally {
      input?.dispose();
    }
  };
  try {
    return await Promise.race([apply(), new Promise(resolve => {
      timer = setTimeout(() => {
        cancelled = true;
        if (conversion) void conversion.cancel().catch(() => {});
        input?.dispose();
        resolve(file);
      }, 4000);
    })]);
  } finally {
    clearTimeout(timer);
  }
}
