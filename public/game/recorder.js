class Recorder extends AudioWorkletProcessor {
 constructor(){
  super();
  this.port.onmessage=e=>this.start=e.data;
 }
 process(inputs){
  const block=inputs[0][0];
  if(block && this.start!==undefined && currentFrame+block.length>this.start){
   this.port.postMessage([currentFrame-this.start,block]);
  }
  return true;
 }
}
registerProcessor('relay',Recorder);
