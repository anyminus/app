// Preview-only monitoring experiments. The recording bus never enters this route.
export const hifiModes=['standard','rebuild','stream','auto','reset','music'] as const;
export type HiFiMode=typeof hifiModes[number];
const key='anyminus:prototype:hifi-output-v1';
const musicKey='anyminus:recording-music-session-device-v1';
export function musicSessionOverride(){try{return localStorage.getItem(musicKey)==='true'}catch{return false}}
export function setMusicSessionOverride(value:boolean){try{if(value)localStorage.setItem(musicKey,'true');else localStorage.removeItem(musicKey)}catch{}}
export function loadHiFiMode():HiFiMode{if(musicSessionOverride())return 'music';try{const value=localStorage.getItem(key);if(hifiModes.includes(value as HiFiMode))return value as HiFiMode}catch{}return 'standard'}
export function saveHiFiMode(mode:HiFiMode){try{localStorage.setItem(key,mode)}catch{}}
export const hifiLabels:Record<HiFiMode,string>={standard:'Стандартный',rebuild:'Новый аудиодвижок',stream:'MediaStream (Hi-Fi)',auto:'Автоаудиосессия',reset:'Сброс аудиосессии',music:'Музыкальная аудиосессия (CarPlay, тест)'};
export function currentAudioSession(){try{return (navigator as Navigator&{audioSession?:{type:string}}).audioSession?.type??null}catch{return null}}
export async function createStreamMonitor(ctx:AudioContext,output:AudioNode){
 const sink=ctx.createMediaStreamDestination(),element=document.createElement('audio');let timer:number|undefined,connected=false;
 element.autoplay=false;element.controls=false;element.volume=1;element.muted=false;element.setAttribute('playsinline','');element.setAttribute('aria-hidden','true');element.style.display='none';element.dataset.hifiMonitor='true';element.srcObject=sink.stream;document.body.appendChild(element);
 function close(){clearTimeout(timer);element.pause();element.srcObject=null;element.removeAttribute('src');element.load();element.remove();try{output.disconnect(sink)}catch{}sink.stream.getTracks().forEach(t=>t.stop());sink.disconnect()}
 try{
  // At this point the song is paused. Keep the regular route until play succeeds.
  output.connect(sink);await Promise.race([element.play(),new Promise<never>((_,reject)=>{timer=window.setTimeout(()=>reject(Error('MediaStream playback timeout')),2500)})]);clearTimeout(timer);
  if(ctx.state!=='running'||element.paused||!sink.stream.getAudioTracks().some(t=>t.readyState==='live'))throw Error('MediaStream monitor unavailable');
  output.disconnect(ctx.destination);connected=true;
  return {sink,element,close(){close();if(connected&&ctx.state!=='closed'){connected=false;try{output.connect(ctx.destination)}catch{}}}};
 }catch{close();return null}
}
