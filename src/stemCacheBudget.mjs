// Browser quota figures are approximate. The stem cache is only a best-effort
// tenant of the origin, and must leave space for other app storage.
export const STEM_CACHE_FALLBACK_BYTES=300_000_000;
export const STEM_CACHE_MAX_BYTES=1_000_000_000;
const MB=1_000_000;

/** @param {{quota?: number, usage?: number}|null|undefined} estimate */
export function stemCacheBudget(estimate){
 const quota=estimate?.quota,usage=estimate?.usage;
 if(typeof quota!=='number'||!Number.isFinite(quota)||quota<0||
    typeof usage!=='number'||!Number.isFinite(usage)||usage<0)return STEM_CACHE_FALLBACK_BYTES;
 const reserve=Math.min(250*MB,Math.max(50*MB,quota*0.05));
 const cap=Math.min(STEM_CACHE_MAX_BYTES,quota*0.1,Math.max(0,quota-usage-reserve));
 return Math.floor(cap/MB)*MB;
}
