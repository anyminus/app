// Deterministic local vector layers. Optional provider imagery is handled by the shared renderer.
const THEMES = [
  ['winter', /новогод|нов(?:ого|ый|ым)\s+год|рождеств|зимн|снег|christmas|new year|winter|noël|weihnacht|navidad/iu, ['#29204f','#7950a6','#f4d7ff']],
  ['city', /петербург|ленинград|москв|город|париж|лондон|city|cities|petersburg|moscow|paris|london/iu, ['#252a53','#6464a2','#f2ca97']],
  ['love', /любов|любви|романти|влюбл|нежн|love|romantic|amour|amor|liebe/iu, ['#431b44','#ab466c','#ffb9cf']],
  ['rock', /(?:^|[^\p{L}])(?:рок(?:а|у|ом|е)?|rock)(?!\p{L})|гитар|guitar|metal|метал/iu, ['#1b204c','#6945ad','#d9b8ff']],
  ['party', /танц|вечерин|диско|party|dance|disco|fiesta|tanz/iu, ['#30215c','#9849a4','#fac5ff']],
  ['summer', /летн|лето|пляж|море|summer|beach|été|verano/iu, ['#194b54','#3e9a98','#ffe39b']],
  ['retro', /ретро|шансон|классик|винил|80[е-хs]|90[е-хs]|retro|oldies|classic|vinyl/iu, ['#44292e','#a46645','#ffd2a1']],
  ['rap', /рэп|хип[ -]?хоп|(?:^|[^\p{L}])rap(?!\p{L})|hip[ -]?hop/iu, ['#25152e','#79468e','#e8a9ff']],
  ['timeless', /вечн|timeless|evergreen/iu, ['#24172d','#83436b','#ffd2a9']],
  ['year', /(?:19|20)\d{2}/u, ['#1b1745','#5351b3','#e5baff']],
  ['timeless', /караоке|karaoke/iu, ['#24172d','#83436b','#ffd2a9']],
  ['best', /лучш|хит|топ|популяр|best|top|hits|greatest|chart|202[0-9]/iu, ['#30204f','#7850aa','#ffe0a2']],
];
const FALLBACKS = [
  ['mic', ['#30215c','#7650b6','#e1ceff']],
  ['vinyl', ['#26364c','#4f7e9f','#d7ecff']],
  ['headphones', ['#263f47','#3e8b83','#b9f4e3']],
  ['star', ['#41294b','#9c6299','#ffe0bb']],
  ['notes', ['#382653','#8255a0','#f4c9ff']],
];
// Brand-adjacent palettes and art directions, not shelf-order randomness.
const WINTER_DIRECTIONS = {
  dance: {heroes:['party','party','notes'], companions:['star','tree','ornament','notes','gift'], palettes:[['#251847','#8246a8','#ffd1e9'],['#211b50','#6556bc','#d9c7ff'],['#321947','#a04f9a','#f7c4e6']], layouts:[0,1]},
  hits: {heroes:['tree','ornament','star'], companions:['gift','winter','star','tree','ornament'], palettes:[['#1b254d','#526fa6','#e2e8ff'],['#28234d','#6864a6','#f5e1bd'],['#25294b','#536e93','#e3e1ff']], layouts:[2,3]},
  romantic: {heroes:['ornament','tree','rose'], companions:['star','winter','notes','ornament','gift'], palettes:[['#38203e','#8a527e','#ffcfda'],['#2d2049','#865da0','#edd5ff']], layouts:[0,2]},
  general: {heroes:['winter','tree','ornament','gift'], companions:['tree','ornament','gift','winter','star','notes'], palettes:[['#29204f','#7950a6','#f4d7ff'],['#202b50','#5b71ad','#d5e6ff'],['#362344','#915993','#f7d8e5'],['#272044','#6655a7','#e8d1ff']], layouts:[0,1,2,3]},
};
function winterDirection(name,seed) {
  const subtype = /д[эе]нс|танц|диск[оа]|вечерин|клуб|dance|disco|party|club|tanz|fiesta/iu.test(name) ? 'dance'
    : /романти|любов|любви|romantic|love|amour|liebe/iu.test(name) ? 'romantic'
    : /хит|лучш|топ|best|hits|top|greatest/iu.test(name) ? 'hits' : 'general';
  const pool = WINTER_DIRECTIONS[subtype];
  const next = random(seed ^ 0x4a9b32d1);
  const pick = values => values[Math.floor(next()*values.length)];
  const hero = pick(pool.heroes);
  const palette = pick(pool.palettes);
  const layout = pick(pool.layouts);
  const available = [...new Set(pool.companions)].filter(m => m !== hero);
  const motifs = Array.from({length:3}, () => available.splice(Math.floor(next()*available.length),1)[0]);
  return {subtype,hero,palette,layout,motifs,pattern:Math.floor(next()*4)};
}
function hash(value) {
  let h = 2166136261;
  for (const ch of value) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function varyColor(hex, shift) {
  const rgb = hex.slice(1).match(/../g).map(channel => Math.max(0, Math.min(255, parseInt(channel, 16) + shift)));
  return '#' + rgb.map(channel => channel.toString(16).padStart(2, '0')).join('');
}
function random(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ state >>> 15, 1 | state);
    x ^= x + Math.imul(x ^ x >>> 7, 61 | x);
    return ((x ^ x >>> 14) >>> 0) / 4294967296;
  };
}
/** Stable for the canonical ID and normalized title; shelf ordering is irrelevant. */
export function collectionArtwork(id = '', title = '') {
  const name = title.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu, ' ');
  // Route prefixes do not change the underlying playlist identity.
  const canonicalId = id.replace(/^(?:public-|external-|saved-external-)/u, '');
  const seed = hash(canonicalId || name);
  const next = random(seed);
  const match = THEMES.find(([, pattern]) => pattern.test(name));
  const [theme, defaultPalette] = match ? [match[0], match[2]] : FALLBACKS[seed % FALLBACKS.length];
  const winter = theme === 'winter' ? winterDirection(name,seed) : null;
  const palette = winter?.palette ?? defaultPalette;
  const [dark, base, accent] = palette.map((color, i) => varyColor(color, Math.round((next() - .5) * (i === 0 ? 14 : 34))));
  const motifs = ({
    winter:['tree','ornament','gift'], rock:['drums','lightning','vinyl'],
    timeless:['vinyl','star','notes'], year:['star','orbit','notes'], rap:['city','crown','notes'],
    best:['headphones','star','vinyl'], party:['notes','star','ornament'],
    love:['vinyl','rose','star'], summer:['notes','star','orbit'], retro:['mic','star','notes'],
    city:['star','orbit','notes'], mic:['vinyl','star','notes'], vinyl:['mic','notes','star'],
    headphones:['notes','orbit','star'], star:['vinyl','notes','orbit'], notes:['mic','star','vinyl'],
  })[theme];
  return {
    theme, seed, dark, base, accent, motifs: winter?.motifs ?? motifs,
    hero: winter?.hero ?? theme, subtype: winter?.subtype ?? null, pattern: winter?.pattern ?? null,
    layout: winter?.layout ?? (({rock:1,rap:1,year:0,timeless:2,love:2})[theme] ?? Math.floor(next() * 3)),
    x: 272 + Math.round(next() * 38),
    y: 76 + Math.round(next() * 20),
    rotation: Math.round(next() * 24 - 12),
    scale: .94 + next() * .18,
    rays: Array.from({length: 7}, () => ({
      x: 28 + Math.round(next() * 340),
      y: 12 + Math.round(next() * 108),
      r: 2 + Math.round(next() * 5),
    })),
  };
}
