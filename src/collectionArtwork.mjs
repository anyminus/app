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
  const [theme, palette] = match ? [match[0], match[2]] : FALLBACKS[seed % FALLBACKS.length];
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
    theme, seed, dark, base, accent, motifs,
    layout: ({rock:1,rap:1,winter:2,year:0,timeless:2,love:2})[theme] ?? Math.floor(next() * 3),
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
