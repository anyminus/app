// Owner decision: keep the mask implementation and stored preference intact while paused.
export const VIDEO_MASK_AVAILABLE:boolean=false;
export const VIDEO_CAPTURE_RATIO=9/16;
// Requested camera dimensions remain landscape-friendly; the output is a
// separate portrait composition at the same established encoder budget.
export function portraitCaptureSize(profile:{width:number;height:number}){
 const units=Math.max(2,Math.floor(Math.min(profile.width/16,profile.height/9)/2)*2);
 return {width:9*units,height:16*units};
}
