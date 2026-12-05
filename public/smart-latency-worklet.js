// Output is always silent: microphone samples never reach the speakers.
class SmartLatencyCapture extends AudioWorkletProcessor {
 constructor(options){super();const p=options.processorOptions;this.start=p.start;this.factor=p.factor;this.data=new Float32Array(p.count);this.sent=false;}
 process(inputs,outputs){
  const input=inputs[0]?.[0],out=outputs[0]?.[0];if(out)out.fill(0);
  const length=out?.length??128;
  if(this.sent)return false;
  for(let j=0;j<length;j++){const f=currentFrame+j-this.start;if(f>=0&&f%this.factor===0){const index=f/this.factor;if(index>=this.data.length){this.sent=true;this.port.postMessage(this.data,[this.data.buffer]);return false}this.data[index]=input?.[j]??0}}
  return true;
 }
}
registerProcessor('anyminus-smart-latency-capture',SmartLatencyCapture);
