import {DefaultInterfaceTemplate} from './default';

const defaultTemplate={id:'default',label:'default',Root:DefaultInterfaceTemplate} as const;
export const interfaceTemplates=[defaultTemplate] as const;
export type InterfaceTemplate=typeof interfaceTemplates[number];
export const interfaceTemplateStorageKey='anyminus:interface-template-v1';

// Only the shipped baseline is eligible. Unknown/old preferences fail closed.
export function resolveInterfaceTemplate(value:unknown):InterfaceTemplate{
 return interfaceTemplates.find(template=>template.id===value)??defaultTemplate;
}
export function readInterfaceTemplate():InterfaceTemplate{
 try{return resolveInterfaceTemplate(localStorage.getItem(interfaceTemplateStorageKey))}
 catch{return defaultTemplate}
}
export function saveInterfaceTemplate(id:InterfaceTemplate['id']){
 try{localStorage.setItem(interfaceTemplateStorageKey,resolveInterfaceTemplate(id).id)}
 catch{/* The active selection remains available for this session. */}
}
