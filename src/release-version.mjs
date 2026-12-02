/** Only accept a published release manifest, never a branch or CI status. */
export function publishedUpgrade(current, manifest){
 if(manifest?.schemaVersion!==1||typeof manifest.version!=='string'||typeof current!=='string')return null;
 const pattern=/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})(?:\+([1-9]\d{0,14})\.([1-9]\d{0,14}))?$/;
 const parse=value=>{const match=pattern.exec(value);if(!match)return null;const numbers=match.slice(1).map(x=>Number(x??0));return numbers.every(Number.isSafeInteger)?numbers:null};
 const local=parse(current),remote=parse(manifest.version);
 if(!local||!remote)return null;
 for(let i=0;i<5;i++){if(remote[i]>local[i])return manifest.version;if(remote[i]<local[i])return null}
 return null;
}

/** @param {unknown} manifest @returns {string[]} */
export function releaseHighlights(manifest){const data=/** @type {{highlights?:unknown}|null} */(manifest);return Array.isArray(data?.highlights)?data.highlights.filter(x=>typeof x==='string').map(x=>x.replace(/\s+/g,' ').trim().slice(0,100)).filter(Boolean).slice(0,2):[];}

/** Per-session foreground polling interval, with a bounded 10% jitter. */
export function releaseCheckInterval(random=Math.random()){return 270000+Math.floor(Math.max(0,Math.min(1,random))*60000)}
