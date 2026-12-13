import type {InterfaceTemplateId} from './selection';
import tabletCss from './tablet/styles/index.css?inline';
import liquidCss from './liquid/styles/index.css?inline';

// Default CSS remains a normal Vite entry asset, preserving Pages smoke and
// first-paint loading. Alternative template CSS must be explicitly registered
// as processed ?inline text; no default feature chunk injects global CSS.
type StyleDefinition={kind:'entry'}|{kind:'inline'|'overlay';css:string};
const styleDefinitions:Record<InterfaceTemplateId,StyleDefinition>={default:{kind:'entry'},tablet:{kind:'overlay',css:tabletCss},liquid:{kind:'overlay',css:liquidCss}};
let defaultNodes:(HTMLLinkElement|HTMLStyleElement)[]=[];
let alternative:HTMLStyleElement|null=null;
export function initializeInterfaceStyles(){
 defaultNodes=Array.from(document.head.querySelectorAll<HTMLLinkElement|HTMLStyleElement>('link[rel="stylesheet"],style[data-vite-dev-id]')).filter(node=>{
  if(node instanceof HTMLLinkElement){try{const url=new URL(node.href,location.href);return url.origin===location.origin&&/\/assets\/[^/]+\.css$/.test(url.pathname)}catch{return false}}
  return (node.getAttribute('data-vite-dev-id')??'').includes('/interface-templates/default/styles/');
 });
 for(const node of defaultNodes)node.setAttribute('data-interface-style','default');
}
export function activateInterfaceStyles(id:InterfaceTemplateId){
 const definition=styleDefinitions[id]??styleDefinitions.default;
 const useDefault=definition.kind!=='inline';
 if(definition.kind!=='entry'){
  if(!alternative){alternative=document.createElement('style');document.head.append(alternative)}
  alternative.setAttribute('data-interface-style',id);
  if(alternative.textContent!==definition.css)alternative.textContent=definition.css;
 }else if(alternative){alternative.remove();alternative=null}
 for(const node of defaultNodes){
  if(node instanceof HTMLLinkElement)node.disabled=!useDefault;
  else if(node.sheet)node.sheet.disabled=!useDefault;
 }
}
