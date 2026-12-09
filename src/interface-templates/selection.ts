import {createContext,useContext} from 'react';
import type {InterfaceTemplate} from './index';
export type InterfaceTemplateId=InterfaceTemplate['id'];
const TemplateContext=createContext<InterfaceTemplateId>('default');
export const InterfaceTemplateProvider=TemplateContext.Provider;
export const useInterfaceTemplateId=()=>useContext(TemplateContext);
// Exhaustive mapping: adding a template ID requires each surface to provide a renderer.
export function resolveInterfaceView<T>(id:InterfaceTemplateId,views:Record<InterfaceTemplateId,T>):T{return views[id]??views.default}
