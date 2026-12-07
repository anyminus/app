// Same history entry only; no user/account data, credentials, media or
// global song preferences. Capture at document startup, not lazy player mount.
type Checkpoint={route:string;track:string;pair:string;at:number;saved:number};
const key='anyminusMiniPlayback';
function read():Checkpoint|null{try{const v=history.state?.[key];return v&&v.route===location.hash&&typeof v.track==='string'&&typeof v.pair==='string'&&Number.isFinite(v.at)&&v.at>=0&&v.at<=900&&Number.isFinite(v.saved)&&Date.now()-v.saved>=0&&Date.now()-v.saved<=12*3600000?v:null}catch{return null}}
let startup=read();
export function takeMiniPlayback(track:string,pair:string,route:string){
 const value=startup;startup=null;
 if(value&&value.route===route&&value.track===track&&value.pair===pair)return value.at;
 return null;
}
export function saveMiniPlayback(route:string,track:string,pair:string,at:number){
 if(location.hash!==route||!Number.isFinite(at)||at<0||at>900)return;
 try{history.replaceState({...history.state,[key]:{route,track,pair,at,saved:Date.now()}},'')}catch{}
}
export function clearMiniPlayback(route:string){try{if(location.hash===route&&history.state?.[key]){const state={...history.state};delete state[key];history.replaceState(state,'')}}catch{}}
