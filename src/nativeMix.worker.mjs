import {mixPCM} from './nativeMixModel.mjs';
self.onmessage=({data})=>{try{const {channels,music,vocals}=data;const buffer=mixPCM(...channels,music,vocals);self.postMessage({buffer},[buffer])}catch{self.postMessage({error:true})}};
