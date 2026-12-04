const $=id=>document.getElementById(id);
const en={navFeatures:'Features',navDemo:'Demo',eyebrow:'KARAOKE RIGHT IN TELEGRAM',hero:'Your favorite track.\nYour voice.\nYour stage.',lead:'Turn favorite songs into karaoke, sing with the original music and record your own music videos.',open:'Open AnyMinus',share:'Share',noInstall:'No app installation needed.',demoKicker:'TRY IT YOURSELF',demoTitle:'Make the music yours',demoNote:'Interactive visual demo — no audio, microphone or camera.',line1:'My melody begins to rise',line2:'Today the voice is mine',line3:'The music carries me along',play:'Start demo',pause:'Pause demo',reset:'Reset',music:'Music',vocal:'Vocals',key:'Key',tempo:'Tempo',featureKicker:'YOUR KARAOKE STUDIO',features:'Everything for your performance',f1:'Favorite songs',d1:'Find an artist or song and create karaoke with the original music.',f2:'Mixer and key',d2:'Adjust music and vocals separately, change key and tempo.',f3:'Timed lyrics',d3:'Follow the lyrics. AnyMinus can prepare synchronization for lyrics without timestamps.',f4:'Music videos',d4:'Record your performance, adjust vocal effects and save video and separate vocals.',f5:'Your collection',d5:'Favorites, playlists, performance history and profile settings.',f6:'Share music',d6:'Share songs and videos using available system sharing.',final:'Your song is waiting.',copy:'Copy link',support:'Support',disclaimer:'Recording and synchronization depend on the device and song. The demo is not a player.'};
en.analyticsConsent='Allow anonymous page statistics';en.analyticsNotice='Optional: count page openings, button actions and authorization requests via the promotional link. No user identifiers or cookies in the statistics. You can turn this off at any time.';
const ru=Object.fromEntries([...document.querySelectorAll('[data-i]')].map(e=>[e.dataset.i,e.dataset.i==='hero'?e.innerHTML.replaceAll('<br>','\n'):e.textContent]));ru.pause='Пауза демо';
let language='ru',running=false,position=0,last=0,frame=0;
const canonical='https://anyminus.github.io/';
const shareUrl=location.hostname==='anyminus.github.io'&&location.pathname==='/'?canonical:new URL('./',location.href).href;
function lang(value){language=value;document.documentElement.lang=value;const words=value==='en'?en:ru;for(const e of document.querySelectorAll('[data-i]')){const k=e.dataset.i;if(k==='hero'){e.replaceChildren(...words.hero.split('\n').flatMap((line,i)=>i?[document.createElement('br'),document.createTextNode(line)]:[document.createTextNode(line)]));}else e.textContent=words[k]??e.textContent;}$('language').textContent=value==='ru'?'EN':'RU';$('language').setAttribute('aria-label',value==='ru'?'English':'Русский');$('play').textContent=words[running?'pause':'play'];document.title=value==='en'?'AnyMinus Karaoke — Your voice. Your stage.':'AnyMinus Karaoke — Твой голос. Твоя сцена.';try{localStorage.setItem('anyminus-promo-language',value)}catch{}}
$('language').addEventListener('click',()=>lang(language==='ru'?'en':'ru'));
try{if(localStorage.getItem('anyminus-promo-language')==='en')lang('en')}catch{}
function controls(){const music=+$('music').value,vocal=+$('vocal').value,key=+$('key').value,tempo=+$('tempo').value;$('musicValue').value=music+'%';$('vocalValue').value=vocal+'%';$('keyValue').value=(key>0?'+':'')+key;$('tempoValue').value=(tempo/100).toFixed(2)+'×';$('musicMeter').style.width=music+'%';$('vocalMeter').style.width=vocal+'%'}
for(const id of ['music','vocal','key','tempo'])$(id).addEventListener('input',controls);controls();
function render(){const p=Math.min(1,position/12000);$('progressBar').style.width=(p*100)+'%';const lines=[...document.querySelectorAll('.lyrics p')];const active=Math.min(2,Math.floor(p*3));for(const [i,e] of lines.entries())e.id=i===active?'activeLine':'';}
function step(now){if(!running)return;if(last)position+=(now-last)*Number($('tempo').value)/100;last=now;if(position>=12000){position=12000;toggle(false)}render();if(running)frame=requestAnimationFrame(step)}
function toggle(value){running=value;last=0;cancelAnimationFrame(frame);$('play').textContent=(language==='en'?en:ru)[running?'pause':'play'];$('play').setAttribute('aria-pressed',String(running));if(running)frame=requestAnimationFrame(step)}
$('play').addEventListener('click',()=>{if(!running&&position>=12000)position=0;toggle(!running)});
$('reset').addEventListener('click',()=>{toggle(false);position=0;for(const [id,value] of Object.entries({music:100,vocal:15,key:0,tempo:100}))$(id).value=value;controls();render()});
const productionPage=location.origin==='https://anyminus.github.io'&&['/','/app/promo/'].includes(location.pathname);
const consentKey='anyminus-promo-analytics-v1';
const consent=$('analyticsConsent');
let viewed=false;
try{consent.checked=localStorage.getItem(consentKey)==='yes'}catch{}
const ctas=[...document.querySelectorAll('a[data-i="open"]')];
function telemetry(kind){
 if(!productionPage||!consent.checked)return;
 // No credentials, identity, referrer, URLs or custom properties are sent.
 void fetch('https://anyminus-demo-search-dev.demo-search.workers.dev/v1/promo/event',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind}),credentials:'omit',referrerPolicy:'no-referrer',keepalive:true}).catch(()=>{});
}
function consentChanged(){
 for(const link of ctas)link.href=productionPage&&consent.checked?'https://t.me/anyminusbot?startapp=promo_v1':'https://t.me/anyminusbot?startapp';
 if(consent.checked&&!viewed&&productionPage){viewed=true;telemetry('view')}
}
consent.addEventListener('change',()=>{try{localStorage.setItem(consentKey,consent.checked?'yes':'no')}catch{}consentChanged()});
consentChanged();
for(const link of ctas)link.addEventListener('click',()=>telemetry('cta'));
for(const id of ['telegram','vk','whatsapp'])$(id).addEventListener('click',()=>telemetry('share_requested'));
const encoded=encodeURIComponent(shareUrl);$('telegram').href='https://t.me/share/url?url='+encoded;$('vk').href='https://vk.com/share.php?url='+encoded;$('whatsapp').href='https://wa.me/?text='+encoded;
async function copy(){try{await navigator.clipboard.writeText(shareUrl);telemetry('copy_confirmed');$('shareStatus').textContent=language==='en'?'Link copied.':'Ссылка скопирована.'}catch{$('manualLink').hidden=false;$('manualLink').value=shareUrl;$('manualLink').select();$('shareStatus').textContent=language==='en'?'Copy the link manually.':'Скопируйте ссылку вручную.'}}
$('copy').addEventListener('click',copy);for(const b of document.querySelectorAll('.share'))b.addEventListener('click',async()=>{telemetry('share_requested');if(navigator.share){try{await navigator.share({title:'AnyMinus Karaoke',url:shareUrl});return}catch(e){if(e?.name==='AbortError')return}}await copy()});
