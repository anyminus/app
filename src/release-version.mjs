/** @param {string} value */
function parse(value){
 const pattern=/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})(?:\+([1-9]\d{0,14})\.([1-9]\d{0,14}))?$/;
 const match=pattern.exec(value);if(!match)return null;
 const numbers=match.slice(1).map(x=>Number(x??0));return numbers.every(Number.isSafeInteger)?numbers:null;
}
/** Only accept a published release manifest, never a branch or CI status. */
export function publishedUpgrade(current, manifest){
 if(manifest?.schemaVersion!==1||typeof manifest.version!=='string'||typeof current!=='string')return null;
 const local=parse(current),remote=parse(manifest.version);
 if(!local||!remote)return null;
 for(let i=0;i<5;i++){if(remote[i]>local[i])return manifest.version;if(remote[i]<local[i])return null}
 return null;
}

/** @param {unknown} manifest @returns {string[]} */
export function releaseHighlights(manifest){const data=/** @type {{highlights?:unknown}|null} */(manifest);return Array.isArray(data?.highlights)?data.highlights.filter(x=>typeof x==='string').map(x=>x.replace(/\s+/g,' ').trim().slice(0,100)).filter(Boolean).slice(0,2):[];}

/** Validate a public release snapshot from the established notification socket.
 * The consumer checks freshness against its own build before retiring fallback.
 * @param {unknown} message
 */
export function releaseSocketManifest(message){
 const event=/** @type {{v?:unknown,type?:unknown,version?:unknown,highlights?:unknown}|null} */(message);
 if(!event||event.v!==1||event.type!=='app.updated'||typeof event.version!=='string'||!parse(event.version))return null;
 return {schemaVersion:1,version:event.version,highlights:releaseHighlights(event)};
}

/** Same-origin Cloudflare Pages manifests use a source revision, not the GitHub run number.
 * @param {unknown} currentBuild @param {unknown} manifest
 */
export function cloudflareRelease(currentBuild,manifest){
 const valid=id=>typeof id==='string'&&/^[a-f0-9]{40}$/.test(id);
 const data=/** @type {{schemaVersion?:unknown, channel?:unknown, originBuild?:unknown, version?:unknown}|null} */(manifest);
 if(!valid(currentBuild)||!data||data.schemaVersion!==1||data.channel!=='production'||typeof data.originBuild!=='string'||!valid(data.originBuild)||typeof data.version!=='string'||!parse(data.version))return undefined;
 return data.originBuild===currentBuild?null:{key:data.originBuild,version:data.version,highlights:releaseHighlights(manifest)};
}
