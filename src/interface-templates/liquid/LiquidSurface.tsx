import {Component,createContext,useContext,lazy,Suspense,useSyncExternalStore,type ReactNode} from 'react';
import {useInterfaceTemplateId} from '../selection';

const GlassLayer=lazy(()=>import('./vendor/glass-layer').then(m=>({default:m.GlassLayer})));
const query='(prefers-contrast: more), (prefers-reduced-transparency: reduce)';
const subscribe=(update:()=>void)=>{const media=window.matchMedia(query);media.addEventListener('change',update);return()=>media.removeEventListener('change',update)};
const reduced=()=>window.matchMedia(query).matches;

// Decoration failures must not unmount the application or its native controls.
class GlassBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true}}
 render(){return this.state.failed?null:this.props.children}
}
const GlassPolicy=createContext(true);
export const LiquidGlassPolicy=GlassPolicy.Provider;
function useLiquidGlassEnabled(){const template=useInterfaceTemplateId();const allowed=useContext(GlassPolicy);return template==='liquid'&&allowed}
export function useLiquidGlassHost(){return useLiquidGlassEnabled()?{'data-glass-host':''}:{}}

type SurfaceProps={material?:'clear'|'tinted';interactive?:boolean};
function ActiveLiquidSurface({material='tinted',interactive=false}:SurfaceProps){
 const preferOpaque=useSyncExternalStore(subscribe,reduced,()=>true);
 if(preferOpaque)return null;
 return <GlassBoundary><Suspense fallback={null}><GlassLayer material={material} tint={.72} blur={10} swell={interactive} pull={false} live={false}/></Suspense></GlassBoundary>
}
// Only Liquid loads the original upstream canvas; the native host is never replaced.
export function LiquidSurface(props:SurfaceProps){
 return useLiquidGlassEnabled()?<ActiveLiquidSurface {...props}/>:null;
}
